 "use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase-browser";

type Song = {
  id: string;
  title: string;
  genre: string | null;
  subgenre: string | null;
  bpm: number | null;
  status: string;
  mood: string | null;
  energy: string | null;
  language: string | null;
  lyrics: string | null;
  release_date: string | null;
  release_type: string | null;
  artwork_path: string | null;
  artwork_id: string | null;
  creation_brief: Record<string, unknown> | null;
};

type LibraryArtwork = {
  id: string;
  title: string;
  description: string | null;
  image_path: string;
  imageUrl?: string;
};

type AudioTrack = {
  id: string;
  song_id: string;
  generation_name: string | null;
  generation_number: number | null;
  platform: "suno" | "other" | "insmelo";
  audio_path: string;
  duration_seconds: number | null;
  file_format: string | null;
  file_size_bytes: number | null;
  notes: string | null;
  is_selected_final: boolean;
  created_at: string;
  playbackUrl?: string;
};

const inputClass =
  "w-full rounded-xl border border-[#dce7df] bg-white px-4 py-3 text-sm text-[#203b30] outline-none transition focus:border-[#608b70]";

const labelClass = "mb-2 block text-sm font-medium text-[#496454]";

function formatDuration(seconds: number | null) {
  if (seconds === null || !Number.isFinite(seconds)) return "Duration unavailable";
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function formatFileSize(bytes: number | null) {
  if (!bytes) return "";
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function SongDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const songId = params.id as string;

  const [song, setSong] = useState<Song | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingSong, setDeletingSong] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState("");
  const [message, setMessage] = useState("");
  const [activeSection, setActiveSection] = useState<
    "overview" | "lyrics" | "release"
  >("overview");

  const [audioTracks, setAudioTracks] = useState<AudioTrack[]>([]);
  const [audioLoading, setAudioLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [audioMessage, setAudioMessage] = useState("");
  const [deletingTrackId, setDeletingTrackId] = useState<string | null>(null);
  const [generationName, setGenerationName] = useState("");
  const [platform, setPlatform] = useState<"suno" | "insmelo" | "other">("suno");
  const [audioNotes, setAudioNotes] = useState("");

  const [libraryArtworks, setLibraryArtworks] = useState<LibraryArtwork[]>([]);
  const [artworkLoading, setArtworkLoading] = useState(true);
  const [selectedArtworkId, setSelectedArtworkId] = useState("");

  const [form, setForm] = useState({
    title: "",
    genre: "",
    subgenre: "",
    bpm: "",
    status: "concept",
    mood: "",
    energy: "",
    language: "",
    lyrics: "",
    release_date: "",
    release_type: "",
    artwork_path: "",
  });

  useEffect(() => {
    async function loadSong() {
      const { data, error } = await supabase
        .from("songs")
        .select("*")
        .eq("id", songId)
        .single();

      if (error) {
        console.error(error);
        setMessage("Unable to load this song.");
        setLoading(false);
        return;
      }

      const loadedSong = data as Song;
      setSong(loadedSong);
      setSelectedArtworkId(loadedSong.artwork_id ?? "");
      setForm({
        title: loadedSong.title ?? "",
        genre: loadedSong.genre ?? "",
        subgenre: loadedSong.subgenre ?? "",
        bpm: loadedSong.bpm?.toString() ?? "",
        status: loadedSong.status ?? "concept",
        mood: loadedSong.mood ?? "",
        energy: loadedSong.energy ?? "",
        language: loadedSong.language ?? "",
        lyrics: loadedSong.lyrics ?? "",
        release_date: loadedSong.release_date ?? "",
        release_type: loadedSong.release_type ?? "",
        artwork_path: loadedSong.artwork_path ?? "",
      });
      setLoading(false);
    }

    if (songId) loadSong();
  }, [songId]);

  async function loadAudioTracks() {
    if (!songId) return;
    setAudioLoading(true);

    const { data, error } = await supabase
      .from("song_audio")
      .select("*")
      .eq("song_id", songId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Audio list error:", error);
      setAudioMessage(
        "Audio records could not be loaded. Check the song_audio table permissions."
      );
      setAudioLoading(false);
      return;
    }

    const tracks = (data ?? []) as AudioTrack[];
    const tracksWithUrls = await Promise.all(
      tracks.map(async (track) => {
        const { data: signedData, error: signedError } = await supabase.storage
          .from("audio")
          .createSignedUrl(track.audio_path, 60 * 60);

        if (signedError) {
          console.error("Audio URL error:", signedError);
          return track;
        }

        return { ...track, playbackUrl: signedData.signedUrl };
      })
    );

    setAudioTracks(tracksWithUrls);
    setAudioLoading(false);
  }

  useEffect(() => {
    if (songId) loadAudioTracks();
    // loadAudioTracks is intentionally called when the song ID changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songId]);

  useEffect(() => {
    async function loadArtworkLibrary() {
      setArtworkLoading(true);

      const { data, error } = await supabase
        .from("artworks")
        .select("id, title, description, image_path")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Artwork Library error:", error);
        setArtworkLoading(false);
        return;
      }

      const rows = (data ?? []) as LibraryArtwork[];
      const rowsWithUrls = await Promise.all(
        rows.map(async (artwork) => {
          const { data: signedData, error: signedError } = await supabase.storage
            .from("artwork")
            .createSignedUrl(artwork.image_path, 60 * 60);

          if (signedError) {
            console.error("Artwork preview URL error:", signedError);
            return artwork;
          }

          return { ...artwork, imageUrl: signedData.signedUrl };
        })
      );

      setLibraryArtworks(rowsWithUrls);
      setArtworkLoading(false);
    }

    void loadArtworkLibrary();
  }, []);

  const selectedArtwork = libraryArtworks.find(
    (artwork) => artwork.id === selectedArtworkId
  );

  function updateField(field: keyof typeof form, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  async function saveSong() {
    if (!form.title.trim()) {
      setMessage("Please enter a song title.");
      return;
    }

    setSaving(true);
    setMessage("");

    const { error } = await supabase
      .from("songs")
      .update({
        title: form.title.trim(),
        genre: form.genre || null,
        subgenre: form.subgenre || null,
        bpm: form.bpm ? Number(form.bpm) : null,
        status: form.status,
        mood: form.mood || null,
        energy: form.energy || null,
        language: form.language || null,
        lyrics: form.lyrics || null,
        release_date: form.release_date || null,
        release_type: form.release_type || null,
        artwork_id: selectedArtworkId || null,
        artwork_path: selectedArtwork?.image_path ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", songId);

    if (error) {
      console.error(error);
      setMessage("Something went wrong. Your changes were not saved.");
    } else {
      setMessage("Your song has been saved successfully.");
      setSong((previous) =>
        previous
          ? {
              ...previous,
              title: form.title.trim(),
              artwork_id: selectedArtworkId || null,
              artwork_path: selectedArtwork?.image_path ?? null,
            }
          : previous
      );
    }

    setSaving(false);
  }

  async function deleteSong() {
    if (!song || deletingSong) return;

    const confirmed = window.confirm(
      `Delete "${song.title}" permanently? This will remove the song and its uploaded recordings. This action cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingSong(true);
    setDeleteMessage("");

    // A song used by any release track must be detached from that release first.
    const { data: releaseLinks, error: releaseLinkError } = await supabase
      .from("release_track_sources")
      .select("release_track_id")
      .eq("song_id", songId)
      .limit(1);

    if (releaseLinkError) {
      console.error("Song release-link check failed:", releaseLinkError);
      setDeleteMessage(
        `Could not verify whether this song is used in a release. Nothing was deleted. ${releaseLinkError.message}`
      );
      setDeletingSong(false);
      return;
    }

    if (releaseLinks && releaseLinks.length > 0) {
      setDeleteMessage(
        "This song is linked to a release. Remove it from the release draft first, then try deleting it again."
      );
      setDeletingSong(false);
      return;
    }

    // Collect storage paths before removing the database records.
    const { data: recordings, error: recordingsError } = await supabase
      .from("song_audio")
      .select("id, audio_path")
      .eq("song_id", songId);

    if (recordingsError) {
      console.error("Song recording lookup failed:", recordingsError);
      setDeleteMessage(
        `Could not load this song's recordings. Nothing was deleted. ${recordingsError.message}`
      );
      setDeletingSong(false);
      return;
    }

    // Remove the song's artist links, if any.
    const { error: artistLinksError } = await supabase
      .from("song_artists")
      .delete()
      .eq("song_id", songId);

    if (artistLinksError) {
      console.error("Song artist-link deletion failed:", artistLinksError);
      setDeleteMessage(
        `Could not remove the song's artist links. Nothing else was deleted. ${artistLinksError.message}`
      );
      setDeletingSong(false);
      return;
    }

    // Remove recording metadata, then the song itself.
    const { error: audioRowsError } = await supabase
      .from("song_audio")
      .delete()
      .eq("song_id", songId);

    if (audioRowsError) {
      console.error("Song recording deletion failed:", audioRowsError);
      setDeleteMessage(
        `Could not remove the song's recording records. The song was not deleted. ${audioRowsError.message}`
      );
      setDeletingSong(false);
      return;
    }

    const { error: songDeleteError } = await supabase
      .from("songs")
      .delete()
      .eq("id", songId);

    if (songDeleteError) {
      console.error("Song deletion failed:", songDeleteError);
      setDeleteMessage(
        `The song could not be deleted. Its recording records were removed, but the audio files have been kept. ${songDeleteError.message}`
      );
      setDeletingSong(false);
      return;
    }

    // Remove only this song's audio objects. Shared artwork is deliberately untouched.
    const audioPaths = (recordings ?? [])
      .map((recording) => recording.audio_path)
      .filter((path): path is string => Boolean(path));

    let storageWarning = "";
    if (audioPaths.length > 0) {
      const { error: storageError } = await supabase.storage
        .from("audio")
        .remove(audioPaths);

      if (storageError) {
        console.error("Song audio storage cleanup failed:", storageError);
        storageWarning =
          " The song was deleted, but one or more audio files could not be removed from storage.";
      }
    }

    if (storageWarning) {
      setDeleteMessage(storageWarning.trim());
      setDeletingSong(false);
      router.push("/manager/songs");
      return;
    }

    router.push("/manager/songs");
    router.refresh();
  }

  async function uploadAudio(file: File | null) {
    if (!file) return;

    if (!file.type.startsWith("audio/")) {
      setAudioMessage("Please choose an audio file.");
      return;
    }

    // Supabase Storage's default upload limit is commonly 50 MB.
    // Keep the UI limit aligned with that default unless the bucket is configured otherwise.
    if (file.size > 50 * 1024 * 1024) {
      setAudioMessage("This file is larger than 50 MB. Please upload a smaller audio file.");
      return;
    }

    setUploading(true);
    setAudioMessage("");

    const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `${songId}/${Date.now()}-${safeFileName}`;

    const { error: uploadError } = await supabase.storage
      .from("audio")
      .upload(storagePath, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type || "audio/mpeg",
      });

    if (uploadError) {
      console.error("Audio upload error:", uploadError);
      setAudioMessage(`Upload failed: ${uploadError.message}`);
      setUploading(false);
      return;
    }

    const { error: insertError } = await supabase.from("song_audio").insert({
      song_id: songId,
      generation_name: generationName.trim() || file.name.replace(/\.[^/.]+$/, ""),
      platform,
      audio_path: storagePath,
      file_format: file.name.split(".").pop()?.toLowerCase() ?? null,
      file_size_bytes: file.size,
      notes: audioNotes.trim() || null,
      is_selected_final: false,
    });

    if (insertError) {
      console.error("Audio record error:", insertError);
      // Remove the uploaded object if its database record could not be created.
      await supabase.storage.from("audio").remove([storagePath]);
      setAudioMessage(`The file uploaded, but its record could not be saved: ${insertError.message}`);
      setUploading(false);
      return;
    }

    setGenerationName("");
    setAudioNotes("");
    setAudioMessage("Audio uploaded successfully.");
    await loadAudioTracks();
    setUploading(false);
  }

  async function markAsFinal(trackId: string) {
    setAudioMessage("");

    const { error: clearError } = await supabase
      .from("song_audio")
      .update({ is_selected_final: false })
      .eq("song_id", songId);

    if (clearError) {
      console.error(clearError);
      setAudioMessage(`Could not update the final recording: ${clearError.message}`);
      return;
    }

    const { error: selectError } = await supabase
      .from("song_audio")
      .update({ is_selected_final: true })
      .eq("id", trackId)
      .eq("song_id", songId);

    if (selectError) {
      console.error(selectError);
      setAudioMessage(`Could not select this recording: ${selectError.message}`);
      await loadAudioTracks();
      return;
    }

    setAudioMessage("Final recording updated.");
    await loadAudioTracks();
  }

  async function deleteAudioTrack(track: AudioTrack) {
    const trackName = track.generation_name || "this recording";
    const confirmed = window.confirm(
      `Delete "${trackName}" permanently? This will remove its audio record and uploaded file.`
    );
    if (!confirmed) return;

    setDeletingTrackId(track.id);
    setAudioMessage("");

    // Keep recordings that are referenced by a release.
    const { data: linkedSources, error: linkError } = await supabase
      .from("release_track_sources")
      .select("release_track_id")
      .eq("song_audio_id", track.id)
      .limit(1);

    if (linkError) {
      console.error("Recording release-link check failed:", linkError);
      setAudioMessage(
        `Could not verify whether this recording is used by a release: ${linkError.message}`
      );
      setDeletingTrackId(null);
      return;
    }

    if (linkedSources && linkedSources.length > 0) {
      setAudioMessage(
        "This recording is linked to a release and cannot be deleted. Remove it from the release first."
      );
      setDeletingTrackId(null);
      return;
    }

    // Remove the database row first so a failed database operation never loses the file.
    const { error: deleteError } = await supabase
      .from("song_audio")
      .delete()
      .eq("id", track.id)
      .eq("song_id", songId);

    if (deleteError) {
      console.error("Recording delete error:", deleteError);
      setAudioMessage(`Could not delete this recording: ${deleteError.message}`);
      setDeletingTrackId(null);
      return;
    }

    const { error: storageError } = await supabase.storage
      .from("audio")
      .remove([track.audio_path]);

    if (storageError) {
      console.error("Audio file cleanup error:", storageError);
      setAudioMessage(
        "The recording was removed from the list, but its stored audio file could not be deleted. You may need to remove that file from Storage."
      );
    } else {
      setAudioMessage("Recording deleted successfully.");
    }

    await loadAudioTracks();
    setDeletingTrackId(null);
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f5f8f4] p-8 text-[#496454]">
        Loading song details...
      </main>
    );
  }

  if (!song) {
    return (
      <main className="min-h-screen bg-[#f5f8f4] p-8">
        <p className="text-[#496454]">Song not found.</p>
        <button
          onClick={() => router.push("/manager/songs")}
          className="mt-4 rounded-xl bg-[#315d48] px-5 py-3 text-sm text-white"
        >
          Back to Song Library
        </button>
      </main>
    );
  }

  const navigation = [
    { id: "overview", label: "Overview", number: "01" },
    { id: "lyrics", label: "Lyrics", number: "02" },
    { id: "release", label: "Release Information", number: "03" },
  ] as const;

  return (
    <main className="min-h-screen bg-[#f5f8f4] px-5 py-8 text-[#203b30] md:px-10">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => router.push("/manager/songs")}
            className="mb-5 text-sm text-[#64816d] hover:text-[#315d48]"
          >
            ← Back to Song Library
          </button>

          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#829787]">
                HANA STUDIO / SONG DETAILS
              </p>
              <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
                {form.title || "Untitled Song"}
              </h1>
              <p className="mt-2 text-sm text-[#789080]">
                Manage your song information, lyrics and recordings.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={deleteSong}
                disabled={deletingSong || saving}
                className="rounded-xl border border-[#e6c9c2] bg-white px-5 py-3 text-sm font-medium text-[#a14f43] transition hover:bg-[#fff5f2] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deletingSong ? "Deleting..." : "Delete Song"}
              </button>
              <button
                type="button"
                onClick={saveSong}
                disabled={saving || deletingSong}
                className="rounded-xl bg-[#315d48] px-6 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#244b39] disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <div className="mb-8 flex flex-wrap gap-2 border-b border-[#dce7df] pb-4">
          {navigation.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              className={`rounded-xl px-4 py-3 text-sm transition ${
                activeSection === item.id
                  ? "bg-[#315d48] text-white"
                  : "bg-white text-[#607968] hover:bg-[#eaf1eb]"
              }`}
            >
              <span className="mr-2 text-xs opacity-70">{item.number}</span>
              {item.label}
            </button>
          ))}
        </div>

        {/* Overview */}
        {activeSection === "overview" && (
          <section className="rounded-2xl border border-[#e1eae2] bg-white p-6 shadow-sm md:p-8">
            <div className="mb-7">
              <h2 className="text-xl font-semibold">Song Overview</h2>
              <p className="mt-1 text-sm text-[#829787]">
                Basic information about this project.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className={labelClass}>Song Title</label>
                <input
                  className={inputClass}
                  value={form.title}
                  onChange={(e) => updateField("title", e.target.value)}
                  placeholder="Enter song title"
                />
              </div>

              <div>
                <label className={labelClass}>Main Genre</label>
                <input
                  className={inputClass}
                  value={form.genre}
                  onChange={(e) => updateField("genre", e.target.value)}
                  placeholder="e.g. Synth-pop"
                />
              </div>

              <div>
                <label className={labelClass}>Subgenre</label>
                <input
                  className={inputClass}
                  value={form.subgenre}
                  onChange={(e) => updateField("subgenre", e.target.value)}
                  placeholder="e.g. Funk-pop"
                />
              </div>

              <div>
                <label className={labelClass}>BPM</label>
                <input
                  className={inputClass}
                  type="number"
                  min="20"
                  max="300"
                  value={form.bpm}
                  onChange={(e) => updateField("bpm", e.target.value)}
                  placeholder="e.g. 116"
                />
              </div>

              <div>
                <label className={labelClass}>Song Status</label>
                <select
                  className={inputClass}
                  value={form.status}
                  onChange={(e) => updateField("status", e.target.value)}
                >
                  <option value="concept">Concept</option>
                  <option value="in_progress">In Progress</option>
                  <option value="final">Final</option>
                  <option value="released">Released</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>Mood</label>
                <input
                  className={inputClass}
                  value={form.mood}
                  onChange={(e) => updateField("mood", e.target.value)}
                  placeholder="e.g. Dreamy, playful"
                />
              </div>

              <div>
                <label className={labelClass}>Energy</label>
                <input
                  className={inputClass}
                  value={form.energy}
                  onChange={(e) => updateField("energy", e.target.value)}
                  placeholder="e.g. Medium, energetic"
                />
              </div>

              <div className="md:col-span-2">
                <label className={labelClass}>Language</label>
                <input
                  className={inputClass}
                  value={form.language}
                  onChange={(e) => updateField("language", e.target.value)}
                  placeholder="e.g. English-led bilingual"
                />
              </div>
            </div>
          </section>
        )}

        {/* Lyrics */}
        {activeSection === "lyrics" && (
          <section className="rounded-2xl border border-[#e1eae2] bg-white p-6 shadow-sm md:p-8">
            <div className="mb-7">
              <h2 className="text-xl font-semibold">Lyrics</h2>
              <p className="mt-1 text-sm text-[#829787]">
                Write and preserve the current version of your lyrics.
              </p>
            </div>

            <label className={labelClass}>Full Lyrics</label>
            <textarea
              className={`${inputClass} min-h-[560px] resize-y font-mono leading-7`}
              value={form.lyrics}
              onChange={(e) => updateField("lyrics", e.target.value)}
              placeholder={"[Verse 1]\nWrite your lyrics here...\n\n[Pre-Chorus]\n\n[Chorus]"}
            />
            <p className="mt-3 text-xs text-[#91a497]">
              Your lyrics will be saved to this song in Supabase.
            </p>
          </section>
        )}

        {/* Release Information */}
        {activeSection === "release" && (
          <section className="rounded-2xl border border-[#e1eae2] bg-white p-6 shadow-sm md:p-8">
            <div className="mb-7">
              <h2 className="text-xl font-semibold">Release Information</h2>
              <p className="mt-1 text-sm text-[#829787]">
                Keep track of the song&apos;s release details.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <label className={labelClass}>Release Date</label>
                <input
                  className={inputClass}
                  type="date"
                  value={form.release_date}
                  onChange={(e) => updateField("release_date", e.target.value)}
                />
              </div>

              <div>
                <label className={labelClass}>Release Type</label>
                <select
                  className={inputClass}
                  value={form.release_type}
                  onChange={(e) => updateField("release_type", e.target.value)}
                >
                  <option value="">Select release type</option>
                  <option value="Single">Single</option>
                  <option value="EP">EP</option>
                  <option value="Album">Album</option>
                  <option value="Demo">Demo</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <label className={labelClass}>Song Artwork</label>
                    <p className="text-xs text-[#91a497]">
                      Choose an image from your Artwork Library. The same artwork can be reused for other songs.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => router.push("/manager/artwork")}
                    className="text-xs font-semibold text-[#527d70] hover:text-[#315d48]"
                  >
                    Open Artwork Library →
                  </button>
                </div>

                {artworkLoading ? (
                  <p className="rounded-xl bg-[#f7faf6] px-4 py-5 text-sm text-[#829787]">
                    Loading artwork...
                  </p>
                ) : libraryArtworks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#cbdccf] bg-[#f7faf6] px-5 py-6">
                    <p className="text-sm font-medium text-[#496454]">
                      Your Artwork Library is empty
                    </p>
                    <p className="mt-1 text-xs text-[#829787]">
                      Add artwork to the library first, then return here to assign it to this song.
                    </p>
                    <button
                      type="button"
                      onClick={() => router.push("/artwork")}
                      className="mt-3 rounded-lg bg-[#315d48] px-4 py-2 text-xs font-medium text-white"
                    >
                      Go to Artwork Library
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                      {libraryArtworks.map((artwork) => {
                        const isSelected = selectedArtworkId === artwork.id;
                        return (
                          <button
                            key={artwork.id}
                            type="button"
                            onClick={() => setSelectedArtworkId(isSelected ? "" : artwork.id)}
                            className={`overflow-hidden rounded-xl border bg-white text-left transition ${
                              isSelected
                                ? "border-[#608b70] ring-2 ring-[#dce9dd]"
                                : "border-[#e1eae2] hover:border-[#b9cdbd]"
                            }`}
                          >
                            <div className="aspect-square bg-[#eaf1eb]">
                              {artwork.imageUrl ? (
                                <img
                                  src={artwork.imageUrl}
                                  alt={artwork.title}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full items-center justify-center text-xs text-[#829787]">
                                  Preview unavailable
                                </div>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-2 p-3">
                              <span className="line-clamp-2 text-xs font-medium text-[#496454]">
                                {artwork.title}
                              </span>
                              {isSelected && (
                                <span className="shrink-0 text-xs font-bold text-[#315d48]">
                                  ✓
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-[#829787]">
                        {selectedArtwork
                          ? `Selected: ${selectedArtwork.title}`
                          : "No artwork selected for this song."}
                      </p>
                      {selectedArtworkId && (
                        <button
                          type="button"
                          onClick={() => setSelectedArtworkId("")}
                          className="text-xs font-medium text-[#8a6b61] hover:underline"
                        >
                          Remove selection
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Audio Library */}
        <section className="mt-8 rounded-2xl border border-[#dce7df] bg-white p-6 shadow-sm md:p-8">
          <div className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#829787]">
                RECORDINGS
              </p>
              <h2 className="text-xl font-semibold">Audio Library</h2>
              <p className="mt-1 text-sm text-[#829787]">
                Upload demos and alternate generations, then listen to them here.
              </p>
            </div>
            <span className="w-fit rounded-full bg-[#eaf2eb] px-3 py-1.5 text-xs font-medium text-[#315d48]">
              {audioTracks.length} {audioTracks.length === 1 ? "recording" : "recordings"}
            </span>
          </div>

          <div className="mb-8 rounded-2xl border border-dashed border-[#b9cdbd] bg-[#f7faf6] p-5 md:p-6">
            <h3 className="text-base font-semibold">Upload a recording</h3>
            <p className="mt-1 text-xs leading-5 text-[#829787]">
              Choose an audio file from your computer. MP3, WAV, M4A and other
              browser-supported audio formats are accepted.
            </p>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>Recording name (optional)</label>
                <input
                  className={inputClass}
                  value={generationName}
                  onChange={(e) => setGenerationName(e.target.value)}
                  placeholder="e.g. Suno Generation 01"
                />
              </div>

              <div>
                <label className={labelClass}>Generated with</label>
                <select
                  className={inputClass}
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as typeof platform)}
                >
                  <option value="suno">Suno</option>
                  <option value="insmelo">InsMelo</option>
                  <option value="other">Other / Personal recording</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className={labelClass}>Notes (optional)</label>
                <textarea
                  className={inputClass}
                  rows={2}
                  value={audioNotes}
                  onChange={(e) => setAudioNotes(e.target.value)}
                  placeholder="e.g. Stronger chorus, alternate vocal take..."
                />
              </div>
            </div>

            <label className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-[#dce7df] bg-white px-5 py-7 text-center transition hover:border-[#608b70] hover:bg-[#fbfdfb]">
              <span className="mb-2 text-2xl text-[#527d70]">↑</span>
              <span className="text-sm font-semibold text-[#315d48]">
                {uploading ? "Uploading recording..." : "Choose audio file"}
              </span>
              <span className="mt-1 text-xs text-[#91a497]">
                Maximum file size: 50 MB
              </span>
              <input
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
                className="sr-only"
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  void uploadAudio(file);
                  e.currentTarget.value = "";
                }}
              />
            </label>
          </div>

          {audioMessage && (
            <div className="mb-5 rounded-xl border border-[#dce7df] bg-[#eaf2eb] px-4 py-3 text-sm text-[#315d48]">
              {audioMessage}
            </div>
          )}

          {audioLoading ? (
            <p className="py-6 text-sm text-[#829787]">Loading recordings...</p>
          ) : audioTracks.length === 0 ? (
            <div className="rounded-xl bg-[#f7faf6] px-5 py-8 text-center">
              <div className="text-3xl text-[#91a497]">♫</div>
              <p className="mt-3 text-sm font-medium text-[#496454]">
                No recordings uploaded yet
              </p>
              <p className="mt-1 text-xs text-[#91a497]">
                Your uploaded demos and generations will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {audioTracks.map((track, index) => (
                <article
                  key={track.id}
                  className="rounded-xl border border-[#e1eae2] p-4 md:p-5"
                >
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="break-words text-sm font-semibold text-[#315d48]">
                          {track.generation_name || `Recording ${index + 1}`}
                        </h3>
                        {track.is_selected_final && (
                          <span className="rounded-full bg-[#e7efe5] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#416b55]">
                            Final version
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#829787]">
                        {track.platform === "other"
                          ? "Other / Personal recording"
                          : track.platform === "insmelo"
                            ? "InsMelo"
                            : "Suno"}
                        {track.file_format ? ` · ${track.file_format.toUpperCase()}` : ""}
                        {track.file_size_bytes ? ` · ${formatFileSize(track.file_size_bytes)}` : ""}
                        {track.duration_seconds !== null
                          ? ` · ${formatDuration(track.duration_seconds)}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!track.is_selected_final && (
                        <button
                          type="button"
                          onClick={() => void markAsFinal(track.id)}
                          className="rounded-lg border border-[#cbdccf] px-3 py-2 text-xs font-medium text-[#496454] transition hover:bg-[#f0f6f0]"
                        >
                          Set as final
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void deleteAudioTrack(track)}
                        disabled={deletingTrackId === track.id}
                        className="rounded-lg border border-[#e7c9c1] px-3 py-2 text-xs font-semibold text-[#a34f42] transition hover:bg-[#fff1ed] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {deletingTrackId === track.id ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </div>

                  {track.notes && (
                    <p className="mb-3 whitespace-pre-wrap text-xs leading-5 text-[#829787]">
                      {track.notes}
                    </p>
                  )}

                  {track.playbackUrl ? (
                    <audio
                      controls
                      preload="none"
                      src={track.playbackUrl}
                      className="w-full"
                    >
                      Your browser does not support audio playback.
                    </audio>
                  ) : (
                    <p className="rounded-lg bg-[#f7faf6] px-3 py-3 text-xs text-[#829787]">
                      Playback link unavailable. Refresh the page and try again.
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Delete feedback */}
        {deleteMessage && (
          <div className="mt-5 rounded-xl border border-[#e6c9c2] bg-[#fff5f2] px-5 py-4 text-sm text-[#8f4b40]">
            {deleteMessage}
          </div>
        )}

        {/* Save feedback */}
        {message && (
          <div className="mt-5 rounded-xl border border-[#dce7df] bg-[#eaf2eb] px-5 py-4 text-sm text-[#315d48]">
            {message}
          </div>
        )}

        {/* Bottom save */}
        <div className="mt-7 flex justify-end">
          <button
            onClick={saveSong}
            disabled={saving}
            className="rounded-xl bg-[#315d48] px-7 py-3 text-sm font-medium text-white transition hover:bg-[#244b39] disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </main>
  );
}
