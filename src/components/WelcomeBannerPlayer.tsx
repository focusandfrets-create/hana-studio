"use client";

import Link from "next/link";
import { useStudioPlayer } from "@/components/MusicPlayerProvider";

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

export default function WelcomeBannerPlayer() {
  const {
    tracks,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    shuffle,
    repeatMode,
    loading,
    error,
    playTrack,
    togglePlayback,
    playNext,
    playPrevious,
    seek,
    toggleShuffle,
    cycleRepeatMode,
  } = useStudioPlayer();

  const previewTrack = currentTrack ?? tracks[0] ?? null;
  const isPreviewOnly = !currentTrack && Boolean(previewTrack);
  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="relative overflow-hidden rounded-[22px] border border-white/70 bg-[#F7F7EF]/85 p-4 shadow-[0_12px_32px_rgba(41,75,60,0.08)] backdrop-blur-sm sm:p-5">
      <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-[#C8D9C4]/45" />
      <div className="pointer-events-none absolute -bottom-24 right-28 h-40 w-40 rounded-full bg-[#A9C9B9]/25" />

      <div className="relative">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-[10px] font-semibold tracking-[0.2em] text-[#527D70]">
            {currentTrack ? "NOW PLAYING" : "MUSIC SPOTLIGHT"}
          </p>
          <span className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-[#78847A]">
            <span className={`h-1.5 w-1.5 rounded-full ${isPlaying ? "animate-pulse bg-[#5D9879]" : "bg-[#A9B5A4]"}`} />
            {isPlaying ? "Playing" : currentTrack ? "Paused" : "Studio player"}
          </span>
        </div>

        {loading ? (
          <div className="flex min-h-[150px] items-center justify-center rounded-2xl bg-[#E7E9DC]/70">
            <p className="text-sm text-[#78847A]">Loading your final recordings…</p>
          </div>
        ) : !previewTrack ? (
          <div className="flex min-h-[150px] items-center gap-4 rounded-2xl bg-[#E7E9DC]/70 p-4">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-[#D5DFD1] text-4xl text-[#527D70]">
              ♫
            </div>
            <div className="min-w-0">
              <p className="font-serif text-xl text-[#294B3C]">Your next favorite track</p>
              <p className="mt-1 text-xs leading-5 text-[#78847A]">
                Select a final recording in Song Details and it will appear here.
              </p>
              <Link href="/music-player" className="mt-3 inline-flex text-xs font-semibold text-[#527D70] hover:underline">
                Open Music Player →
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="flex min-w-0 items-center gap-4">
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-[#D5DFD1] shadow-sm sm:h-28 sm:w-28">
                {previewTrack.artworkUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewTrack.artworkUrl}
                    alt={`${previewTrack.title} cover artwork`}
                    className={`h-full w-full object-cover ${isPlaying ? "scale-[1.02]" : ""} transition-transform duration-700`}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-4xl text-[#527D70]">
                    ♫
                  </div>
                )}
                {isPlaying && (
                  <div className="absolute inset-x-0 bottom-0 flex h-6 items-end justify-center gap-1 bg-gradient-to-t from-black/35 to-transparent pb-1">
                    <span className="h-2 w-1 animate-pulse rounded-full bg-white" />
                    <span className="h-4 w-1 animate-pulse rounded-full bg-white [animation-delay:150ms]" />
                    <span className="h-3 w-1 animate-pulse rounded-full bg-white [animation-delay:300ms]" />
                    <span className="h-2 w-1 animate-pulse rounded-full bg-white [animation-delay:450ms]" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate font-serif text-xl text-[#294B3C] sm:text-2xl">
                  {previewTrack.title}
                </p>
                <p className="mt-1 truncate text-xs text-[#64766A]">
                  {previewTrack.artistNames.length
                    ? previewTrack.artistNames.join(", ")
                    : "No artist assigned"}
                </p>
                {previewTrack.generation_name && (
                  <p className="mt-1 truncate text-[10px] text-[#89936B]">
                    {previewTrack.generation_name}
                  </p>
                )}
                {isPreviewOnly && (
                  <p className="mt-2 text-[10px] text-[#89936B]">
                    Latest final recording · press play to start
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5">
              <div className="flex items-center gap-2">
                <span className="w-8 text-right text-[10px] tabular-nums text-[#78847A]">
                  {formatTime(currentTime)}
                </span>
                <input
                  aria-label="Banner player playback position"
                  type="range"
                  min="0"
                  max={duration || 0}
                  step="0.1"
                  value={Math.min(currentTime, duration || currentTime)}
                  disabled={!currentTrack || duration <= 0}
                  onChange={(event) => seek(Number(event.target.value))}
                  className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[#527D70] disabled:cursor-default disabled:opacity-60"
                  style={{ background: `linear-gradient(to right, #527D70 ${progress}%, #DDE2D6 ${progress}%)` }}
                />
                <span className="w-8 text-[10px] tabular-nums text-[#78847A]">
                  {formatTime(duration)}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  aria-label="Toggle shuffle"
                  aria-pressed={shuffle}
                  title="Shuffle"
                  className={`rounded-full p-2 text-sm transition hover:bg-[#E7E9DC] ${shuffle ? "text-[#294B3C]" : "text-[#89936B]"}`}
                >
                  ⤨
                </button>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={playPrevious}
                    disabled={!currentTrack || tracks.length === 0}
                    aria-label="Previous track"
                    className="rounded-full p-2 text-lg text-[#527D70] transition hover:bg-[#E7E9DC] disabled:opacity-35"
                  >
                    ⏮
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (isPreviewOnly && previewTrack) playTrack(previewTrack.id);
                      else togglePlayback();
                    }}
                    aria-label={isPlaying ? "Pause" : "Play"}
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-[#294B3C] text-lg text-white shadow-md transition hover:scale-105 hover:bg-[#527D70]"
                  >
                    {isPlaying ? "Ⅱ" : "▶"}
                  </button>
                  <button
                    type="button"
                    onClick={playNext}
                    disabled={!currentTrack || tracks.length === 0}
                    aria-label="Next track"
                    className="rounded-full p-2 text-lg text-[#527D70] transition hover:bg-[#E7E9DC] disabled:opacity-35"
                  >
                    ⏭
                  </button>
                </div>

                <button
                  type="button"
                  onClick={cycleRepeatMode}
                  aria-label={`Repeat mode: ${repeatMode}`}
                  aria-pressed={repeatMode !== "off"}
                  title={`Repeat: ${repeatMode}`}
                  className={`rounded-full px-2 py-2 text-[10px] font-semibold uppercase transition hover:bg-[#E7E9DC] ${repeatMode !== "off" ? "text-[#294B3C]" : "text-[#89936B]"}`}
                >
                  {repeatMode === "one" ? "↻1" : "↻"}
                </button>
              </div>
            </div>
          </>
        )}

        {error && (
          <p className="mt-3 rounded-lg bg-[#F5EBDD] px-3 py-2 text-[10px] leading-4 text-[#947746]">
            {error}
          </p>
        )}

        <div className="mt-3 flex justify-end">
          <Link href="/music-player" className="text-[11px] font-semibold text-[#527D70] transition hover:text-[#294B3C] hover:underline">
            Open full player →
          </Link>
        </div>
      </div>
    </div>
  );
}
