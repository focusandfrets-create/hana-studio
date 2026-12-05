"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStudioPlayer } from "@/components/MusicPlayerProvider";

const platformLabels = {
  suno: "Suno",
  insmelo: "InsMelo",
  other: "Other",
};

function timeLabel(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

export default function MusicPlayerPage() {
  const {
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
  } = useStudioPlayer();

  const [search, setSearch] = useState("");

  const filteredTracks = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return tracks;

    return tracks.filter((track) =>
      [
        track.title,
        track.artistNames.join(" "),
        platformLabels[track.platform],
        track.generation_name ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [tracks, search]);

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <main className="min-h-screen bg-[#F5F4EC] px-5 py-8 pb-36 text-[#293B32] sm:px-8 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8">
          <Link
            href="/manager"
            className="text-xs font-medium text-[#789080] hover:text-[#294B3C]"
          >
            ← Back to Dashboard
          </Link>

          <div className="mt-6 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-xs tracking-[0.2em] text-[#89936B]">
                HANA STUDIO / LISTENING ROOM
              </p>
              <h1 className="mt-2 font-serif text-4xl text-[#294B3C]">
                Music Player
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#78847A]">
                A listening room for the selected final recordings of HANA,
                MIYEON and JIWON.
              </p>
            </div>

            <div className="rounded-2xl border border-[#DDE2D6] bg-white px-5 py-3">
              <p className="text-xs text-[#89936B]">FINAL TRACKS</p>
              <p className="mt-1 text-2xl font-semibold">
                {String(tracks.length).padStart(2, "0")}
              </p>
            </div>
          </div>
        </header>

        {loading ? (
          <div className="rounded-2xl border border-[#DDE2D6] bg-white p-12 text-center text-sm text-[#78847A]">
            Preparing your listening room...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-white p-8 text-sm text-red-700">
            Could not load the Music Player: {error}
          </div>
        ) : tracks.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#C8D9C4] bg-white px-6 py-16 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E7E9DC] text-3xl text-[#527D70]">
              ♫
            </div>
            <h2 className="mt-6 font-serif text-2xl text-[#294B3C]">
              Your listening room is waiting.
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-[#78847A]">
              Mark a recording as the selected final version in a song&apos;s
              Audio Library and it will appear here automatically.
            </p>
            <Link
              href="/manager/songs"
              className="mt-6 inline-flex rounded-full bg-[#294B3C] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#527D70]"
            >
              Browse Song Library
            </Link>
          </div>
        ) : (
          <>
            {/* NOW PLAYING */}
            <section className="mb-8 overflow-hidden rounded-[28px] border border-[#DDE2D6] bg-white shadow-sm">
              <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(360px,0.9fr)]">
                <div className="flex items-center justify-center bg-[#E7E9DC] p-6 sm:p-10">
                  <div className="w-full max-w-[440px]">
                    <div className="aspect-square overflow-hidden rounded-2xl bg-[#DDE5DE] shadow-xl shadow-[#294B3C]/10">
                      {currentTrack?.artworkUrl ? (
                        <img
                          src={currentTrack.artworkUrl}
                          alt={`${currentTrack.title} artwork`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-8xl text-[#789080]">
                          ♫
                        </div>
                      )}
                    </div>
                    <p className="mt-4 text-center text-[10px] font-semibold tracking-[0.24em] text-[#89936B]">
                      {currentTrack ? "NOW PLAYING" : "HANA STUDIO"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-12">
                  <p className="text-xs font-semibold tracking-[0.2em] text-[#89936B]">
                    LISTENING ROOM
                  </p>

                  {currentTrack ? (
                    <>
                      <h2 className="mt-4 break-words font-serif text-3xl leading-tight text-[#294B3C] sm:text-4xl">
                        {currentTrack.title}
                      </h2>
                      <p className="mt-3 text-sm text-[#78847A]">
                        {currentTrack.artistNames.length
                          ? currentTrack.artistNames.join(", ")
                          : "No artist assigned"}
                      </p>

                      <div className="mt-5 flex flex-wrap gap-2">
                        <span className="rounded-full bg-[#E7E9DC] px-3 py-1.5 text-xs text-[#527D70]">
                          {platformLabels[currentTrack.platform]}
                        </span>
                        {currentTrack.generation_name && (
                          <span className="rounded-full bg-[#F5F4EC] px-3 py-1.5 text-xs text-[#78847A]">
                            {currentTrack.generation_name}
                          </span>
                        )}
                        <span className="rounded-full bg-[#DDE9DE] px-3 py-1.5 text-xs font-medium text-[#416B55]">
                          FINAL RECORDING
                        </span>
                      </div>

                      <div className="mt-9">
                        <div className="flex items-center gap-3">
                          <span className="w-10 text-right text-xs tabular-nums text-[#78847A]">
                            {timeLabel(currentTime)}
                          </span>
                          <input
                            aria-label="Seek playback"
                            type="range"
                            min="0"
                            max={duration || 0}
                            step="0.1"
                            value={Math.min(currentTime, duration || currentTime)}
                            onChange={(event) => seek(Number(event.target.value))}
                            className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[#527D70]"
                            style={{
                              background: `linear-gradient(to right, #527D70 ${progress}%, #E7E9DC ${progress}%)`,
                            }}
                          />
                          <span className="w-10 text-xs tabular-nums text-[#78847A]">
                            {timeLabel(duration)}
                          </span>
                        </div>

                        <div className="mt-6 flex items-center justify-center gap-5">
                          <button
                            type="button"
                            onClick={playPrevious}
                            aria-label="Previous track"
                            className="rounded-full p-3 text-2xl text-[#527D70] transition hover:bg-[#F5F4EC]"
                          >
                            ⏮
                          </button>
                          <button
                            type="button"
                            onClick={togglePlayback}
                            aria-label={isPlaying ? "Pause" : "Play"}
                            className="flex h-16 w-16 items-center justify-center rounded-full bg-[#294B3C] text-2xl text-white shadow-lg shadow-[#294B3C]/20 transition hover:scale-105 hover:bg-[#527D70]"
                          >
                            {isPlaying ? "Ⅱ" : "▶"}
                          </button>
                          <button
                            type="button"
                            onClick={playNext}
                            aria-label="Next track"
                            className="rounded-full p-3 text-2xl text-[#527D70] transition hover:bg-[#F5F4EC]"
                          >
                            ⏭
                          </button>
                        </div>

                        <div className="mt-6 flex items-center justify-center gap-3">
                          <button
                            type="button"
                            onClick={toggleShuffle}
                            aria-pressed={shuffle}
                            className={`rounded-full border px-4 py-2 text-xs font-medium transition ${shuffle ? "border-[#527D70] bg-[#DDE9DE] text-[#294B3C]" : "border-[#DDE2D6] text-[#78847A] hover:bg-[#F5F4EC]"}`}
                          >
                            ↝ Shuffle {shuffle ? "On" : "Off"}
                          </button>
                          <button
                            type="button"
                            onClick={cycleRepeatMode}
                            aria-label={`Repeat mode: ${repeatMode}`}
                            className={`rounded-full border px-4 py-2 text-xs font-medium transition ${repeatMode !== "off" ? "border-[#527D70] bg-[#DDE9DE] text-[#294B3C]" : "border-[#DDE2D6] text-[#78847A] hover:bg-[#F5F4EC]"}`}
                          >
                            {repeatMode === "one" ? "↻ Repeat One" : repeatMode === "all" ? "↻ Repeat All" : "↻ Repeat Off"}
                          </button>
                        </div>

                        <div className="mt-7 flex items-center justify-center gap-3">
                          <span className="text-xs text-[#78847A]">Volume</span>
                          <input
                            aria-label="Player volume"
                            type="range"
                            min="0"
                            max="1"
                            step="0.01"
                            value={volume}
                            onChange={(event) =>
                              setPlayerVolume(Number(event.target.value))
                            }
                            className="w-32 accent-[#527D70]"
                          />
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <h2 className="mt-4 font-serif text-3xl text-[#294B3C] sm:text-4xl">
                        Choose a track
                      </h2>
                      <p className="mt-3 text-sm leading-6 text-[#78847A]">
                        Select one of your final recordings from the track list
                        to start listening.
                      </p>
                    </>
                  )}
                </div>
              </div>
            </section>

            {/* TRACK LIST */}
            <section>
              <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs tracking-[0.18em] text-[#89936B]">
                    YOUR COLLECTION
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-[#294B3C]">
                    Final Tracks
                  </h2>
                  <p className="mt-1 text-xs text-[#78847A]">
                    {tracks.length} {tracks.length === 1 ? "recording" : "recordings"}
                  </p>
                </div>

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search songs, artists or platforms..."
                  className="w-full rounded-xl border border-[#DDE2D6] bg-white px-4 py-3 text-sm outline-none focus:border-[#78A99B] sm:max-w-sm"
                />
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#DDE2D6] bg-white">
                {filteredTracks.length === 0 ? (
                  <p className="p-8 text-center text-sm text-[#78847A]">
                    No final tracks match your search.
                  </p>
                ) : (
                  filteredTracks.map((track, index) => {
                    const isCurrent = currentTrack?.id === track.id;
                    const isActive = isCurrent && isPlaying;

                    return (
                      <div
                        key={track.id}
                        className={`flex items-center gap-3 p-3 transition sm:gap-4 sm:p-4 ${
                          isCurrent
                            ? "bg-[#F0F3EA]"
                            : "hover:bg-[#FAFAF6]"
                        } ${
                          index !== filteredTracks.length - 1
                            ? "border-b border-[#EEF0E9]"
                            : ""
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => playTrack(track.id)}
                          aria-label={isActive ? `Pause ${track.title}` : `Play ${track.title}`}
                          className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#E7E9DC]"
                        >
                          {track.artworkUrl ? (
                            <img
                              src={track.artworkUrl}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="flex h-full items-center justify-center text-xl text-[#527D70]">
                              ♫
                            </span>
                          )}
                          <span className="absolute inset-0 flex items-center justify-center bg-[#294B3C]/55 text-lg text-white opacity-0 transition hover:opacity-100">
                            {isActive ? "Ⅱ" : "▶"}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => playTrack(track.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <span
                            className={`block truncate text-sm font-semibold ${
                              isCurrent ? "text-[#416B55]" : "text-[#294B3C]"
                            }`}
                          >
                            {track.title}
                          </span>
                          <span className="mt-1 block truncate text-xs text-[#78847A]">
                            {track.artistNames.length
                              ? track.artistNames.join(", ")
                              : "No artist assigned"}
                            {" · "}
                            {platformLabels[track.platform]}
                          </span>
                        </button>

                        <span className="hidden rounded-full bg-[#DDE9DE] px-3 py-1 text-[10px] font-medium text-[#416B55] sm:inline-flex">
                          FINAL
                        </span>

                        <Link
                          href={`/manager/songs/${track.song_id}`}
                          className="hidden text-xs text-[#527D70] hover:underline md:inline"
                        >
                          Details
                        </Link>

                        <span className="w-12 text-right text-xs tabular-nums text-[#89936B]">
                          {isCurrent && duration > 0
                            ? timeLabel(duration)
                            : "♫"}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
