
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase-browser";

type Release = {
  id: string;
  title: string;
  slug: string;
  artist_names: string[];
  release_type: "Single" | "EP" | "Album";
  release_date: string | null;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
};

export default function ReleasesPage() {
  const supabase = createClient();

  const [releases, setReleases] = useState<Release[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [artists, setArtists] = useState("");
  const [releaseType, setReleaseType] =
    useState<"Single" | "EP" | "Album">("Single");
  const [releaseDate, setReleaseDate] = useState("");

  const loadReleases = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("published_releases")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setError(error.message);
      setReleases([]);
    } else {
      setReleases((data ?? []) as Release[]);
    }

    setLoading(false);
  }, [supabase]);

  async function handleReleaseAction(
    release: Release,
    action: "unpublish" | "delete"
  ) {
    const message =
      action === "unpublish"
        ? `Unpublish "${release.title}"? It will disappear from the Listener website, but remain in your Release Manager.`
        : `Permanently delete "${release.title}"? Its release copies and track links will be removed. Original songs, recordings, and private artwork will remain untouched.`;

    if (!window.confirm(message)) return;

    setError("");
    setSuccess("");
    setActionLoading(`${release.id}:${action}`);

    try {
      const response = await fetch(
        `/api/manager/releases/${release.id}/publish`,
        { method: action === "unpublish" ? "PATCH" : "DELETE" }
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || `Could not ${action} this release.`);
      }

      setSuccess(
        result.warning ||
          (action === "unpublish"
            ? `"${release.title}" is now unpublished.`
            : `"${release.title}" was deleted.`)
      );
      await loadReleases();
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : `Could not ${action} this release.`
      );
    } finally {
      setActionLoading(null);
    }
  }

  useEffect(() => {
    loadReleases();
  }, [loadReleases]);

  function createSlug(value: string) {
    return value
      .toLowerCase()
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  async function handleCreateRelease(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const cleanTitle = title.trim();

    if (!cleanTitle) {
      setError("Please enter a release title.");
      return;
    }

    const slug = createSlug(cleanTitle);

    if (!slug) {
      setError("Please use a title that can create a valid URL slug.");
      return;
    }

    const artistList = artists
      .split(",")
      .map((artist) => artist.trim())
      .filter(Boolean);

    setSaving(true);

    const { error } = await supabase
      .from("published_releases")
      .insert({
        title: cleanTitle,
        slug,
        artist_names: artistList,
        release_type: releaseType,
        release_date: releaseDate || null,
        is_published: false,
      });

    if (error) {
      setError(
        error.code === "23505"
          ? "This release URL already exists. Try making the title more specific."
          : error.message
      );
    } else {
      setSuccess("Release draft created successfully.");

      setTitle("");
      setArtists("");
      setReleaseType("Single");
      setReleaseDate("");

      await loadReleases();
    }

    setSaving(false);
  }

  const draftCount = releases.filter(
    (release) => !release.is_published
  ).length;

  const publishedCount = releases.filter(
    (release) => release.is_published
  ).length;

  return (
    <main className="min-h-screen bg-[#0b1714] px-4 py-6 text-white sm:px-6 lg:px-10 lg:py-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link
              href="/manager"
              className="mb-3 inline-flex text-sm text-white/50 transition hover:text-white"
            >
              ← Back to Dashboard
            </Link>

            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-emerald-400">
              HANA STUDIO / MANAGEMENT
            </p>

            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              Release Manager
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-white/50">
              Prepare official releases for the Listener website.
              Only releases you explicitly publish will become public.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4">
            <p className="text-xs uppercase tracking-wider text-white/40">
              Release workflow
            </p>
            <p className="mt-2 text-sm font-medium">
              Draft <span className="mx-2 text-white/30">→</span>
              Ready <span className="mx-2 text-white/30">→</span>
              Published
            </p>
          </div>
        </div>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <p className="text-sm text-white/45">Total releases</p>
            <p className="mt-2 text-3xl font-semibold tabular-nums">
              {loading ? "—" : releases.length}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <p className="text-sm text-white/45">Drafts</p>
            <p className="mt-2 text-3xl font-semibold tabular-nums">
              {loading ? "—" : draftCount}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <p className="text-sm text-white/45">Published</p>
            <p className="mt-2 text-3xl font-semibold tabular-nums">
              {loading ? "—" : publishedCount}
            </p>
          </div>
        </section>

        <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
            <div className="mb-6">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
                New release
              </p>
              <h2 className="mt-2 text-xl font-semibold">
                Create a release draft
              </h2>
              <p className="mt-2 text-sm leading-6 text-white/45">
                Start with the basic release information. You can prepare
                its artwork and audio in a later step.
              </p>
            </div>

            <form onSubmit={handleCreateRelease} className="space-y-5">
              <div>
                <label className="mb-2 block text-sm text-white/70">
                  Release title
                </label>
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Past Curfew"
                  required
                  className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none transition placeholder:text-white/25 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-white/70">
                  Artists
                </label>
                <input
                  value={artists}
                  onChange={(event) => setArtists(event.target.value)}
                  placeholder="e.g. HANA, MIYEON, JIWON"
                  className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none transition placeholder:text-white/25 focus:border-emerald-500"
                />
                <p className="mt-2 text-xs text-white/35">
                  Separate multiple artist names with commas.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm text-white/70">
                  Release type
                </label>
                <select
                  value={releaseType}
                  onChange={(event) =>
                    setReleaseType(
                      event.target.value as "Single" | "EP" | "Album"
                    )
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#14231e] px-4 py-3 text-sm outline-none focus:border-emerald-500"
                >
                  <option value="Single">Single</option>
                  <option value="EP">EP</option>
                  <option value="Album">Album</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm text-white/70">
                  Release date
                </label>
                <input
                  type="date"
                  value={releaseDate}
                  onChange={(event) => setReleaseDate(event.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none focus:border-emerald-500"
                />
                <p className="mt-2 text-xs text-white/35">
                  Optional. You can add this later.
                </p>
              </div>

              {error && (
                <div className="rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-300">
                  {error}
                </div>
              )}

              {success && (
                <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-300">
                  {success}
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Creating draft..." : "Create release draft"}
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
            <div className="mb-6 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
                  Release library
                </p>
                <h2 className="mt-2 text-xl font-semibold">
                  Your releases
                </h2>
              </div>

              <button
                type="button"
                onClick={loadReleases}
                disabled={loading}
                className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/60 transition hover:bg-white/5 hover:text-white disabled:opacity-40"
              >
                Refresh
              </button>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-white/40">
                Loading releases...
              </div>
            ) : error && releases.length === 0 ? (
              <div className="rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300">
                Could not load releases: {error}
              </div>
            ) : releases.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 px-5 py-14 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 text-xl text-white/40">
                  ♫
                </div>
                <h3 className="mt-4 font-medium">No releases yet</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-white/40">
                  Your release drafts will appear here once you create them.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {releases.map((release) => (
                  <div
                    key={release.id}
                    className="rounded-xl border border-white/10 bg-black/10 p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <h3 className="truncate font-medium">
                          {release.title}
                        </h3>

                        <p className="mt-1 text-sm text-white/45">
                          {release.artist_names?.length
                            ? release.artist_names.join(", ")
                            : "Artist not specified"}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-white/40">
                          <span>{release.release_type}</span>
                          {release.release_date && (
                            <>
                              <span>·</span>
                              <span>
                                {new Date(
                                  `${release.release_date}T00:00:00`
                                ).toLocaleDateString()}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <span
                        className={`w-fit shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                          release.is_published
                            ? "bg-emerald-400/10 text-emerald-300"
                            : "bg-amber-400/10 text-amber-300"
                        }`}
                      >
                        {release.is_published ? "Published" : "Draft"}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-col gap-3 border-t border-white/5 pt-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="break-all text-xs text-white/30">
                        /listen/{release.slug}
                      </p>

                      <div className="flex flex-wrap items-center gap-4">
                        <Link
                          href={`/manager/releases/${release.id}`}
                          className="text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
                        >
                          Edit release →
                        </Link>

                        {release.is_published && (
                          <button
                            type="button"
                            onClick={() => handleReleaseAction(release, "unpublish")}
                            disabled={actionLoading !== null}
                            className="text-xs font-semibold text-amber-300 transition hover:text-amber-200 disabled:opacity-40"
                          >
                            {actionLoading === `${release.id}:unpublish`
                              ? "Unpublishing..."
                              : "Unpublish"}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleReleaseAction(release, "delete")}
                          disabled={actionLoading !== null}
                          className="text-xs font-semibold text-red-300 transition hover:text-red-200 disabled:opacity-40"
                        >
                          {actionLoading === `${release.id}:delete`
                            ? "Deleting..."
                            : "Delete"}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-5">
          <h3 className="text-sm font-medium text-white/75">
            What comes next?
          </h3>
          <p className="mt-2 text-sm leading-6 text-white/40">
            Published releases can be unpublished at any time. Delete removes
            the release and its public copies without deleting your original
            songs, recordings, or private artwork.
          </p>
        </div>
      </div>
    </main>
  );
}
