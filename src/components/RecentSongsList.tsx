"use client";

import Link from "next/link";
import { useStudioPlayer } from "@/components/MusicPlayerProvider";

type RecentSong = {
  id: string;
  title: string;
  artist: string;
  genre: string;
  bpm: string;
  status: string;
  cover: string;
  symbol: string;
  artworkUrl: string | null;
};

export default function RecentSongsList({ songs }: { songs: RecentSong[] }) {
  const { tracks, loading, playTrack, currentTrack, isPlaying } = useStudioPlayer();

  return (
    <div className="overflow-hidden rounded-2xl border border-[#DDE2D6] bg-white">
      {songs.length === 0 ? (
        <div className="p-5 text-sm text-[#78847A]">
          No songs have been added to your library yet.
        </div>
      ) : (
        songs.map((song, index) => {
          const recording = tracks.find((track) => track.song_id === song.id);
          const isCurrent = currentTrack?.song_id === song.id;

          return (
            <div
              key={song.id}
              className={`flex flex-wrap items-center gap-4 p-4 transition hover:bg-[#F8F8F2] sm:flex-nowrap ${
                index !== songs.length - 1 ? "border-b border-[#E7E9DC]" : ""
              }`}
            >
              <button
                type="button"
                onClick={() => recording && playTrack(recording.id)}
                disabled={!recording || loading}
                title={
                  loading
                    ? "Loading final recordings..."
                    : recording
                      ? `Play ${song.title}`
                      : "No selected final recording is available"
                }
                aria-label={`Play ${song.title}`}
                className={`flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl ${
                  song.artworkUrl ? "bg-[#E7E9DC]" : song.cover
                } text-2xl text-[#527D70] ${
                  recording && !loading
                    ? "cursor-pointer transition hover:scale-[1.04] hover:ring-2 hover:ring-[#78A99B]"
                    : "cursor-not-allowed opacity-70"
                }`}
              >
                {song.artworkUrl ? (
                  <img
                    src={song.artworkUrl}
                    alt={`${song.title} artwork`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  song.symbol
                )}
              </button>

              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => recording && playTrack(recording.id)}
                  disabled={!recording || loading}
                  className={`block max-w-full truncate text-left text-sm font-semibold ${
                    recording && !loading
                      ? "cursor-pointer hover:text-[#527D70]"
                      : "cursor-not-allowed"
                  }`}
                  title={
                    loading
                      ? "Loading final recordings..."
                      : recording
                        ? `Play ${song.title}`
                        : "No selected final recording is available"
                  }
                >
                  {isCurrent && isPlaying ? "♫ " : ""}
                  {song.title}
                </button>
                <p className="mt-1 truncate text-xs text-[#78847A]">
                  {song.artist}
                </p>
                {!loading && !recording && (
                  <p className="mt-1 text-[11px] text-[#A07852]">
                    No selected final recording
                  </p>
                )}
              </div>

              <div className="hidden min-w-28 text-xs text-[#78847A] sm:block">
                {song.genre}
                <p className="mt-1">{song.bpm}</p>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`rounded-full px-3 py-1.5 text-[10px] font-medium ${
                    song.status === "Final" || song.status === "Released"
                      ? "bg-[#E7E9DC] text-[#416B55]"
                      : "bg-[#F0F0E7] text-[#89936B]"
                  }`}
                >
                  {song.status}
                </span>
                <Link
                  href={`/songs/${song.id}`}
                  className="whitespace-nowrap text-xs font-medium text-[#527D70] hover:underline"
                >
                  Details
                </Link>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
