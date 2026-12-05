import Link from "next/link";
import { createClient } from "@/lib/supabase-server";
import LogoutButton from "@/components/LogoutButton";
import RecentSongsList from "@/components/RecentSongsList";
import ArtistProfiles from "@/components/ArtistProfiles";

const navigation = [
  {
    label: "WORKSPACE",
    items: [
      { icon: "⌂", name: "Dashboard", href: "/manager" },
      { icon: "♙", name: "Artists", href: "/manager#artists" },
      { icon: "♫", name: "Song Library", href: "/manager/songs" },
      { icon: "✎", name: "Song Creation", href: "/manager/create-song" },
      { icon: "▷", name: "Music Player", href: "/manager/music-player" },
    ],
  },
  {
    label: "MANAGEMENT",
    items: [
      {icon:"▦", name:"Releases", href:"/manager/releases"},
      { icon: "✿", name: "Visuals", href: "/manager/artwork" },
      { icon: "▤", name: "Products", href: null },
      { icon: "◇", name: "Projects", href: null },
    ],
  },
];

const artistStyles: Record<string, { color: string; text: string }> = {
  HANA: {
    color: "bg-[#DCE8D8]",
    text: "text-[#416B55]",
  },
  MIYEON: {
    color: "bg-[#E8E9D9]",
    text: "text-[#798454]",
  },
  JIWON: {
    color: "bg-[#DCE9E5]",
    text: "text-[#527D70]",
  },
};

