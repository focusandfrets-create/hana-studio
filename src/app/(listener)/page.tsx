"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase-browser";

type ReleaseTrack = {
  id: string;
  track_number: number;
  title: string;
  artist_names: string[] | null;
  public_audio_path: string | null;
  duration_seconds: number | null;
};

type Release = {
  id: string;
  title: string;
  slug: string;
  artist_names: string[] | null;
  release_type: "Single" | "EP" | "Album";
  release_date: string | null;
  published_at: string | null;
  public_artwork_path: string | null;
  release_tracks: ReleaseTrack[];
};

const artists = [
  {
    name: "HANA",
    role: "SOLO ARTIST",
    description: "Warm melodies. Intimate stories.",
    image: "/artists/hana.webp",
  },
  {
    name: "MIYEON",
    role: "SOLO ARTIST",
    description: "Bright energy. Powerful expression.",
    image: "/artists/miyeon.webp",
  },
  {
    name: "JIWON",
    role: "SOLO ARTIST",
    description: "Cool rhythms. Unfiltered character.",
    image: "/artists/jiwon.webp",
  },
];

function formatDuration(seconds: number | null) {
  if (seconds === null || !Number.isFinite(seconds)) return "";
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function InterfaceIcon({
  name,
  size = 18,
}: {
  name: "play" | "arrow-up-right" | "music-note";
  size?: number;
}) {
  const shared = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
    focusable: false as const,
  };

  if (name === "play") {
    return (
      <svg {...shared}>
        <path d="M9 5.5v13l10-6.5-10-6.5Z" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  if (name === "arrow-up-right") {
    return (
      <svg {...shared}>
        <path d="M7 17 17 7M8 7h9v9" />
      </svg>
    );
  }

  return (
    <svg {...shared}>
      <path d="M9 18V5l11-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
    </svg>
  );
}

export default function HomePage() {
  const supabase = createClient();
  const [releases, setReleases] = useState<Release[]>([]);
  const [loadingReleases, setLoadingReleases] = useState(true);
  const [releaseError, setReleaseError] = useState("");
  const [featuredIndex, setFeaturedIndex] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadPublishedReleases() {
      setLoadingReleases(true);
      setReleaseError("");

      const { data, error } = await supabase
        .from("published_releases")
        .select(`
          id,
          title,
          slug,
          artist_names,
          release_type,
          release_date,
          published_at,
          public_artwork_path,
          release_tracks (
            id,
            track_number,
            title,
            artist_names,
            public_audio_path,
            duration_seconds
          )
        `)
        .eq("is_published", true)
        .order("published_at", { ascending: false });

      if (!active) return;

      if (error) {
        setReleaseError(error.message);
        setReleases([]);
      } else {
        const sorted = ((data ?? []) as unknown as Release[]).map((release) => ({
          ...release,
          release_tracks: [...(release.release_tracks ?? [])].sort(
            (a, b) => a.track_number - b.track_number
          ),
        }));
        setReleases(sorted);
      }

      setLoadingReleases(false);
    }

    loadPublishedReleases();

    return () => {
      active = false;
    };
  }, [supabase]);

  useEffect(() => {
    if (releases.length < 2) {
      setFeaturedIndex(0);
      return;
    }

    const interval = window.setInterval(() => {
      setFeaturedIndex((current) => (current + 1) % releases.length);
    }, 7000);

    return () => window.clearInterval(interval);
  }, [releases.length]);

  function publicFileUrl(path: string | null) {
    if (!path) return null;
    return supabase.storage.from("public-releases").getPublicUrl(path).data.publicUrl;
  }

  function playTrack(release: Release, track: ReleaseTrack) {
    if (!track.public_audio_path) return;

    const queue = releases.flatMap((item) =>
      item.release_tracks
        .filter((itemTrack) => Boolean(itemTrack.public_audio_path))
        .map((itemTrack) => ({
          id: itemTrack.id,
          title: itemTrack.title,
          artist: (itemTrack.artist_names?.length
            ? itemTrack.artist_names
            : item.artist_names ?? []
          ).join(", ") || "HANA STUDIO",
          artworkUrl: publicFileUrl(item.public_artwork_path),
          audioUrl: publicFileUrl(itemTrack.public_audio_path)!,
        }))
    );

    const selectedIndex = queue.findIndex((item) => item.id === track.id);
    if (selectedIndex < 0) return;

    window.dispatchEvent(
      new CustomEvent("hana-studio:play-track", {
        detail: { queue, selectedIndex },
      })
    );
  }

  const featuredRelease = releases[featuredIndex] ?? releases[0] ?? null;
  const featuredArtwork = featuredRelease
    ? publicFileUrl(featuredRelease.public_artwork_path)
    : null;

  return (
    <main className="min-h-screen bg-[#FFF4E8] text-[#0F6B60] pb-28">
      {/* HEADER */}
      <header className="border-b border-[#5FA8A0]/30 bg-[#FFF4E8]">
        <div className="max-w-7xl mx-auto px-6 md:px-12 h-20 flex items-center justify-between">
          <a href="/" className="text-xl tracking-[0.18em] font-semibold text-[#0F6B60]">
            HANA STUDIO
          </a>
          <nav className="hidden md:flex items-center gap-10 text-sm text-[#0F6B60]">
            <a href="#releases" className="hover:text-[#E76F51] transition">Music</a>
            <a href="#artists" className="hover:text-[#E76F51] transition">Artists</a>
            <a href="#about" className="hover:text-[#E76F51] transition">About</a>
          </nav>
          <a
            href="/login"
            className="text-xs tracking-widest uppercase border border-[#0F6B60] text-[#0F6B60] rounded-full px-5 py-3 hover:bg-[#0F6B60] hover:text-[#FFF4E8] transition"
          >
            Studio Login
          </a>
        </div>
      </header>

      {/* HERO */}
      <section className="max-w-7xl mx-auto px-6 md:px-12 pt-20 md:pt-28 pb-24">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div>
            <p className="text-xs tracking-[0.3em] uppercase text-[#E76F51] mb-7">
              Independent Music & Creative Stories
            </p>
            <h1 className="text-5xl md:text-7xl leading-[1.08] tracking-tight font-serif text-[#0F6B60]">
              Music made<br />to feel<br />
              <span className="italic text-[#E76F51]">something.</span>
            </h1>
            <p className="mt-8 text-[#467D73] leading-8 max-w-md">
              A creative home for original music, distinctive voices and stories worth listening to.
            </p>
            <a
              href="#releases"
              className="inline-flex mt-10 bg-[#0F6B60] text-[#FFF4E8] rounded-full px-8 py-4 text-sm hover:bg-[#E76F51] transition"
            >
              Discover our music <span className="ml-4 inline-flex"><InterfaceIcon name="arrow-up-right" size={16} /></span>
            </a>
          </div>

          <div className="relative">
            <div className="aspect-[5/4] md:aspect-[4/5] max-h-[540px] bg-gradient-to-br from-[#5FA8A0] via-[#0F6B60] to-[#F7B08A] rounded-sm overflow-hidden flex items-end p-8 md:p-12">
              <div className="border border-white/40 w-full h-full absolute inset-0" />
              <div className="relative text-[#FFF4E8]">
                <p className="text-xs tracking-[0.3em] mb-3">HANA STUDIO</p>
                <p className="font-serif text-4xl md:text-5xl italic">The next chapter.</p>
                <p className="text-xs tracking-widest mt-4 text-white/85">
                  ORIGINAL MUSIC · NEW STORIES
                </p>
              </div>
            </div>
            <p className="text-xs text-[#5FA8A0] mt-4 text-right tracking-widest">
              MUSIC · ARTISTS · STORIES
            </p>
          </div>
        </div>
      </section>

      {/* LIVE RELEASE CATALOGUE */}
      <section id="releases" className="bg-[#F7B08A]/15 py-24">
        <div className="max-w-7xl mx-auto px-6 md:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-14">
            <div>
              <p className="text-xs tracking-[0.3em] text-[#E76F51] uppercase mb-3">The collection</p>
              <h2 className="font-serif text-4xl md:text-5xl text-[#0F6B60]">Music & releases</h2>
              <p className="mt-4 text-[#467D73] max-w-lg leading-7">
                Discover original music, new sounds and stories from the artists of HANA STUDIO.
              </p>
            </div>
            <span className="text-xs tracking-widest text-[#5FA8A0]">OFFICIAL RELEASES</span>
          </div>

          {featuredRelease ? (
            <div className="relative">
              <div
                key={featuredRelease.id}
                className="grid h-[740px] grid-rows-[auto_1fr] items-start gap-6 overflow-hidden rounded-2xl bg-[#0F6B60] p-5 sm:h-[780px] sm:p-7 md:h-[430px] md:grid-cols-2 md:grid-rows-1 md:items-center md:gap-10 md:p-8 lg:h-[460px] lg:p-10"
                style={{ animation: "hanaFeaturedFade 800ms ease-in-out" }}
              >
                {/* THIN CREAM OUTER ARTWORK FRAME */}
                <div className="mx-auto w-full max-w-[360px] rounded-xl border border-[#FFF4E8] bg-[#FFF4E8] p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.12)] md:max-w-[390px]">
                  <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-gradient-to-br from-[#5FA8A0] via-[#0F6B60] to-[#F7B08A]">
                    {featuredArtwork ? (
                      <Image
                        src={featuredArtwork}
                        alt={`${featuredRelease.title} cover artwork`}
                        fill
                        unoptimized
                        sizes="(max-width: 768px) 90vw, 390px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center font-serif text-4xl italic text-[#FFF4E8]">
                        HANA STUDIO
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex min-h-0 flex-col justify-center text-[#FFF4E8] py-1 md:h-full md:py-4">
                  <p className="text-xs tracking-[0.3em] text-[#F7B08A] uppercase mb-4">
                    Featured release
                  </p>
                  <h3 className="line-clamp-2 min-h-[2.2em] font-serif text-3xl leading-tight sm:text-4xl md:text-4xl lg:text-5xl">
                    {featuredRelease.title}
                  </h3>
                  <p className="mt-3 min-h-5 truncate text-sm text-[#D8E9DF]">
                    {featuredRelease.artist_names?.join(", ") || "HANA STUDIO"}
                  </p>
                  <p className="mt-2 min-h-5 text-sm text-[#D8E9DF]/80">
                    {featuredRelease.release_type}
                    {featuredRelease.release_date
                      ? ` · ${new Date(`${featuredRelease.release_date}T00:00:00`).toLocaleDateString()}`
                      : ""}
                  </p>
                  {featuredRelease.release_tracks[0] && (
                    <button
                      type="button"
                      onClick={() => playTrack(featuredRelease, featuredRelease.release_tracks[0])}
                      disabled={!featuredRelease.release_tracks[0].public_audio_path}
                      className="mt-6 inline-flex min-h-11 w-fit items-center gap-3 rounded-full bg-[#FFF4E8] px-7 py-3 text-sm font-semibold text-[#0F6B60] transition-colors hover:bg-[#F7B08A] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <InterfaceIcon name="play" size={16} /> Play release
                    </button>
                  )}
                  <div className="mt-6 flex items-center gap-3">
                    <span className="text-xs tracking-widest text-[#F7B08A]">HANA STUDIO</span>
                    <span className="h-px w-8 bg-[#5FA8A0]" />
                    <span className="text-xs text-[#D8E9DF]">OFFICIAL MUSIC</span>
                  </div>
                </div>
              </div>

              {releases.length > 1 && (
                <div className="mt-5 flex items-center justify-center gap-2" aria-label="Featured release slides">
                  {releases.map((release, index) => (
                    <button
                      key={release.id}
                      type="button"
                      onClick={() => setFeaturedIndex(index)}
                      aria-label={`Show featured release ${index + 1}: ${release.title}`}
                      aria-current={index === featuredIndex ? "true" : undefined}
                      className={`h-2.5 rounded-full transition-all duration-500 ${
                        index === featuredIndex
                          ? "w-7 bg-[#0F6B60]"
                          : "w-2.5 bg-[#5FA8A0]/40 hover:bg-[#5FA8A0]"
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : null}

          <style jsx global>{`
            @keyframes hanaFeaturedFade {
              from {
                opacity: 0.45;
                transform: translateY(5px);
              }
              to {
                opacity: 1;
                transform: translateY(0);
              }
            }
          `}</style>

          <div className="mt-24">
            <div className="mb-10">
              <p className="text-xs tracking-[0.3em] text-[#E76F51] uppercase mb-3">Explore the catalogue</p>
              <h3 className="font-serif text-3xl md:text-4xl text-[#0F6B60]">Latest releases</h3>
            </div>

            {loadingReleases ? (
              <div className="border-y border-[#5FA8A0]/30 py-16 text-center text-sm text-[#467D73]">
                Loading the collection...
              </div>
            ) : releaseError ? (
              <div className="border-y border-[#E76F51]/30 py-10 text-center">
                <h4 className="font-serif text-2xl text-[#0F6B60]">We couldn't load the catalogue.</h4>
                <p className="mt-3 text-sm text-[#467D73]">{releaseError}</p>
              </div>
            ) : releases.length === 0 ? (
              <div className="border-y border-[#5FA8A0]/30 py-16 text-center">
                <div className="w-14 h-14 rounded-full bg-[#5FA8A0]/15 flex items-center justify-center mx-auto mb-5">
                  <InterfaceIcon name="music-note" size={25} />
                </div>
                <h4 className="font-serif text-2xl text-[#0F6B60]">The collection is growing.</h4>
                <p className="mt-3 text-sm text-[#467D73]">Officially published songs will appear here.</p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {releases.map((release) => {
                  const artworkUrl = publicFileUrl(release.public_artwork_path);
                  return (
                    <article key={release.id} className="overflow-hidden rounded-xl border border-[#5FA8A0]/25 bg-[#FFF4E8]">
                      <div className="relative aspect-square bg-gradient-to-br from-[#5FA8A0] via-[#0F6B60] to-[#F7B08A]">
                        {artworkUrl && (
                          <Image
                            src={artworkUrl}
                            alt={`${release.title} cover artwork`}
                            fill
                            unoptimized
                            sizes="(max-width: 768px) 100vw, 33vw"
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div className="p-5">
                        <p className="text-[10px] tracking-[0.2em] uppercase text-[#E76F51]">{release.release_type}</p>
                        <h4 className="mt-2 font-serif text-2xl text-[#0F6B60]">{release.title}</h4>
                        <p className="mt-1 text-sm text-[#467D73]">
                          {release.artist_names?.join(", ") || "HANA STUDIO"}
                        </p>
                        <div className="mt-5 space-y-3">
                          {release.release_tracks.map((track) => (
                            <div key={track.id} className="flex items-center justify-between gap-3 border-t border-[#5FA8A0]/20 pt-3">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-[#0F6B60]">
                                  {track.track_number}. {track.title}
                                </p>
                                <p className="text-xs text-[#5FA8A0]">
                                  {formatDuration(track.duration_seconds)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => playTrack(release, track)}
                                disabled={!track.public_audio_path}
                                aria-label={`Play ${track.title}`}
                                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0F6B60] text-[#FFF4E8] transition hover:bg-[#E76F51] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <InterfaceIcon name="play" size={18} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ARTISTS */}
      <section id="artists" className="max-w-7xl mx-auto px-6 md:px-12 py-24">
        <div className="mb-12">
          <p className="text-xs tracking-[0.3em] text-[#E76F51] uppercase mb-3">The voices</p>
          <h2 className="font-serif text-4xl md:text-5xl text-[#0F6B60]">Meet the artists</h2>
          <p className="mt-5 text-[#467D73] max-w-lg leading-7">
            Three distinctive voices, three creative personalities, one shared musical universe.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-8">
          {artists.map((artist) => (
            <article key={artist.name} className="group">
              <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-[#5FA8A0]/20">
                <Image
                  src={artist.image}
                  alt={`${artist.name} artist portrait`}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover object-center transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 border border-white/30 m-4 pointer-events-none" />
                <div className="absolute inset-x-0 bottom-0 p-7 pt-20 bg-gradient-to-t from-black/60 to-transparent">
                  <p className="text-xs tracking-[0.25em] text-white/80 mb-3">{artist.role}</p>
                  <h3 className="font-serif text-5xl text-white">{artist.name}</h3>
                </div>
              </div>
              <div className="flex justify-between items-center py-5 border-b border-[#5FA8A0]/40">
                <p className="text-sm text-[#467D73]">{artist.description}</p>
                <span className="inline-flex text-[#E76F51] transition-transform group-hover:translate-x-1"><InterfaceIcon name="arrow-up-right" size={18} /></span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ABOUT */}
      <section id="about" className="bg-[#0F6B60] text-[#FFF4E8] py-24">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <p className="text-xs tracking-[0.3em] text-[#F7B08A] uppercase mb-6">About HANA STUDIO</p>
          <h2 className="font-serif text-4xl md:text-6xl leading-tight">
            A space for music,<br />imagination and identity.
          </h2>
          <p className="mt-8 text-[#D8E9DF] leading-8 max-w-2xl mx-auto">
            More than a collection of songs, HANA STUDIO is a creative space where every artist has a voice and every release has a story.
          </p>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="max-w-7xl mx-auto px-6 md:px-12 py-10 flex flex-col md:flex-row justify-between gap-4 text-xs text-[#5FA8A0]">
        <p>© 2026 HANA STUDIO. All rights reserved.</p>
        <p>Independent music · Original stories</p>
      </footer>
    </main>
  );
}
