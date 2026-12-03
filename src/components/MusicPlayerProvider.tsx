"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase-browser";

type PlayerTrack = {
  id: string;
  song_id: string;
  title: string;
  artistNames: string[];
  platform: "suno" | "insmelo" | "other";
  generation_name: string | null;
  audio_path: string;
  playbackUrl: string;
  artworkUrl?: string;
};

type PlayerContextValue = {
  tracks: PlayerTrack[];
  currentTrack: PlayerTrack | null;
  currentIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeatMode: "off" | "all" | "one";
  loading: boolean;
  error: string;
  playTrack: (trackId: string) => void;
  togglePlayback: () => void;
  playNext: () => void;
  playPrevious: () => void;
  seek: (time: number) => void;
  setPlayerVolume: (volume: number) => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

const platformLabels: Record<PlayerTrack["platform"], string> = {
  suno: "Suno",
  insmelo: "InsMelo",
  other: "Other",
};

export function useStudioPlayer() {
  const context = useContext(PlayerContext);
  if (!context) {
    throw new Error("useStudioPlayer must be used inside MusicPlayerProvider.");
  }
  return context;
}

export function MusicPlayerProvider({ children }: { children: ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [tracks, setTracks] = useState<PlayerTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<"off" | "all" | "one">("off");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const currentTrack = currentIndex >= 0 ? tracks[currentIndex] ?? null : null;

  useEffect(() => {
    async function loadFinalTracks() {
      setLoading(true);
      setError("");

      const { data: recordings, error: recordingsError } = await supabase
        .from("song_audio")
        .select("id, song_id, platform, generation_name, audio_path")
        .eq("is_selected_final", true)
        .order("created_at", { ascending: false });

      if (recordingsError) {
        setError(recordingsError.message);
        setLoading(false);
        return;
      }

      const rows = recordings ?? [];
      if (rows.length === 0) {
        setTracks([]);
        setLoading(false);
        return;
      }

      const songIds = [...new Set(rows.map((row) => row.song_id))];
      const [{ data: songs, error: songsError }, { data: links, error: linksError }] =
        await Promise.all([
          supabase
            .from("songs")
            .select("id, title, artwork_id")
            .in("id", songIds),
          supabase
            .from("song_artists")
            .select("song_id, artist_id")
            .in("song_id", songIds),
        ]);

      if (songsError || linksError) {
        setError(songsError?.message || linksError?.message || "Could not load songs.");
        setLoading(false);
        return;
      }

      const artistIds = [...new Set((links ?? []).map((link) => link.artist_id))];
      const artworkIds = [
        ...new Set(
          (songs ?? [])
            .map((song) => song.artwork_id)
            .filter((id): id is string => Boolean(id))
        ),
      ];

      const [{ data: artists }, { data: artworks }] = await Promise.all([
        artistIds.length
          ? supabase.from("artists").select("id, name").in("id", artistIds)
          : Promise.resolve({ data: [], error: null }),
        artworkIds.length
          ? supabase.from("artworks").select("id, image_path").in("id", artworkIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

      const artistNameById = new Map((artists ?? []).map((artist) => [artist.id, artist.name]));
      const songById = new Map((songs ?? []).map((song) => [song.id, song]));
      const artistsBySong = new Map<string, string[]>();

      (links ?? []).forEach((link) => {
        const name = artistNameById.get(link.artist_id);
        if (!name) return;
        const names = artistsBySong.get(link.song_id) ?? [];
        names.push(name);
        artistsBySong.set(link.song_id, names);
      });

      const artworkUrlById = new Map<string, string>();
      await Promise.all(
        (artworks ?? []).map(async (artwork) => {
          const { data } = await supabase.storage
            .from("artwork")
            .createSignedUrl(artwork.image_path, 60 * 60);
          if (data?.signedUrl) artworkUrlById.set(artwork.id, data.signedUrl);
        })
      );

      const loadedTracks = await Promise.all(
        rows.map(async (recording) => {
          const { data, error: urlError } = await supabase.storage
            .from("audio")
            .createSignedUrl(recording.audio_path, 60 * 60);

          if (urlError) console.error("Player audio URL error:", urlError);

          const song = songById.get(recording.song_id);
          return {
            id: recording.id,
            song_id: recording.song_id,
            title: song?.title ?? "Untitled song",
            artistNames: artistsBySong.get(recording.song_id) ?? [],
            platform: recording.platform as PlayerTrack["platform"],
            generation_name: recording.generation_name,
            audio_path: recording.audio_path,
            playbackUrl: data?.signedUrl ?? "",
            artworkUrl: song?.artwork_id
              ? artworkUrlById.get(song.artwork_id)
              : undefined,
          };
        })
      );

      setTracks(loadedTracks);
      setLoading(false);
    }

    void loadFinalTracks();
  }, [supabase]);

  const playTrack = useCallback(
    (trackId: string) => {
      const index = tracks.findIndex((track) => track.id === trackId);
      if (index < 0) return;

      const audio = audioRef.current;
      const isSameTrack = currentIndex === index;

      if (isSameTrack && audio) {
        if (audio.paused) {
          void audio.play().catch((playError) => {
            console.error("Audio playback failed:", playError);
            setError("This recording could not be played. Please try again.");
          });
        } else {
          audio.pause();
        }
        return;
      }

      setCurrentIndex(index);
      setCurrentTime(0);
      setDuration(0);
      setIsPlaying(true);
    },
    [tracks, currentIndex]
  );

  const togglePlayback = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    if (audio.paused) {
      void audio.play().catch((playError) => {
        console.error("Audio playback failed:", playError);
        setError("This recording could not be played. Please try again.");
      });
    } else {
      audio.pause();
    }
  }, [currentTrack]);

  const chooseNextIndex = useCallback((index: number) => {
    if (tracks.length <= 1) return index < 0 ? 0 : index;
    if (shuffle) {
      let nextIndex = index;
      while (nextIndex === index) {
        nextIndex = Math.floor(Math.random() * tracks.length);
      }
      return nextIndex;
    }
    return index < 0 ? 0 : (index + 1) % tracks.length;
  }, [tracks.length, shuffle]);

  const playNext = useCallback(() => {
    if (tracks.length === 0) return;
    setCurrentIndex((index) => chooseNextIndex(index));
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(true);
  }, [tracks.length, chooseNextIndex]);

  const handleTrackEnded = useCallback(() => {
    if (repeatMode === "one" || (tracks.length === 1 && (repeatMode === "all" || shuffle))) {
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        void audio.play().catch((playError) => {
          console.error("Audio playback failed:", playError);
          setIsPlaying(false);
          setError("This recording could not be replayed. Please try again.");
        });
      }
      return;
    }

    if (currentIndex >= tracks.length - 1 && !shuffle && repeatMode === "off") {
      setIsPlaying(false);
      setCurrentTime(duration || currentTime);
      return;
    }

    playNext();
  }, [repeatMode, currentIndex, tracks.length, shuffle, playNext, duration, currentTime]);

  const toggleShuffle = useCallback(() => {
    setShuffle((enabled) => !enabled);
  }, []);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((mode) => mode === "off" ? "all" : mode === "all" ? "one" : "off");
  }, []);

  const playPrevious = useCallback(() => {
    if (tracks.length === 0) return;
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    setCurrentIndex((index) =>
      index < 0 ? 0 : (index - 1 + tracks.length) % tracks.length
    );
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(true);
  }, [tracks.length]);

  const seek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(time)) return;
    audio.currentTime = time;
    setCurrentTime(time);
  }, []);

  const setPlayerVolume = useCallback((nextVolume: number) => {
    const safeVolume = Math.max(0, Math.min(1, nextVolume));
    setVolume(safeVolume);
    if (audioRef.current) audioRef.current.volume = safeVolume;
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
  }, [volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    if (!currentTrack.playbackUrl) {
      setIsPlaying(false);
      setError("The selected recording has no available playback URL.");
      return;
    }

    // Change the audio source only when the selected track changes.
    // Do not depend on isPlaying here: pausing must preserve currentTime.
    audio.src = currentTrack.playbackUrl;
    audio.load();

    if (isPlaying) {
      void audio.play().catch((playError) => {
        console.error("Audio playback failed:", playError);
        setIsPlaying(false);
        setError("Playback was blocked or this audio format is unsupported.");
      });
    }
    // isPlaying is intentionally read to start a newly selected track,
    // but excluded so a pause/resume never reloads the audio source.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, currentTrack]);

  const value: PlayerContextValue = {
    tracks,
    currentTrack,
    currentIndex,
    isPlaying,
    currentTime,
    duration,
    volume,
    shuffle,
    repeatMode,
    loading,
    error,
    playTrack,
    togglePlayback,
    playNext,
    playPrevious,
    seek,
    setPlayerVolume,
    toggleShuffle,
    cycleRepeatMode,
  };

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
        onDurationChange={(event) => setDuration(event.currentTarget.duration || 0)}
        onEnded={handleTrackEnded}
        className="hidden"
      />
      <PersistentMiniPlayer />
    </PlayerContext.Provider>
  );
}

