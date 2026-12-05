import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";

function getFileExtension(path: string) {
  const fileName = path.split("/").pop() ?? "";
  const match = fileName.match(/\.([a-zA-Z0-9]+)$/);
  return match?.[1]?.toLowerCase() ?? "bin";
}

function safeContentType(blob: Blob) {
  return blob.type || "application/octet-stream";
}

async function requireOwnerSession(supabase: Awaited<ReturnType<typeof createClient>>) {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      response: NextResponse.json(
        { error: "You must be logged in to manage releases." },
        { status: 401 }
      ),
      user: null,
    };
  }

  return { response: null, user };
}

async function loadRelease(supabase: Awaited<ReturnType<typeof createClient>>, releaseId: string) {
  const { data, error } = await supabase
    .from("published_releases")
    .select("id, title, is_published, public_artwork_path")
    .eq("id", releaseId)
    .single();

  if (error || !data) {
    return { release: null, error };
  }

  return { release: data, error: null };
}

/**
 * Hide a release from public Listener queries without deleting its files.
 * The public storage copies remain available by direct URL until permanent deletion.
 */
export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const { id: releaseId } = await params;

  const session = await requireOwnerSession(supabase);
  if (session.response) return session.response;

  const { release, error: releaseError } = await loadRelease(supabase, releaseId);
  if (releaseError || !release) {
    return NextResponse.json(
      { error: "Release not found or access denied." },
      { status: 404 }
    );
  }

  if (!release.is_published) {
    return NextResponse.json(
      { success: true, message: "This release is already a draft." }
    );
  }

  const { error } = await supabase
    .from("published_releases")
    .update({
      is_published: false,
      published_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", releaseId);

  if (error) {
    return NextResponse.json(
      { error: "Could not unpublish this release: " + error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    message: "Release unpublished successfully.",
  });
}

/**
 * Permanently delete the release and its copied public assets.
 * Original songs, song_audio records, and private artwork are never deleted.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const { id: releaseId } = await params;

  const session = await requireOwnerSession(supabase);
  if (session.response) return session.response;

  const { release, error: releaseError } = await loadRelease(supabase, releaseId);
  if (releaseError || !release) {
    return NextResponse.json(
      { error: "Release not found or access denied." },
      { status: 404 }
    );
  }

  const { data: tracks, error: tracksError } = await supabase
    .from("release_tracks")
    .select("id, public_audio_path")
    .eq("release_id", releaseId);

  if (tracksError) {
    return NextResponse.json(
      { error: "Could not load release tracks: " + tracksError.message },
      { status: 500 }
    );
  }

  const trackIds = (tracks ?? []).map((track) => track.id);

  // Delete only the release-to-source links, never the source songs or recordings.
  if (trackIds.length > 0) {
    const { error: sourceDeleteError } = await supabase
      .from("release_track_sources")
      .delete()
      .in("release_track_id", trackIds);

    if (sourceDeleteError) {
      return NextResponse.json(
        { error: "Could not remove release track links: " + sourceDeleteError.message },
        { status: 500 }
      );
    }

    const { error: trackDeleteError } = await supabase
      .from("release_tracks")
      .delete()
      .in("id", trackIds);

    if (trackDeleteError) {
      return NextResponse.json(
        { error: "Could not remove release tracks: " + trackDeleteError.message },
        { status: 500 }
      );
    }
  }

  const { error: releaseDeleteError } = await supabase
    .from("published_releases")
    .delete()
    .eq("id", releaseId);

  if (releaseDeleteError) {
    return NextResponse.json(
      { error: "Could not delete the release: " + releaseDeleteError.message },
      { status: 500 }
    );
  }

  const publicPaths = [
    release.public_artwork_path,
    ...(tracks ?? []).map((track) => track.public_audio_path),
  ].filter((path): path is string => Boolean(path));

  let storageWarning: string | null = null;
  if (publicPaths.length > 0) {
    const { error: storageError } = await supabase.storage
      .from("public-releases")
      .remove(publicPaths);

    if (storageError) {
      storageWarning =
        "The release was deleted, but some public files could not be removed: " +
        storageError.message;
    }
  }

  return NextResponse.json({
    success: true,
    message: storageWarning ?? "Release deleted successfully.",
    warning: storageWarning,
  });
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const { id: releaseId } = await params;

  // Confirm the Manager session.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "You must be logged in to publish a release." },
      { status: 401 }
    );
  }

  // Load the draft. RLS ensures only the studio owner can manage it.
  const { data: release, error: releaseError } = await supabase
    .from("published_releases")
    .select("*")
    .eq("id", releaseId)
    .single();

  if (releaseError || !release) {
    return NextResponse.json(
      { error: "Release not found or access denied." },
      { status: 404 }
    );
  }

  if (release.is_published) {
    return NextResponse.json(
      { error: "This release is already published." },
      { status: 409 }
    );
  }

  if (!release.title?.trim()) {
    return NextResponse.json(
      { error: "This release needs a title." },
      { status: 400 }
    );
  }

  if (
    !Array.isArray(release.artist_names) ||
    !release.artist_names.some(
      (name: unknown) => typeof name === "string" && name.trim()
    )
  ) {
    return NextResponse.json(
      { error: "Add at least one artist before publishing." },
      { status: 400 }
    );
  }

  if (!["Single", "EP", "Album"].includes(release.release_type)) {
    return NextResponse.json(
      { error: "Choose a valid release type." },
      { status: 400 }
    );
  }

  if (!release.slug?.trim()) {
    return NextResponse.json(
      { error: "This release needs a valid URL slug." },
      { status: 400 }
    );
  }

  if (!release.artwork_path) {
    return NextResponse.json(
      { error: "Choose cover artwork before publishing." },
      { status: 400 }
    );
  }

  // A Single must contain exactly one track.
  const { data: tracks, error: tracksError } = await supabase
    .from("release_tracks")
    .select("id, track_number, title, duration_seconds")
    .eq("release_id", releaseId)
    .order("track_number");

  if (tracksError) {
    return NextResponse.json(
      { error: "Could not load the selected song: " + tracksError.message },
      { status: 500 }
    );
  }

  if (!tracks?.length) {
    return NextResponse.json(
      { error: "Choose a song before publishing." },
      { status: 400 }
    );
  }

  if (release.release_type === "Single" && tracks.length !== 1) {
    return NextResponse.json(
      { error: "A Single must contain exactly one song." },
      { status: 400 }
    );
  }

  if (tracks.length !== 1) {
    return NextResponse.json(
      { error: "This simple publishing flow currently supports one song at a time." },
      { status: 400 }
    );
  }

  if (
    tracks.some(
      (track, index) =>
        track.track_number !== index + 1 || !track.title?.trim()
    )
  ) {
    return NextResponse.json(
      { error: "The selected song has incomplete track information." },
      { status: 400 }
    );
  }

  // Find the selected source recording for the release track.
  const trackIds = tracks.map((track) => track.id);

  const { data: sources, error: sourcesError } = await supabase
    .from("release_track_sources")
    .select("release_track_id, song_id, song_audio_id")
    .in("release_track_id", trackIds);

  if (sourcesError) {
    return NextResponse.json(
      { error: "Could not verify the selected song: " + sourcesError.message },
      { status: 500 }
    );
  }

  if (!sources || sources.length !== tracks.length) {
    return NextResponse.json(
      { error: "The selected song is missing its original recording link." },
      { status: 400 }
    );
  }

  const sourceByTrack = new Map(
    sources.map((source) => [source.release_track_id, source])
  );

  const audioIds = sources.map((source) => source.song_audio_id);

  const { data: recordings, error: recordingsError } = await supabase
    .from("song_audio")
    .select("id, song_id, audio_path, duration_seconds, is_selected_final")
    .in("id", audioIds);

  if (recordingsError) {
    return NextResponse.json(
      { error: "Could not verify the final recording: " + recordingsError.message },
      { status: 500 }
    );
  }

  const trackAssetPaths: Array<{
    trackId: string;
    publicPath: string;
  }> = [];

  // Copy every source file only as part of this final publish action.
  // Private source buckets remain private.
  const artworkExtension = getFileExtension(release.artwork_path);
  const publicArtworkPath =
    `releases/${releaseId}/artwork.${artworkExtension}`;

  const { data: artworkBlob, error: artworkDownloadError } =
    await supabase.storage
      .from("artwork")
      .download(release.artwork_path);

  if (artworkDownloadError || !artworkBlob) {
    return NextResponse.json(
      {
        error:
          "Could not access the selected cover artwork: " +
          (artworkDownloadError?.message ?? "File not found."),
      },
      { status: 400 }
    );
  }

  const audioBlobs: Array<{
    trackId: string;
    blob: Blob;
    publicPath: string;
    duration: number | null;
  }> = [];

  for (const track of tracks) {
    const source = sourceByTrack.get(track.id);
    const recording = recordings?.find(
      (item) => item.id === source?.song_audio_id
    );

    if (
      !source ||
      !recording ||
      recording.song_id !== source.song_id ||
      !recording.is_selected_final ||
      !recording.audio_path
    ) {
      return NextResponse.json(
        {
          error:
            "The selected final recording is no longer available. Please check the song's final recording in Song Library.",
        },
        { status: 400 }
      );
    }

    const { data: audioBlob, error: audioDownloadError } =
      await supabase.storage
        .from("audio")
        .download(recording.audio_path);

    if (audioDownloadError || !audioBlob) {
      return NextResponse.json(
        {
          error:
            `Could not access the final recording for "${track.title}": ` +
            (audioDownloadError?.message ?? "File not found."),
        },
        { status: 400 }
      );
    }

    const audioExtension = getFileExtension(recording.audio_path);

    audioBlobs.push({
      trackId: track.id,
      blob: audioBlob,
      publicPath:
        `releases/${releaseId}/tracks/${track.id}.${audioExtension}`,
      duration: recording.duration_seconds ?? track.duration_seconds ?? null,
    });
  }

  // Upload artwork and audio into the public bucket. This happens only
  // after the owner presses Publish Release.
  const { error: artworkUploadError } = await supabase.storage
    .from("public-releases")
    .upload(publicArtworkPath, artworkBlob, {
      upsert: true,
      contentType: safeContentType(artworkBlob),
      cacheControl: "31536000",
    });

  if (artworkUploadError) {
    return NextResponse.json(
      { error: "Could not publish the cover artwork: " + artworkUploadError.message },
      { status: 500 }
    );
  }

  for (const asset of audioBlobs) {
    const { error: audioUploadError } = await supabase.storage
      .from("public-releases")
      .upload(asset.publicPath, asset.blob, {
        upsert: true,
        contentType: safeContentType(asset.blob),
        cacheControl: "31536000",
      });

    if (audioUploadError) {
      return NextResponse.json(
        {
          error:
            "Could not publish the song audio: " + audioUploadError.message,
        },
        { status: 500 }
      );
    }

    trackAssetPaths.push({
      trackId: asset.trackId,
      publicPath: asset.publicPath,
    });
  }

  // Save the public asset paths before making the release visible.
  const { error: artworkPathError } = await supabase
    .from("published_releases")
    .update({
      public_artwork_path: publicArtworkPath,
      updated_at: new Date().toISOString(),
    })
    .eq("id", releaseId)
    .eq("is_published", false);

  if (artworkPathError) {
    return NextResponse.json(
      { error: "Files were copied, but the release could not be updated: " + artworkPathError.message },
      { status: 500 }
    );
  }

  for (const asset of trackAssetPaths) {
    const { error: trackPathError } = await supabase
      .from("release_tracks")
      .update({ public_audio_path: asset.publicPath })
      .eq("id", asset.trackId);

    if (trackPathError) {
      return NextResponse.json(
        { error: "Files were copied, but the track could not be updated: " + trackPathError.message },
        { status: 500 }
      );
    }
  }

  // Make the release visible only after all public copies and paths exist.
  const publishedAt = new Date().toISOString();

  const { data: updatedRelease, error: publishError } = await supabase
    .from("published_releases")
    .update({
      is_published: true,
      published_at: publishedAt,
      updated_at: publishedAt,
    })
    .eq("id", releaseId)
    .eq("is_published", false)
    .select("id, title, slug, is_published, published_at")
    .single();

  if (publishError || !updatedRelease) {
    return NextResponse.json(
      {
        error:
          "The files were copied, but the release could not be made public: " +
          (publishError?.message ?? "No release was updated."),
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    message: "Release published successfully.",
    release: updatedRelease,
    trackCount: tracks.length,
  });
}
