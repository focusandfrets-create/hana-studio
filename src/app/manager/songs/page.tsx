"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase-browser";

type Song = {
  id: string;
  title: string;
  genre: string | null;
  bpm: number | null;
  status: string;
  mood: string | null;
  created_at: string;
  release_date: string | null;
  artwork_id: string | null;
  artworkUrl?: string;
};

type ArtworkRecord = {
  id: string;
  image_path: string;
};

export default function SongLibraryPage() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    async function loadSongs() {
      const supabase = createClient();

      const { data, error } = await supabase
        .from("songs")
        .select(
          "id, title, genre, bpm, status, mood, created_at, release_date, artwork_id"
        )
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Song Library error:", error);
        setError(error.message);
        setLoading(false);
        return;
      }

      const songRows = (data ?? []) as Song[];
      const artworkIds = [
        ...new Set(
          songRows
            .map((song) => song.artwork_id)
            .filter((id): id is string => Boolean(id))
        ),
      ];

      let artworkById = new Map<string, string>();

      if (artworkIds.length > 0) {
        const { data: artworkData, error: artworkError } = await supabase
          .from("artworks")
          .select("id, image_path")
          .in("id", artworkIds);

        if (artworkError) {
          console.error("Song artwork lookup error:", artworkError);
        } else {
          const artworkRows = (artworkData ?? []) as ArtworkRecord[];
          const signedArtwork = await Promise.all(
            artworkRows.map(async (artwork) => {
              const { data: signedData, error: signedError } =
                await supabase.storage
                  .from("artwork")
                  .createSignedUrl(artwork.image_path, 60 * 60);

              if (signedError) {
                console.error("Song artwork URL error:", signedError);
                return null;
              }

              return [artwork.id, signedData.signedUrl] as const;
            })
          );

          artworkById = new Map(
            signedArtwork.filter(
              (item): item is readonly [string, string] => item !== null
            )
          );
        }
      }

      setSongs(
        songRows.map((song) => ({
          ...song,
          artworkUrl: song.artwork_id
            ? artworkById.get(song.artwork_id)
            : undefined,
        }))
      );
      setLoading(false);
    }

    void loadSongs();
  }, []);

  const filteredSongs = songs.filter((song) => {
    const matchesSearch =
      song.title.toLowerCase().includes(search.toLowerCase()) ||
      (song.genre ?? "").toLowerCase().includes(search.toLowerCase());

    const matchesStatus =
      statusFilter === "all" || song.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  function formatDate(date: string) {
    return new Date(date).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function statusStyle(status: string) {
    switch (status) {
      case "released":
        return "bg-[#DDE9DE] text-[#416B55]";
      case "final":
        return "bg-[#E7E9DC] text-[#527D70]";
      case "in_progress":
        return "bg-[#F3EBD9] text-[#947746]";
      default:
        return "bg-[#F0F0E7] text-[#89936B]";
    }
  }

  function statusLabel(status: string) {
    return status.replaceAll("_", " ");
  }

  return (
    <main className="min-h-screen bg-[#F5F4EC] px-5 py-8 text-[#293B32] sm:px-8 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-9">
          <Link
            href="/manager"
            className="text-xs font-medium text-[#789080] hover:text-[#294B3C]"
          >
            ← Back to Dashboard
          </Link>

          <div className="mt-6 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-xs tracking-[0.2em] text-[#89936B]">
                YOUR MUSIC COLLECTION
              </p>
              <h1 className="mt-2 font-serif text-4xl text-[#294B3C]">
                Song Library
              </h1>
              <p className="mt-2 text-sm text-[#78847A]">
                Every idea, draft and finished song in one place.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/manager/create-song"
                className="inline-flex items-center justify-center rounded-xl border border-[#0F6B60] bg-[#0F6B60] px-5 py-3 text-sm font-semibold tracking-wide !text-[#FFF4E8] shadow-md transition hover:bg-[#0B574E] hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#5FA8A0] focus:ring-offset-2"
              >
                <span aria-hidden="true" className="mr-2 text-lg leading-none">+</span>
                Add New Song
              </Link>
              <div className="rounded-2xl border border-[#DDE2D6] bg-white px-5 py-3">
                <p className="text-xs text-[#89936B]">TOTAL SONGS</p>
                <p className="mt-1 text-2xl font-semibold">
                  {songs.length.toString().padStart(2, "0")}
                </p>
              </div>
            </div>
          </div>
        </header>

        <section className="mb-6 rounded-2xl border border-[#DDE2D6] bg-white p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search songs or genres..."
              className="w-full rounded-xl border border-[#DDE2D6] bg-[#FAFAF6] px-4 py-3 text-sm outline-none focus:border-[#78A99B] lg:max-w-md"
            />

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="rounded-xl border border-[#DDE2D6] bg-[#FAFAF6] px-4 py-3 text-sm outline-none"
              >
                <option value="all">All statuses</option>
                <option value="concept">Concept</option>
                <option value="in_progress">In Progress</option>
                <option value="final">Final</option>
                <option value="released">Released</option>
              </select>

              <div className="flex rounded-xl border border-[#DDE2D6] bg-[#FAFAF6] p-1">
                <button
                  type="button"
                  onClick={() => setView("grid")}
                  className={`rounded-lg px-4 py-2 text-sm ${
                    view === "grid"
                      ? "bg-[#294B3C] text-white"
                      : "text-[#64766A]"
                  }`}
                >
                  ▦ Grid
                </button>

                <button
                  type="button"
                  onClick={() => setView("list")}
                  className={`rounded-lg px-4 py-2 text-sm ${
                    view === "list"
                      ? "bg-[#294B3C] text-white"
                      : "text-[#64766A]"
                  }`}
                >
                  ☰ List
                </button>
              </div>
            </div>
          </div>
        </section>

        {loading ? (
          <div className="rounded-2xl border border-[#DDE2D6] bg-white p-12 text-center text-sm text-[#78847A]">
            Loading your songs...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-white p-8 text-center text-sm text-red-700">
            Could not load your songs: {error}
          </div>
        ) : filteredSongs.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#C8D9C4] bg-white px-6 py-20 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E7E9DC] text-3xl text-[#527D70]">
              ♫
            </div>

            <h2 className="mt-6 font-serif text-2xl text-[#294B3C]">
              {songs.length === 0
                ? "Your collection starts here."
                : "No matching songs found."}
            </h2>

            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#78847A]">
              {songs.length === 0
                ? "Your saved songs will appear here. Soon, you'll be able to create new songs, store lyrics, manage prompts and organize audio generations."
                : "Try changing your search or selecting a different status."}
            </p>
          </div>
        ) : (
          <section
            className={
              view === "grid"
                ? "grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
                : "flex flex-col gap-3"
            }
          >
            {filteredSongs.map((song) => (
              <Link
                key={song.id}
                href={`/manager/songs/${song.id}`}
                className={`block overflow-hidden rounded-2xl border border-[#DDE2D6] bg-white transition hover:border-[#A9C9B9] hover:shadow-sm ${
                  view === "list" ? "flex flex-wrap items-center" : ""
                }`}
              >
                <div
                  className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-[#E7E9DC] text-4xl text-[#789080] ${
                    view === "grid" ? "h-44 w-full" : "h-24 w-24"
                  }`}
                >
                  {song.artworkUrl ? (
                    <img
                      src={song.artworkUrl}
                      alt={`${song.title} artwork`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span aria-label="No artwork selected">♫</span>
                  )}
                </div>

                <div className="min-w-0 flex-1 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-lg font-semibold text-[#294B3C]">
                        {song.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#89936B]">
                        {song.genre || "Genre not specified"}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1.5 text-[10px] font-medium capitalize ${statusStyle(song.status)}`}
                    >
                      {statusLabel(song.status)}
                    </span>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#78847A]">
                    <span>{song.bpm ? `${song.bpm} BPM` : "BPM —"}</span>
                    <span>{song.mood || "Mood —"}</span>
                  </div>

                  <p className="mt-4 border-t border-[#EEF0E9] pt-3 text-[11px] text-[#89936B]">
                    Added {formatDate(song.created_at)}
                  </p>
                </div>
              </Link>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