function timeLabel(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function PersistentMiniPlayer() {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    togglePlayback,
    playNext,
    playPrevious,
    seek,
    setPlayerVolume,
    error,
  } = useStudioPlayer();

  if (!currentTrack) return null;

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="fixed inset-x-0 bottom-0 z-[100] border-t border-[#DDE2D6] bg-[#FFFEFA]/95 shadow-[0_-8px_30px_rgba(41,75,60,0.10)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-2 px-3 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#E7E9DC]">
            {currentTrack.artworkUrl ? (
              <img
                src={currentTrack.artworkUrl}
                alt={`${currentTrack.title} artwork`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xl text-[#527D70]">♫</div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#294B3C]">
              {currentTrack.title}
            </p>
            <p className="truncate text-xs text-[#78847A]">
              {currentTrack.artistNames.length
                ? currentTrack.artistNames.join(", ")
                : "No artist assigned"}
              {" · "}
              {platformLabels[currentTrack.platform]}
            </p>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={playPrevious}
              aria-label="Previous track"
              className="rounded-full p-2 text-[#527D70] hover:bg-[#E7E9DC]"
            >
              ⏮
            </button>
            <button
              type="button"
              onClick={togglePlayback}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#294B3C] text-white hover:bg-[#527D70]"
            >
              {isPlaying ? "Ⅱ" : "▶"}
            </button>
            <button
              type="button"
              onClick={playNext}
              aria-label="Next track"
              className="rounded-full p-2 text-[#527D70] hover:bg-[#E7E9DC]"
            >
              ⏭
            </button>
          </div>

          <div className="hidden w-28 items-center gap-2 lg:flex">
            <span className="text-xs text-[#78847A]">Vol</span>
            <input
              aria-label="Volume"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={volume}
              onChange={(event) => setPlayerVolume(Number(event.target.value))}
              className="w-full accent-[#527D70]"
            />
          </div>

          <Link
            href="/music-player"
            className="shrink-0 rounded-full border border-[#DDE2D6] px-3 py-2 text-xs font-medium text-[#527D70] hover:bg-[#F5F4EC]"
          >
            Player
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-10 text-right text-[10px] tabular-nums text-[#78847A]">
            {timeLabel(currentTime)}
          </span>
          <input
            aria-label="Playback position"
            type="range"
            min="0"
            max={duration || 0}
            step="0.1"
            value={Math.min(currentTime, duration || currentTime)}
            onChange={(event) => seek(Number(event.target.value))}
            className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[#527D70]"
          />
          <span className="w-10 text-[10px] tabular-nums text-[#78847A]">
            {timeLabel(duration)}
          </span>
        </div>

        {error && (
          <p className="text-center text-[10px] text-[#947746]">{error}</p>
        )}
      </div>
    </div>
  );
}
