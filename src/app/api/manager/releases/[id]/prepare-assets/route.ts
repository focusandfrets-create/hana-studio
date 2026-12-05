
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";

function getFileExtension(path: string) {
  const filename = path.split("/").pop() ?? "";
  const match = filename.match(/\.([a-zA-Z0-9]+)$/);

  return match ? match[1].toLowerCase() : "bin";
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const { id: releaseId } = await params;

  // 1. Authenticate the Manager.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "You must be logged in." },
      { status: 401 }
    );
  }

  // 2. Load the release.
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

  if (!release.artwork_path) {
    return NextResponse.json(
      { error: "Choose and save release artwork first." },
      { status: 400 }
    );
  }

  // 3. Load release tracks.
  const { data: tracks, error: tracksError } = await supabase
    .from("release_tracks")
    .select("id, track_number, title")
    .eq("release_id", releaseId)
    .order("track_number");

  if (tracksError) {
    return NextResponse.json(
      { error: tracksError.message },
      { status: 500 }
    );
  }

  if (!tracks?.length) {
    return NextResponse.json(
      { error: "Add at least one track first." },
      { status: 400 }
    );
  }

  // 4. Load the original source links.
  const trackIds = tracks.map((track) => track.id);

  const { data: sources, error: sourcesError } = await supabase
    .from("release_track_sources")
    .select("release_track_id, song_id, song_audio_id")
    .in("release_track_id", trackIds);

  if (sourcesError) {
    return NextResponse.json(
      { error: sourcesError.message },
      { status: 500 }
    );
  }

  if (!sources || sources.length !== tracks.length) {
    return NextResponse.json(
      { error: "One or more tracks have no linked source recording." },
      { status: 400 }
    );
  }

  // 5. Verify every source is still the selected final recording.
  const audioIds = sources.map((source) => source.song_audio_id);

  const { data: recordings, error: recordingsError } = await supabase
    .from("song_audio")
    .select("id, song_id, audio_path, is_selected_final")
    .in("id", audioIds);

  if (recordingsError) {
    return NextResponse.json(
      { error: recordingsError.message },
      { status: 500 }
    );
  }

  const recordingById = new Map(
    (recordings ?? []).map((recording) => [recording.id, recording])
  );

  const trackSources = [];

  for (const track of tracks) {
    const source = sources.find(
      (item) => item.release_track_id === track.id
    );

    if (!source) {
      return NextResponse.json(
        { error: `No source found for "${track.title}".` },
        { status: 400 }
      );
    }

    const recording = recordingById.get(source.song_audio_id);

    if (
      !recording ||
      recording.song_id !== source.song_id ||
      !recording.is_selected_final ||
      !recording.audio_path
    ) {
      return NextResponse.json(
        {
          error: `The final recording for "${track.title}" needs attention. Please check the source recording in the Song Library.`,
        },
        { status: 400 }
      );
    }

    trackSources.push({
      track,
      recording,
    });
  }

  // 6. Download all private source files before uploading anything.
  const { data: artworkBlob, error: artworkDownloadError } =
    await supabase.storage
      .from("artwork")
      .download(release.artwork_path);

  if (artworkDownloadError || !artworkBlob) {
    return NextResponse.json(
      {
        error:
          "Could not download private release artwork: " +
          (artworkDownloadError?.message ?? "Unknown error"),
      },
      { status: 400 }
    );
  }

  const downloadedTracks = [];

  for (const item of trackSources) {
    const { data: audioBlob, error: audioDownloadError } =
      await supabase.storage
        .from("audio")
        .download(item.recording.audio_path);

    if (audioDownloadError || !audioBlob) {
      return NextResponse.json(
        {
          error:
            `Could not download the audio for "${item.track.title}": ` +
            (audioDownloadError?.message ?? "Unknown error"),
        },
        { status: 400 }
      );
    }

    downloadedTracks.push({
      ...item,
      audioBlob,
    });
  }

  // 7. Copy artwork into the public bucket.
  const artworkExtension = getFileExtension(release.artwork_path);
  const publicArtworkPath =
    `releases/${releaseId}/artwork.${artworkExtension}`;

  const { error: artworkUploadError } = await supabase.storage
    .from("public-releases")
    .upload(publicArtworkPath, artworkBlob, {
      upsert: true,
      contentType: artworkBlob.type || "application/octet-stream",
    });

  if (artworkUploadError) {
    return NextResponse.json(
      {
        error:
          "Could not upload public release artwork: " +
          artworkUploadError.message,
      },
      { status: 500 }
    );
  }

  // 8. Copy each final recording into the public bucket.
  const preparedTracks = [];

  for (const item of downloadedTracks) {
    const extension = getFileExtension(item.recording.audio_path);

    const publicAudioPath =
      `releases/${releaseId}/tracks/${item.track.id}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("public-releases")
      .upload(publicAudioPath, item.audioBlob, {
        upsert: true,
        contentType: item.audioBlob.type || "application/octet-stream",
      });

    if (uploadError) {
      return NextResponse.json(
        {
          error:
            `Could not copy "${item.track.title}" into public storage: ` +
            uploadError.message,
        },
        { status: 500 }
      );
    }

    preparedTracks.push({
      trackId: item.track.id,
      title: item.track.title,
      publicAudioPath,
    });
  }

  // 9. Save the public paths in the release tables.
  const { error: releaseUpdateError } = await supabase
    .from("published_releases")
    .update({
      public_artwork_path: publicArtworkPath,
      updated_at: new Date().toISOString(),
    })
    .eq("id", releaseId);

  if (releaseUpdateError) {
    return NextResponse.json(
      {
        error:
          "Files were copied, but the release artwork path could not be saved: " +
          releaseUpdateError.message,
      },
      { status: 500 }
    );
  }

  for (const item of preparedTracks) {
    const { error: trackUpdateError } = await supabase
      .from("release_tracks")
      .update({
        public_audio_path: item.publicAudioPath,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.trackId);

    if (trackUpdateError) {
      return NextResponse.json(
        {
          error:
            `Files were copied, but the public path for "${item.title}" could not be saved: ` +
            trackUpdateError.message,
        },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    success: true,
    message: "Public assets prepared successfully.",
    release: release.title,
    artwork: publicArtworkPath,
    tracks: preparedTracks,
    published: false,
  });
}
