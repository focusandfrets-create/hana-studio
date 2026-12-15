
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase-browser";

type Release = {
  id: string;
  title: string;
  slug: string;
  artist_names: string[];
  release_type: "Single" | "EP" | "Album";
  release_date: string | null;
  artwork_path: string | null;
  is_published: boolean;
  published_at: string | null;
};

type Song = {
  id: string;
  title: string;
  genre: string | null;
  status: string;
};

type AudioTrack = {
  id: string;
  song_id: string;
  audio_path: string;
  duration_seconds: number | null;
  is_selected_final: boolean;
  generation_name: string | null;
};

type Artwork = {
  id: string;
  title: string;
  image_path: string;
  imageUrl?: string;
};

type ReleaseTrack = {
  id: string;
  release_id: string;
  track_number: number;
  title: string;
  artist_names: string[];
  duration_seconds: number | null;
  source?: {
    song_id: string;
    song_audio_id: string;
  };
};

type TrackSource = {
  release_track_id: string;
  song_id: string;
  song_audio_id: string;
};

export default function ReleaseEditorPage() {
  const params = useParams();
  const releaseId = params.id as string;
  const supabase = useMemo(() => createClient(), []);

  const [release, setRelease] = useState<Release | null>(null);
  const [songs, setSongs] = useState<Song[]>([]);
  const [finalAudio, setFinalAudio] = useState<AudioTrack[]>([]);
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [tracks, setTracks] = useState<ReleaseTrack[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [selectedArtwork, setSelectedArtwork] = useState("");

  const loadEditor = useCallback(async () => {
    setLoading(true);
    setMessage("");

    const [
      releaseResult,
      songsResult,
      artworkResult,
      tracksResult,
    ] = await Promise.all([
      supabase
        .from("published_releases")
        .select("*")
        .eq("id", releaseId)
        .single(),

      supabase
        .from("songs")
        .select("id, title, genre, status")
        .order("title"),

      supabase
        .from("artworks")
        .select("id, title, image_path")
        .order("created_at", { ascending: false }),

      supabase
        .from("release_tracks")
        .select("*")
        .eq("release_id", releaseId)
        .order("track_number"),
    ]);

    if (releaseResult.error) {
      setMessage("Could not load this release: " + releaseResult.error.message);
      setLoading(false);
      return;
    }

    const loadedRelease = releaseResult.data as Release;
    setRelease(loadedRelease);
    setSelectedArtwork(loadedRelease.artwork_path ?? "");

    const songRows = (songsResult.data ?? []) as Song[];
    setSongs(songRows);

    if (songsResult.error) {
      setMessage("Could not load songs: " + songsResult.error.message);
    }

    const artworkRows = (artworkResult.data ?? []) as Artwork[];

    const artworkWithUrls = await Promise.all(
      artworkRows.map(async (artwork) => {
        const { data } = await supabase.storage
          .from("artwork")
          .createSignedUrl(artwork.image_path, 60 * 60);

        return {
          ...artwork,
          imageUrl: data?.signedUrl,
        };
      })
    );

    setArtworks(artworkWithUrls);

    if (artworkResult.error) {
      setMessage("Could not load artwork: " + artworkResult.error.message);
    }

    const trackRows = (tracksResult.data ?? []) as ReleaseTrack[];

    if (tracksResult.error) {
      setMessage("Could not load release tracks: " + tracksResult.error.message);
      setLoading(false);
      return;
    }

    const trackIds = trackRows.map((track) => track.id);

    let sourceRows: TrackSource[] = [];

    if (trackIds.length > 0) {
      const { data: sourceData, error: sourceError } = await supabase
        .from("release_track_sources")
        .select("release_track_id, song_id, song_audio_id")
        .in("release_track_id", trackIds);

      if (sourceError) {
        setMessage("Could not load track sources: " + sourceError.message);
      } else {
        sourceRows = (sourceData ?? []) as TrackSource[];
      }
    }

    const sourceByTrack = new Map(
      sourceRows.map((source) => [source.release_track_id, source])
    );

    setTracks(
      trackRows.map((track) => ({
        ...track,
        source: sourceByTrack.get(track.id),
      }))
    );

    const songIds = songRows.map((song) => song.id);

    if (songIds.length > 0) {
      const { data: audioData, error: audioError } = await supabase
        .from("song_audio")
        .select(
          "id, song_id, audio_path, duration_seconds, is_selected_final, generation_name"
        )
        .in("song_id", songIds)
        .eq("is_selected_final", true);

      if (audioError) {
        setMessage("Could not check final recordings: " + audioError.message);
      } else {
        setFinalAudio((audioData ?? []) as AudioTrack[]);
      }
    } else {
      setFinalAudio([]);
    }

    setLoading(false);
  }, [releaseId, supabase]);

  useEffect(() => {
    void loadEditor();
  }, [loadEditor]);

  // Keep the Draft/Published badge in sync if this release changes elsewhere
  // (including the publishing API or another open Manager tab).
  useEffect(() => {
    const channel = supabase
      .channel(`release-status-${releaseId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "published_releases",
          filter: `id=eq.${releaseId}`,
        },
        (payload) => {
          const updated = payload.new as Partial<Release>;
          setRelease((current) =>
            current ? { ...current, ...updated } : current
          );
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [releaseId, supabase]);

  const availableSongs = songs.filter((song) => {
    const matchesSearch =
      song.title.toLowerCase().includes(search.toLowerCase()) ||
      (song.genre ?? "").toLowerCase().includes(search.toLowerCase());

    const alreadyAdded = tracks.some(
      (track) => track.source?.song_id === song.id
    );

    return matchesSearch && !alreadyAdded;
  });

  function getFinalRecording(songId: string) {
    return finalAudio.find((track) => track.song_id === songId);
  }

  function formatDuration(seconds: number | null) {
    if (seconds === null) return "Duration unavailable";

    const minutes = Math.floor(seconds / 60);
    const remainder = Math.floor(seconds % 60);

    return `${minutes}:${String(remainder).padStart(2, "0")}`;
  }

  async function addSong(song: Song) {
    if (!release) return;

    if (release.release_type === "Single" && tracks.length >= 1) {
      setMessage("A Single can contain only one song. Remove the current song first.");
      return;
    }

    const recording = getFinalRecording(song.id);

    if (!recording) {
      setMessage(
        `"${song.title}" does not have a selected final recording yet.`
      );
      return;
    }

    setSaving(true);
    setMessage("");

    const nextNumber =
      tracks.length > 0
        ? Math.max(...tracks.map((track) => track.track_number)) + 1
        : 1;

    const { data: newTrack, error: trackError } = await supabase
      .from("release_tracks")
      .insert({
        release_id: release.id,
        track_number: nextNumber,
        title: song.title,
        artist_names: release.artist_names ?? [],
        duration_seconds: recording.duration_seconds,
      })
      .select("*")
      .single();

    if (trackError || !newTrack) {
      setMessage(
        "Could not add this track: " +
          (trackError?.message ?? "Unknown error")
      );
      setSaving(false);
      return;
    }

    const { error: sourceError } = await supabase
      .from("release_track_sources")
      .insert({
        release_track_id: newTrack.id,
        song_id: song.id,
        song_audio_id: recording.id,
      });

    if (sourceError) {
      await supabase
        .from("release_tracks")
        .delete()
        .eq("id", newTrack.id);

      setMessage("Could not link the original recording: " + sourceError.message);
      setSaving(false);
      return;
    }

    setMessage(`"${song.title}" added to the release.`);
    await loadEditor();
    setSaving(false);
  }

  async function removeTrack(track: ReleaseTrack) {
    const confirmed = window.confirm(
      `Remove "${track.title}" from this release? The original song and recording will remain untouched.`
    );

    if (!confirmed) return;

    setSaving(true);
    setMessage("");

    const { error } = await supabase
      .from("release_tracks")
      .delete()
      .eq("id", track.id);

    if (error) {
      setMessage("Could not remove the track: " + error.message);
    } else {
      setMessage(`"${track.title}" removed from this release.`);
      await loadEditor();
    }

    setSaving(false);
  }

  async function moveTrack(index: number, direction: -1 | 1) {
    const newIndex = index + direction;

    if (newIndex < 0 || newIndex >= tracks.length) return;

    const reordered = [...tracks];
    const [moving] = reordered.splice(index, 1);
    reordered.splice(newIndex, 0, moving);

    setSaving(true);
    setMessage("");

    // Temporary unique positions avoid conflicts with the unique
    // (release_id, track_number) constraint while reordering.
    for (let i = 0; i < reordered.length; i++) {
      const { error } = await supabase
        .from("release_tracks")
        .update({ track_number: 100000 + i })
        .eq("id", reordered[i].id);

      if (error) {
        setMessage("Could not reorder tracks: " + error.message);
        setSaving(false);
        await loadEditor();
        return;
      }
    }

    for (let i = 0; i < reordered.length; i++) {
      const { error } = await supabase
        .from("release_tracks")
        .update({ track_number: i + 1 })
        .eq("id", reordered[i].id);

      if (error) {
        setMessage("Could not finish reordering: " + error.message);
        setSaving(false);
        await loadEditor();
        return;
      }
    }

    setMessage("Track order updated.");
    await loadEditor();
    setSaving(false);
  }

  async function changeReleaseType(nextType: Release["release_type"]) {
    if (!release || nextType === release.release_type) return;

    if (nextType === "Single" && tracks.length > 1) {
      setMessage(
        "This release has multiple tracks. Remove all but one track before changing it to Single."
      );
      return;
    }

    setSaving(true);
    setMessage("");

    const { error } = await supabase
      .from("published_releases")
      .update({
        release_type: nextType,
        updated_at: new Date().toISOString(),
      })
      .eq("id", release.id);

    if (error) {
      setMessage("Could not change release type: " + error.message);
    } else {
      setRelease({ ...release, release_type: nextType });
      setMessage(`Release type changed to ${nextType}.`);
    }

    setSaving(false);
  }

  async function saveArtwork() {
    if (!release) return;

    setSaving(true);
    setMessage("");

    const { error } = await supabase
      .from("published_releases")
      .update({
        artwork_path: selectedArtwork || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", release.id);

    if (error) {
      setMessage("Could not save release artwork: " + error.message);
    } else {
      setMessage("Release artwork saved.");
      setRelease({ ...release, artwork_path: selectedArtwork || null });
    }

    setSaving(false);
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#0b1714] p-8 text-white">
        Loading release editor...
      </main>
    );
  }

  if (!release) {
    return (
      <main className="min-h-screen bg-[#0b1714] p-8 text-white">
        <p>Release not found.</p>
        <Link
          href="/manager/releases"
          className="mt-4 inline-block text-emerald-400"
        >
          ← Back to Releases
        </Link>
      </main>
    );
  }

  const selectedArtworkRecord = artworks.find(
    (artwork) => artwork.image_path === selectedArtwork
  );

  const totalDuration = tracks.reduce(
    (total, track) => total + (track.duration_seconds ?? 0),
    0
  );

  // A Single must have exactly one track. EPs and Albums may contain
  // multiple tracks; every included track must link to its selected final audio.
  const hasValidTrackCount =
    tracks.length > 0 &&
    (release.release_type !== "Single" || tracks.length === 1);

  const tracksMissingFinalRecording = tracks.filter((track) => {
    if (!track.source?.song_id || !track.source?.song_audio_id) return true;

    return !finalAudio.some(
      (audio) =>
        audio.song_id === track.source?.song_id &&
        audio.id === track.source?.song_audio_id &&
        audio.is_selected_final
    );
  });

  const allTracksHaveFinalRecordings =
    tracks.length > 0 && tracksMissingFinalRecording.length === 0;

  const hasValidArtwork = Boolean(
    selectedArtwork &&
    artworks.some((artwork) => artwork.image_path === selectedArtwork)
  );

  const isReleaseReady = Boolean(
    release.title.trim() &&
    release.artist_names?.some((name) => name.trim()) &&
    hasValidTrackCount &&
    allTracksHaveFinalRecordings &&
    hasValidArtwork
  );

  const readinessMessage = !hasValidTrackCount
    ? release.release_type === "Single" && tracks.length > 1
      ? "A Single can contain only one track."
      : "Add at least one track."
    : !allTracksHaveFinalRecordings
      ? `Check final recordings for: ${tracksMissingFinalRecording.map((track) => track.title).join(", ")}.`
      : !hasValidArtwork
        ? "Choose cover artwork."
        : !release.title.trim() || !release.artist_names?.some((name) => name.trim())
          ? "Complete the release title and artist information."
          : "Ready to publish.";


  return (
    <main className="min-h-screen bg-[#0b1714] px-4 py-6 text-white sm:px-6 lg:px-10 lg:py-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <header>
          <Link
            href="/manager/releases"
            className="text-sm text-white/50 hover:text-white"
          >
            ← Back to Releases
          </Link>

          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.25em] text-emerald-400">
            HANA STUDIO / RELEASE EDITOR
          </p>

          <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-3xl font-semibold sm:text-4xl">
                {release.title}
              </h1>
              <p className="mt-2 text-sm text-white/45">
                {release.artist_names?.join(", ") || "Artist not specified"}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <label htmlFor="release-type" className="text-xs font-medium text-white/50">
                  Release type
                </label>
                <select
                  id="release-type"
                  value={release.release_type}
                  disabled={saving}
                  onChange={(event) =>
                    void changeReleaseType(event.target.value as Release["release_type"])
                  }
                  className="rounded-lg border border-white/10 bg-[#10221d] px-3 py-2 text-sm text-white outline-none transition focus:border-emerald-500 disabled:opacity-50"
                >
                  <option value="Single">Single</option>
                  <option value="EP">EP</option>
                  <option value="Album">Album</option>
                </select>
                <span className="text-xs text-white/35">Changes are saved automatically.</span>
              </div>
            </div>

            <span
              className={`w-fit rounded-full px-3 py-1.5 text-xs ${
                release.is_published
                  ? "bg-emerald-400/10 text-emerald-300"
                  : "bg-amber-400/10 text-amber-300"
              }`}
            >
              {release.is_published ? "Published — public" : "Draft — not public"}
            </span>
          </div>
        </header>

        {message && (
          <div className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/75">
            {message}
          </div>
        )}

<section className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
        Ready to share?
      </p>
      <h2 className="mt-2 text-xl font-semibold">Publish this release</h2>
      <p className="mt-1 text-sm text-white/45">
        {release.release_type === "Single"
          ? "Choose one song and its cover artwork. We’ll handle the rest."
          : "Add your tracks and choose the release cover artwork. We’ll handle the rest."}
      </p>
    </div>
    <span className={`w-fit rounded-full px-3 py-1.5 text-xs ${
      isReleaseReady
        ? "bg-emerald-400/10 text-emerald-300"
        : "bg-amber-400/10 text-amber-300"
    }`}>
      {isReleaseReady ? "Ready to publish" : readinessMessage}
    </span>
  </div>

  <button
    type="button"
    disabled={saving || !isReleaseReady}
    onClick={async () => {
      const confirmed = window.confirm(
        `Publish “${release.title}” with its selected song and artwork? It will become visible on the Listener website.`
      );

      if (!confirmed) return;

      setSaving(true);
      setMessage("Publishing your release...");

      try {
        const { error: artworkError } = await supabase
          .from("published_releases")
          .update({
            artwork_path: selectedArtwork,
            updated_at: new Date().toISOString(),
          })
          .eq("id", release.id);

        if (artworkError) throw new Error(artworkError.message);

        const response = await fetch(
          `/api/manager/releases/${release.id}/publish`,
          { method: "POST" }
        );
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Could not publish this release.");
        }

        setMessage(`“${result.release.title}” is now published.`);
        await loadEditor();
      } catch (error) {
        setMessage(
          error instanceof Error ? error.message : "Could not publish this release."
        );
      } finally {
        setSaving(false);
      }
    }}
    className="mt-5 w-full rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
  >
    {saving ? "Publishing..." : "Publish Release"}
  </button>
</section>


        <section className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
            <div className="mb-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
                Tracklist
              </p>
              <h2 className="mt-2 text-xl font-semibold">
                Release tracks
              </h2>
              <p className="mt-2 text-sm text-white/45">
                Add songs from your library and arrange their order.
              </p>
            </div>

            {tracks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 px-5 py-10 text-center">
                <p className="text-2xl text-white/30">♫</p>
                <p className="mt-3 text-sm text-white/60">
                  No tracks added yet.
                </p>
                <p className="mt-1 text-xs text-white/35">
                  Select songs from your library below.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {tracks.map((track, index) => (
                  <article
                    key={track.id}
                    className="flex flex-col gap-3 rounded-xl border border-white/10 bg-black/10 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-400/10 text-sm font-semibold text-emerald-300">
                      {String(index + 1).padStart(2, "0")}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-medium">
                        {track.title}
                      </h3>
                      <p className="mt-1 text-xs text-white/40">
                        {track.artist_names?.join(", ") || "Artist not specified"}
                        {" · "}
                        {formatDuration(track.duration_seconds)}
                      </p>
                      <p className="mt-1 text-[11px] text-emerald-300/70">
                        Original song linked
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={saving || index === 0}
                        onClick={() => void moveTrack(index, -1)}
                        className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/70 hover:bg-white/5 disabled:opacity-25"
                        aria-label="Move track up"
                      >
                        ↑
                      </button>

                      <button
                        type="button"
                        disabled={saving || index === tracks.length - 1}
                        onClick={() => void moveTrack(index, 1)}
                        className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/70 hover:bg-white/5 disabled:opacity-25"
                        aria-label="Move track down"
                      >
                        ↓
                      </button>

                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void removeTrack(track)}
                        className="rounded-lg border border-red-400/20 px-3 py-2 text-xs text-red-300 hover:bg-red-400/10 disabled:opacity-40"
                      >
                        Remove
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <div className="mt-5 border-t border-white/10 pt-4 text-xs text-white/40">
              {tracks.length} {tracks.length === 1 ? "track" : "tracks"}
              {" · "}
              {formatDuration(totalDuration)}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
              Release artwork
            </p>
            <h2 className="mt-2 text-xl font-semibold">
              Choose cover artwork
            </h2>
            <p className="mt-2 text-sm text-white/45">
              This artwork belongs to the release, independently of individual
              song artwork.
            </p>

            <div className="mt-5 aspect-square max-w-sm overflow-hidden rounded-xl border border-white/10 bg-black/20">
              {selectedArtworkRecord?.imageUrl ? (
                <img
                  src={selectedArtworkRecord.imageUrl}
                  alt="Selected release artwork"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-5xl text-white/20">
                  ♫
                </div>
              )}
            </div>

            <p className="mt-3 text-sm text-white/55">
              {selectedArtworkRecord?.title ?? "No artwork selected"}
            </p>

            {artworks.length === 0 ? (
              <p className="mt-5 text-sm text-white/40">
                Your Artwork Library is empty.
              </p>
            ) : (
              <div className="mt-5 grid grid-cols-3 gap-2">
                {artworks.map((artwork) => (
                  <button
                    key={artwork.id}
                    type="button"
                    onClick={() =>
                      setSelectedArtwork(
                        selectedArtwork === artwork.image_path
                          ? ""
                          : artwork.image_path
                      )
                    }
                    className={`overflow-hidden rounded-lg border-2 transition ${
                      selectedArtwork === artwork.image_path
                        ? "border-emerald-400"
                        : "border-transparent"
                    }`}
                    title={artwork.title}
                  >
                    <div className="aspect-square bg-black/20">
                      {artwork.imageUrl && (
                        <img
                          src={artwork.imageUrl}
                          alt={artwork.title}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}

            <p className="mt-4 text-xs text-white/40">
              Your selected cover will be saved automatically when you publish.
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
          <div className="mb-5">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
              Song Library
            </p>
            <h2 className="mt-2 text-xl font-semibold">
              Add songs to this release
            </h2>
            <p className="mt-2 text-sm text-white/45">
              Only songs with a selected final recording can be added.
            </p>
          </div>

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search your songs..."
            className="mb-5 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none placeholder:text-white/25 focus:border-emerald-500 sm:max-w-md"
          />

          {availableSongs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 px-5 py-10 text-center text-sm text-white/40">
              {songs.length === 0
                ? "No songs found in your Song Library."
                : "No matching songs available. They may already be added or your search has no matches."}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {availableSongs.map((song) => {
                const recording = getFinalRecording(song.id);

                return (
                  <article
                    key={song.id}
                    className="flex flex-col gap-3 rounded-xl border border-white/10 bg-black/10 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-medium">
                        {song.title}
                      </h3>
                      <p className="mt-1 text-xs text-white/40">
                        {song.genre || "Genre not specified"}
                        {" · "}
                        {song.status.replaceAll("_", " ")}
                      </p>

                      {recording ? (
                        <p className="mt-2 text-xs text-emerald-300">
                          Final recording available
                          {recording.duration_seconds !== null
                            ? ` · ${formatDuration(recording.duration_seconds)}`
                            : ""}
                        </p>
                      ) : (
                        <p className="mt-2 text-xs text-amber-300">
                          No final recording selected
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={saving || !recording}
                      onClick={() => void addSong(song)}
                      className="shrink-0 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      Add track
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>

      </div>
    </main>
  );
}