export default async function Home() {
  const supabase = await createClient();

  // Retrieve artists from Supabase.
  const { data: artistRecords, error: artistError } = await supabase
    .from("artists")
    .select("id, name, artist_type, description, biography, genres, vocal_characteristics, influences, profile_image_path")
    .order("name");

  if (artistError) {
    console.error("Could not load artists:", artistError.message);
  }

  // Load artist gallery photos and each artist's discography.
  const dashboardArtistIds = (artistRecords ?? []).map((artist) => artist.id);

  const [artistImageResult, artistSongLinkResult] = dashboardArtistIds.length
    ? await Promise.all([
        supabase
          .from("artist_images")
          .select("id, artist_id, image_path, caption, sort_order")
          .in("artist_id", dashboardArtistIds)
          .order("sort_order"),
        supabase
          .from("song_artists")
          .select("artist_id, song_id")
          .in("artist_id", dashboardArtistIds),
      ])
    : [
        { data: [], error: null },
        { data: [], error: null },
      ];

  if (artistImageResult.error) {
    console.error("Could not load artist photos:", artistImageResult.error.message);
  }
  if (artistSongLinkResult.error) {
    console.error("Could not load artist discography links:", artistSongLinkResult.error.message);
  }

  const allArtistSongIds = [
    ...new Set((artistSongLinkResult.data ?? []).map((link) => link.song_id)),
  ];

  const { data: artistSongRecords, error: artistSongsError } = allArtistSongIds.length
    ? await supabase
        .from("songs")
        .select("id, title, genre, bpm, status")
        .in("id", allArtistSongIds)
        .order("updated_at", { ascending: false })
    : { data: [], error: null };

  if (artistSongsError) {
    console.error("Could not load artist songs:", artistSongsError.message);
  }

  const artistPhotoPaths = [
    ...(artistRecords ?? []).map((artist) => artist.profile_image_path).filter(Boolean),
    ...(artistImageResult.data ?? []).map((photo) => photo.image_path).filter(Boolean),
  ];
  const uniqueArtistPhotoPaths = [...new Set(artistPhotoPaths)];
  const artistPhotoUrlByPath = new Map<string, string>();

  const signedArtistPhotoResults = await Promise.all(
    uniqueArtistPhotoPaths.map(async (path) => {
      const { data, error } = await supabase.storage
        .from("references")
        .createSignedUrl(path, 60 * 60);
      if (error) {
        console.error(`Could not create artist photo URL for ${path}:`, error.message);
        return null;
      }
      return [path, data.signedUrl] as const;
    })
  );
  signedArtistPhotoResults.forEach((result) => {
    if (result) artistPhotoUrlByPath.set(result[0], result[1]);
  });

  // Retrieve the latest songs, including their selected Artwork Library record.
  const {
    data: songRecords,
    error: songError,
  } = await supabase
    .from("songs")
    .select("id, title, genre, bpm, status, artwork_id")
    .order("updated_at", { ascending: false })
    .limit(3);

  const songIds = (songRecords ?? []).map((song) => song.id);

  // Retrieve artist links for those songs separately.
  const {
    data: songArtistLinks,
    error: songArtistLinksError,
  } = songIds.length > 0
    ? await supabase
        .from("song_artists")
        .select("song_id, artist_id")
        .in("song_id", songIds)
    : { data: [], error: null };

  // Retrieve the names of the linked artists.
  const artistIds = [
    ...new Set((songArtistLinks ?? []).map((link) => link.artist_id)),
  ];

  const {
    data: songArtistRecords,
    error: songArtistRecordsError,
  } = artistIds.length > 0
    ? await supabase
        .from("artists")
        .select("id, name")
        .in("id", artistIds)
    : { data: [], error: null };

  const artistNameById = new Map(
    (songArtistRecords ?? []).map((artist) => [artist.id, artist.name])
  );

  const artistNamesBySongId = new Map<string, string[]>();

  (songArtistLinks ?? []).forEach((link) => {
    const artistName = artistNameById.get(link.artist_id);
    if (!artistName) return;

    const currentNames = artistNamesBySongId.get(link.song_id) ?? [];
    currentNames.push(artistName);
    artistNamesBySongId.set(link.song_id, currentNames);
  });

  // Retrieve artwork records and create signed URLs for the private Storage bucket.
  const artworkIds = [
    ...new Set(
      (songRecords ?? [])
        .map((song) => song.artwork_id)
        .filter((id): id is string => Boolean(id))
    ),
  ];

  const artworkUrlById = new Map<string, string>();

  if (artworkIds.length > 0) {
    const { data: artworkRecords, error: artworkError } = await supabase
      .from("artworks")
      .select("id, image_path")
      .in("id", artworkIds);

    if (artworkError) {
      console.error("Could not load song artwork:", artworkError.message);
    } else {
      const signedArtworkResults = await Promise.all(
        (artworkRecords ?? []).map(async (artwork) => {
          const { data, error } = await supabase.storage
            .from("artwork")
            .createSignedUrl(artwork.image_path, 60 * 60);

          if (error) {
            console.error(
              `Could not create artwork URL for ${artwork.id}:`,
              error.message
            );
            return null;
          }

          return [artwork.id, data.signedUrl] as const;
        })
      );

      signedArtworkResults.forEach((result) => {
        if (result) artworkUrlById.set(result[0], result[1]);
      });
    }
  }

  const songLibraryError =
    songError || songArtistLinksError || songArtistRecordsError;

  // Prepare complete artist profile data for the dashboard modal.
  const artists = (artistRecords ?? []).map((artist) => {
    const style = artistStyles[artist.name] ?? {
      color: "bg-[#E7E9DC]",
      text: "text-[#416B55]",
    };
    const artistLinks = (artistSongLinkResult.data ?? []).filter(
      (link) => link.artist_id === artist.id
    );
    const artistSongIdSet = new Set(artistLinks.map((link) => link.song_id));
    const discography = (artistSongRecords ?? [])
      .filter((song) => artistSongIdSet.has(song.id))
      .map((song) => ({
        id: song.id,
        title: song.title,
        genre: song.genre ?? "Genre not set",
        bpm: song.bpm ? `${song.bpm} BPM` : "",
        status:
          song.status === "final"
            ? "Final"
            : song.status === "released"
              ? "Released"
              : song.status === "concept"
                ? "Concept"
                : "In Progress",
      }));
    const gallery = (artistImageResult.data ?? [])
      .filter((photo) => photo.artist_id === artist.id)
      .map((photo) => ({
        id: photo.id,
        url: artistPhotoUrlByPath.get(photo.image_path) ?? null,
        caption: photo.caption ?? "",
      }))
      .filter(
        (photo): photo is { id: string; url: string; caption: string } =>
          typeof photo.url === "string"
      );

    return {
      id: artist.id,
      name: artist.name,
      artistType: artist.artist_type,
      role: artist.artist_type === "solo" ? "Solo Artist" : "Group Artist",
      description: artist.description ?? "",
      biography: artist.biography ?? "",
      genres: artist.genres ?? [],
      vocalCharacteristics: artist.vocal_characteristics ?? "",
      influences: artist.influences ?? [],
      profileImageUrl: artist.profile_image_path
        ? artistPhotoUrlByPath.get(artist.profile_image_path) ?? null
        : null,
      gallery,
      discography,
      initials: artist.name.charAt(0),
      ...style,
    };
  });

  const recentSongs = (songRecords ?? []).map((song) => {
    const songArtistNames = artistNamesBySongId.get(song.id) ?? [];

    return {
      id: song.id,
      title: song.title,
      artist: songArtistNames.length
        ? songArtistNames.join(", ")
        : "No artist assigned",
      genre: song.genre ?? "Genre not set",
      bpm: song.bpm ? `${song.bpm} BPM` : "—",
      status:
        song.status === "final"
          ? "Final"
          : song.status === "released"
            ? "Released"
            : song.status === "concept"
              ? "Concept"
              : "In Progress",
      cover:
        song.status === "final" || song.status === "released"
          ? "bg-[#D9DFD0]"
          : "bg-[#DDE5DE]",
      symbol: "✳",
      artworkUrl: song.artwork_id
        ? artworkUrlById.get(song.artwork_id) ?? null
        : null,
    };
  });

  return (
    <main className="min-h-screen bg-[#F5F4EC] text-[#293B32] md:flex">
      {/* SIDEBAR */}
      <aside className="w-full shrink-0 bg-[#294B3C] px-6 py-6 text-[#F5F4EC] md:sticky md:top-0 md:h-screen md:w-[250px] md:px-5">
        <div className="mb-9">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#A9C9B9] text-xl font-semibold text-[#294B3C]">
              H
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-[0.16em]">
                HANA
              </h1>
              <p className="text-[10px] tracking-[0.28em] text-[#C8D9C4]">
                STUDIO
              </p>
            </div>
          </div>
          <p className="mt-4 text-xs leading-5 text-[#C8D9C4]">
            Music · Stories · Visuals · Releases
          </p>
        </div>

        <nav className="space-y-7">
          {navigation.map((group) => (
            <div key={group.label}>
              <p className="mb-3 text-[10px] font-semibold tracking-[0.2em] text-[#A9C9B9]">
                {group.label}
              </p>

              <div className="flex flex-wrap gap-2 md:block md:space-y-1">
                {group.items.map((item) => {
                  const linkClass = `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                    item.name === "Dashboard"
                      ? "bg-[#527D70] text-white"
                      : item.href
                        ? "text-[#E7E9DC] hover:bg-[#416453]"
                        : "cursor-not-allowed text-[#A9C9B9]/60"
                  }`;

                  const contents = (
                    <>
                      <span className="w-5 text-center text-lg">
                        {item.icon}
                      </span>
                      <span>{item.name}</span>
                      {!item.href && (
                        <span className="ml-auto text-[9px] uppercase tracking-wide text-[#A9C9B9]">
                          Soon
                        </span>
                      )}
                    </>
                  );

                  return item.href ? (
                    <Link
                      key={item.name}
                      href={item.href}
                      className={linkClass}
                    >
                      {contents}
                    </Link>
                  ) : (
                    <span
                      key={item.name}
                      aria-disabled="true"
                      title={`${item.name} workspace is planned for a later update`}
                      className={linkClass}
                    >
                      {contents}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="mt-8 rounded-2xl border border-[#527D70] bg-[#355A48] p-4 md:mt-12">
          <p className="text-xs font-medium text-[#C8D9C4]">
            YOUR CREATIVE SPACE
          </p>
          <p className="mt-2 text-sm leading-6 text-white">
            Every song begins with an idea.
          </p>
          <p className="mt-2 text-xs text-[#C8D9C4]">
            Make something memorable.
          </p>
        </div>

        <div className="mt-8 hidden text-xs text-[#A9C9B9] md:block">
          HANA STUDIO · VERSION 1.0
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <section className="min-w-0 flex-1 px-5 py-7 sm:px-8 lg:px-10">
        {/* TOP BAR */}
        <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs tracking-[0.16em] text-[#78847A]">
              CREATIVE WORKSPACE
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              Dashboard
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium">Studio Owner</p>
              <p className="text-xs text-[#78847A]">Administrator</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#C8D9C4] font-semibold text-[#294B3C]">
              S
            </div>
            <LogoutButton />
          </div>
        </header>

        {/* WELCOME BANNER */}
        <section className="relative mb-9 overflow-hidden rounded-[28px] bg-[#E7E9DC] p-7 sm:p-10">
          <div className="absolute -right-12 -top-16 h-64 w-64 rounded-full bg-[#C8D9C4] opacity-60" />
          <div className="absolute -bottom-24 right-32 h-52 w-52 rounded-full bg-[#A9C9B9] opacity-30" />

          <div className="relative max-w-xl">
            <p className="text-xs font-semibold tracking-[0.2em] text-[#527D70]">
              WELCOME TO YOUR STUDIO
            </p>

            <h3 className="mt-4 font-serif text-3xl leading-tight text-[#294B3C] sm:text-4xl">
              Where music meets
              <br />
              imagination.
            </h3>

            <p className="mt-4 max-w-md text-sm leading-6 text-[#64766A]">
              Your creative home for HANA, MIYEON and JIWON.
              Organize your music, develop new ideas and bring
              every project to life.
            </p>

            <a
              href="#creation"
              className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#294B3C] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#527D70]"
            >
              + Create New Song
            </a>
          </div>

          <div className="absolute bottom-8 right-10 hidden text-7xl text-[#527D70] opacity-40 lg:block">
            ✳
          </div>
        </section>

        {/* OVERVIEW */}
        <section className="mb-10">
          <div className="mb-5 flex items-end justify-between">
            <div>
              <p className="text-xs tracking-[0.15em] text-[#89936B]">
                STUDIO OVERVIEW
              </p>
              <h3 className="mt-1 text-xl font-semibold">
                Your Creative World
              </h3>
            </div>
            <span className="text-xs text-[#78847A]">
              Initial workspace
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Total Songs", value: "—", icon: "♫" },
              { label: "Final Versions", value: "—", icon: "✦" },
              {
                label: "Artists",
                value: String(artists.length).padStart(2, "0"),
                icon: "♙",
              },
              { label: "Upcoming Releases", value: "—", icon: "▦" },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-[#DDE2D6] bg-white p-5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs text-[#78847A]">{stat.label}</p>
                  <span className="text-lg text-[#78A99B]">
                    {stat.icon}
                  </span>
                </div>
                <p className="mt-3 text-2xl font-semibold text-[#294B3C]">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ARTISTS - DATA FROM SUPABASE */}
        <section id="artists" className="mb-10 scroll-mt-6">
          <div className="mb-5">
            <p className="text-xs tracking-[0.15em] text-[#89936B]">
              THE ARTISTS
            </p>
            <h3 className="mt-1 text-xl font-semibold">
              Meet Your Artists
            </h3>
          </div>

          {artistError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
              We couldn't load your artists. Please check your Supabase
              connection and permissions.
            </div>
          ) : artists.length === 0 ? (
            <div className="rounded-2xl border border-[#DDE2D6] bg-white p-5 text-sm text-[#78847A]">
              No artists found in your database yet.
            </div>
          ) : (
            <ArtistProfiles artists={artists} />
          )}
        </section>

        {/* SONG LIBRARY */}
        <section id="songs" className="mb-10 scroll-mt-6">
          <div className="mb-5 flex items-end justify-between">
            <div>
              <p className="text-xs tracking-[0.15em] text-[#89936B]">
                YOUR MUSIC COLLECTION
              </p>
              <h3 className="mt-1 text-xl font-semibold">
                Recent Songs
              </h3>
            </div>
            <Link
              href="/manager/songs"
              className="text-xs font-medium text-[#527D70] hover:underline"
            >
              View all →
            </Link>
          </div>

          {songLibraryError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
              We couldn't load your songs. Please refresh the page or check
              your database permissions.
            </div>
          ) : (
            <RecentSongsList songs={recentSongs} />
          )}
        </section>

        {/* QUICK ACTIONS */}
        <section className="mb-10">
          <div className="mb-5">
            <p className="text-xs tracking-[0.15em] text-[#89936B]">
              STUDIO TOOLS
            </p>
            <h3 className="mt-1 text-xl font-semibold">
              Quick Actions
            </h3>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                title: "Create a Song",
                description: "Start a new creative project.",
                icon: "✎",
                href: "/create-song",
              },
              {
                title: "Upload Audio",
                description: "Add your Suno generations.",
                icon: "♫",
                href: "/songs",
              },
              {
                title: "Plan a Release",
                description: "Organize your next launch.",
                icon: "▦",
                href: "/songs",
              },
            ].map((action) => (
              <a
                key={action.title}
                href={action.href}
                className="rounded-2xl border border-[#DDE2D6] bg-white p-5 transition hover:border-[#78A99B] hover:shadow-sm"
              >
                <span className="text-2xl text-[#527D70]">
                  {action.icon}
                </span>
                <h4 className="mt-3 text-sm font-semibold">
                  {action.title}
                </h4>
                <p className="mt-1 text-xs text-[#78847A]">
                  {action.description}
                </p>
              </a>
            ))}
          </div>
        </section>

        {/* FOOTER */}
        <footer className="border-t border-[#DDE2D6] py-6 text-center">
          <p className="text-xs tracking-[0.16em] text-[#89936B]">
            HANA STUDIO
          </p>
          <p className="mt-2 text-xs text-[#78847A]">
            A creative home for music, stories and imagination.
          </p>
        </footer>
      </section>
    </main>
  );
}
