
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase-browser";

const genreFamilies: Record<string, string[]> = {
  "Pop & Alternative": [
    "Sophisti-pop", "Alternative pop", "Indie pop", "Art pop",
    "Chamber pop", "Power pop", "Dance-pop", "Dream pop",
    "Baroque pop", "Sophisticated retro-pop",
  ],
  "R&B, Soul & Funk": [
    "Alternative R&B", "Neo-soul", "Contemporary R&B", "Y2K R&B",
    "New jack swing", "Quiet storm", "Jazz-funk", "Boogie",
    "Contemporary neo-soul pop",
  ],
  "Jazz & Vintage Pop": [
    "Jazz-pop", "Vocal jazz", "Swing pop", "Cool jazz-inspired pop",
    "Bossa nova pop", "Doo-wop pop", "Jazz lounge",
    "Vintage vocal pop", "Jazz-waltz pop",
  ],
  "Acoustic, Folk & Singer-Songwriter": [
    "Indie acoustic pop", "Folk-pop", "Fingerstyle guitar pop",
    "Soft folk-rock", "Acoustic soul", "Chamber folk",
    "Bossa acoustic pop", "Indie singer-songwriter",
  ],
  "Electronic & Synth-Based": [
    "Synth-pop", "Minimal synth-pop", "Synth-funk", "Nu-disco",
    "Electropop", "Chillwave", "Downtempo electronica",
    "UK garage-influenced pop", "Trip-hop",
  ],
  "Hip-Hop & Groove": [
    "Jazz rap", "Alternative hip-hop", "Boom bap", "Lo-fi hip-hop",
    "Hip-hop soul", "R&B-rap fusion", "Minimal groove-pop",
    "Jazz-funk hip-hop",
  ],
  "Rock & Guitar-Based": [
    "Indie rock", "Jangle pop", "Dream pop-rock", "Soft rock",
    "New wave", "Funk rock", "Pop rock", "Surf-pop", "Jazz-rock",
  ],
  "Latin & Global Influences": [
    "Bossa nova", "Samba-pop", "Bolero-pop", "Latin jazz-pop",
    "Salsa-inspired pop", "Afro-pop", "Afrobeats-influenced pop",
    "Tropical pop", "Waltz-pop",
  ],
  "Experimental & Hybrid": [
    "Deconstructed pop", "Minimalist art-pop", "Jazz-electronica",
    "Folktronica", "Psychedelic pop", "Post-disco alternative pop",
    "Broken-beat soul", "Genre-fluid pop", "Lo-fi jazz-pop",
  ],
};

const influenceOptions = [
  "Jazz harmony",
  "Blues phrasing",
  "1950s doo-wop harmonies",
  "1960s soul",
  "1970s funk bass",
  "1970s singer-songwriter warmth",
  "1980s analog synthesizers",
  "1980s new wave guitars",
  "1990s R&B vocal layering",
  "Y2K drum programming",
  "French chanson melodic elegance",
  "Bossa nova guitar rhythm",
  "Disco bass and rhythm guitar",
  "Hip-hop drum swing",
  "Gospel-inspired backing vocals",
  "Japanese city pop harmony",
  "Korean contemporary R&B",
  "Indie folk storytelling",
  "Vintage tape saturation",
  "Minimalist modern production",
];

const artists = [
  "HANA solo",
  "MIYEON solo",
  "JIWON solo",
  "HANA and MIYEON",
  "HANA and JIWON",
  "MIYEON and JIWON",
  "HANA, MIYEON & JIWON",
];

const moods = [
  "Playful & mischievous",
  "Witty & conversational",
  "Flirtatious & cheeky",
  "Confident & sophisticated",
  "Romantic & dreamy",
  "Bittersweet & nostalgic",
  "Melancholic & intimate",
  "Warm & comforting",
  "Energetic & rebellious",
  "Mysterious & restrained",
  "Dark & dramatic",
];

const structures = [
  "Short chorus opening → intro → verse → pre-chorus → chorus → verse → chorus → bridge → final chorus → outro",
  "Intro → verse → chorus → verse → chorus → bridge → final chorus",
  "Verse → pre-chorus → chorus → verse → pre-chorus → chorus → bridge → final chorus",
  "Intro → verse → pre-chorus → chorus → verse → chorus → rap → final chorus",
  "Verse → chorus → verse → chorus → instrumental → bridge → final chorus",
  "Flexible — design for the story",
];

const selectClass =
  "w-full rounded-xl border border-[#DDE2D6] bg-[#FAFAF6] px-4 py-3 text-sm text-[#294B3C] outline-none focus:border-[#78A99B]";

const inputClass =
  "w-full rounded-xl border border-[#DDE2D6] bg-[#FAFAF6] px-4 py-3 text-sm text-[#294B3C] outline-none focus:border-[#78A99B]";

const labelClass =
  "mb-2 block text-sm font-medium text-[#416453]";

const sectionClass =
  "rounded-2xl border border-[#DDE2D6] bg-white p-6 sm:p-8";

export default function CreateSongPage() {
  const router = useRouter();

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // 01 — Project setup
  const [task, setTask] = useState("Create a completely new song");
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("HANA, MIYEON & JIWON");

  // 02 — Genre family and subgenre
  const [family, setFamily] = useState("Pop & Alternative");
  const [subgenre, setSubgenre] = useState("Sophisti-pop");
  const [era, setEra] = useState("Contemporary with vintage character");

  // 03 — Influences
  const [influences, setInfluences] = useState<string[]>([
    "Jazz harmony",
    "1980s analog synthesizers",
  ]);

  // 04 — Mood, energy and tempo
  const [mood, setMood] = useState("Witty & conversational");
  const [energy, setEnergy] = useState(
    "Dynamic with a stripped-back bridge"
  );
  const [bpm, setBpm] = useState("106–125 BPM");
  const [groove, setGroove] = useState("Laid-back syncopation");

  // 05 — Musical mechanics
  const [chords, setChords] = useState(
    "Rich extended chords and colorful harmony"
  );
  const [melody, setMelody] = useState(
    "Strong, memorable melodic hook"
  );
  const [bass, setBass] = useState("Melodic, warm bass line");
  const [drums, setDrums] = useState(
    "Organic drums with subtle syncopation"
  );

  // 06 — Instruments and production
  const [instrument, setInstrument] = useState("Rhodes / electric piano");
  const [texture, setTexture] = useState(
    "Clean, detailed and understated"
  );
  const [production, setProduction] = useState(
    "Contemporary organic studio recording"
  );
  const [exclude, setExclude] = useState(
    "Heavy synths, excessive strings, overdramatic production"
  );

  // 07 — Story and lyrical identity
  const [theme, setTheme] = useState(
    "An unusual or unexpected story"
  );
  const [story, setStory] = useState("");
  const [writing, setWriting] = useState(
    "Conversational storytelling"
  );
  const [vocabulary, setVocabulary] = useState(
    "C1 — sophisticated but conversational"
  );
  const [density, setDensity] = useState("Concise, memorable lyrics");
  const [chorus, setChorus] = useState(
    "Strong, memorable melodic hook"
  );

  // 08 — Language and vocal arrangement
  const [language, setLanguage] = useState(
    "English with natural Korean"
  );
  const [korean, setKorean] = useState(
    "Natural placement — no fixed percentage"
  );
  const [vocals, setVocals] = useState(
    "Distinctive individual voices with conversational exchanges"
  );
  const [backing, setBacking] = useState(
    "Spontaneous conversational replies"
  );
  const [french, setFrench] = useState("None");
  const [avoidWords, setAvoidWords] = useState(
    "Forced Korean insertions, recycled clichés"
  );

  // 09 — Structure and duration
  const [structure, setStructure] = useState(structures[0]);
  const [duration, setDuration] = useState("3:00–3:30");
  const [ending, setEnding] = useState(
    "Strong final chorus ending"
  );

  // 10 — References and instructions
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  // 11 — Deliverables and platform prompts
  const [deliver, setDeliver] = useState(
    "Full package: concept, blueprint, lyrics & both prompts"
  );
  const [sunoPrompt, setSunoPrompt] = useState("");
  const [insmeloPrompt, setInsmeloPrompt] = useState("");

  function toggleInfluence(value: string) {
    setInfluences((current) => {
      if (current.includes(value)) {
        return current.filter((item) => item !== value);
      }

      if (current.length >= 3) return current;

      return [...current, value];
    });
  }

  async function saveDraft(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!title.trim()) {
      setError("Please enter a working song title before saving.");
      return;
    }

    setSaving(true);

    const creationBrief = {
      task,
      title,
      artist,
      genre: {
        family,
        subgenre,
        era,
        influences,
      },
      mood,
      energy,
      bpm,
      groove,
      musicalMechanics: {
        chords,
        melody,
        bass,
        drums,
      },
      production: {
        instrument,
        texture,
        production,
        exclude,
      },
      story: {
        theme,
        scenario: story,
        writing,
        vocabulary,
        density,
        chorus,
      },
      vocals: {
        language,
        korean,
        configuration: vocals,
        backing,
        french,
        avoidWords,
      },
      structure: {
        arrangement: structure,
        duration,
        ending,
      },
      references: {
        reference,
        notes,
      },
      deliverables: {
        deliver,
        sunoPrompt,
        insmeloPrompt,
      },
      platforms: ["suno", "insmelo"],
    };

    try {
      const supabase = createClient();

      const numericBpm = bpm.match(/\d+/)?.[0];

      // Resolve the selected artist configuration into individual artist names.
      let artistNames: string[];

      if (artist === "HANA, MIYEON & JIWON") {
        artistNames = ["HANA", "MIYEON", "JIWON"];
      } else if (artist.endsWith(" solo")) {
        artistNames = [artist.replace(" solo", "")];
      } else {
        artistNames = artist.split(" and ");
      }

      // Look up the artist records before creating the song.
      const { data: artistData, error: artistError } = await supabase
        .from("artists")
        .select("id, name")
        .in("name", artistNames);

      if (artistError) throw artistError;

      const artistRows = artistData ?? [];
      const foundNames = new Set(artistRows.map((row) => row.name));
      const missingNames = artistNames.filter((name) => !foundNames.has(name));

      if (missingNames.length > 0) {
        throw new Error(
          `Could not find these artists in the artists table: ${missingNames.join(", " )}. Please check the artist names in Supabase.`
        );
      }

      // Create the song record.
      const { data: songData, error: saveError } = await supabase
        .from("songs")
        .insert({
          title: title.trim(),
          genre: subgenre,
          subgenre,
          bpm: numericBpm ? Number(numericBpm) : null,
          status: "concept",
          mood,
          energy,
          language,
          production_notes: [
            `Era: ${era}`,
            `Groove: ${groove}`,
            `Texture: ${texture}`,
            `Production: ${production}`,
            `Signature instrument: ${instrument}`,
            `Bass: ${bass}`,
            `Drums: ${drums}`,
            `Exclude: ${exclude}`,
            `Additional notes: ${notes}`,
          ].join("\n"),
          creation_brief: creationBrief,
        })
        .select("id")
        .single();

      if (saveError) throw saveError;

      // Create one relationship row for each selected artist.
      const artistLinks = artistRows.map((artistRow) => ({
        song_id: songData.id,
        artist_id: artistRow.id,
      }));

      const { error: linkError } = await supabase
        .from("song_artists")
        .insert(artistLinks);

      if (linkError) {
        // Best-effort cleanup if creating the artist relationships fails.
        const { error: cleanupError } = await supabase
          .from("songs")
          .delete()
          .eq("id", songData.id);

        if (cleanupError) {
          console.error("Could not remove the incomplete song:", cleanupError);
        }

        throw linkError;
      }

      setMessage("Your song draft and artist connections have been saved successfully.");
      router.push(`/manager/songs/${songData.id}`);
      router.refresh();
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Something went wrong while saving.";

      setError(errorMessage);
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F5F4EC] px-5 py-8 text-[#293B32] sm:px-8 lg:px-10">
      <div className="mx-auto max-w-5xl">

        <header className="mb-9">
          <button
            type="button"
            onClick={() => router.push("/songs")}
            className="text-xs font-medium text-[#789080] hover:text-[#294B3C]"
          >
            ← Back to Song Library
          </button>

          <p className="mt-7 text-xs tracking-[0.2em] text-[#89936B]">
            HANA · MIYEON · JIWON
          </p>

          <h1 className="mt-2 font-serif text-4xl text-[#294B3C] sm:text-5xl">
            Song Creation Studio
          </h1>

          <p className="mt-4 max-w-2xl text-sm leading-6 text-[#78847A]">
            Shape every detail of your next song, from its musical DNA
            and lyrical identity to production, vocal arrangement and
            AI music-generation prompts.
          </p>

          <div className="mt-6 rounded-2xl bg-[#E7E9DC] p-5">
            <p className="text-sm font-semibold text-[#294B3C]">
              Your creative workspace
            </p>
            <p className="mt-2 text-xs leading-6 text-[#64766A]">
              All eleven sections are available together. You can
              change any selection before saving your draft.
              Your Suno and InsMelo prompts are stored separately.
            </p>
          </div>
        </header>

        <form onSubmit={saveDraft} className="space-y-6">

          {/* 01 PROJECT SETUP */}
          <section className={sectionClass}>
            <SectionHeading number="01" title="Project Setup" />

            <div className="space-y-5">
              <Field label="What would you like to do?">
                <select className={selectClass} value={task}
                  onChange={(e) => setTask(e.target.value)}>
                  {[
                    "Create a completely new song",
                    "Develop three alternative concepts",
                    "Develop a song concept",
                    "Rewrite or improve existing lyrics",
                    "Continue an existing song",
                    "Create alternative musical arrangements",
                    "Create an InsMelo prompt only",
                    "Create a Suno prompt only",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Working song title">
                <input className={inputClass} value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter a working title..." required />
              </Field>

              <Field label="Artist / vocal configuration">
                <select className={selectClass} value={artist}
                  onChange={(e) => setArtist(e.target.value)}>
                  {artists.map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>
            </div>
          </section>

          {/* 02 GENRE */}
          <section className={sectionClass}>
            <SectionHeading number="02" title="Genre Family & Subgenre" />

            <div className="space-y-5">
              <Field label="Primary genre family">
                <select
                  className={selectClass}
                  value={family}
                  onChange={(e) => {
                    setFamily(e.target.value);
                    setSubgenre(genreFamilies[e.target.value][0]);
                  }}
                >
                  {Object.keys(genreFamilies).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>

              <Field label="Specific subgenre">
                <select className={selectClass} value={subgenre}
                  onChange={(e) => setSubgenre(e.target.value)}>
                  {genreFamilies[family].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>

              <Field label="Era / historical sound">
                <select className={selectClass} value={era}
                  onChange={(e) => setEra(e.target.value)}>
                  {[
                    "Contemporary with vintage character",
                    "Authentic 1950s–1960s style",
                    "1970s warm analog sound",
                    "1980s retro production",
                    "1990s–Y2K production",
                    "Modern minimalist production",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>
            </div>
          </section>

          {/* 03 INFLUENCES */}
          <section className={sectionClass}>
            <SectionHeading number="03" title="Influences & Hybridization" />

            <p className="mb-5 text-xs leading-6 text-[#78847A]">
              Select up to three influences. They should complement
              the primary genre rather than replace its identity.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              {influenceOptions.map((item) => (
                <label key={item}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#EEF0E9] bg-[#FAFAF6] p-3 text-sm hover:border-[#A9C9B9]">
                  <input
                    type="checkbox"
                    checked={influences.includes(item)}
                    disabled={!influences.includes(item) && influences.length >= 3}
                    onChange={() => toggleInfluence(item)}
                    className="h-4 w-4 accent-[#416B55]"
                  />
                  {item}
                </label>
              ))}
            </div>

            <p className="mt-4 text-xs font-medium text-[#527D70]">
              {influences.length} / 3 influences selected
            </p>
          </section>

          {/* 04 MOOD AND TEMPO */}
          <section className={sectionClass}>
            <SectionHeading number="04" title="Mood, Energy & Tempo" />

            <div className="space-y-5">
              <Field label="Emotional mood">
                <select className={selectClass} value={mood}
                  onChange={(e) => setMood(e.target.value)}>
                  {moods.map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Energy progression">
                <select className={selectClass} value={energy}
                  onChange={(e) => setEnergy(e.target.value)}>
                  {[
                    "Consistent laid-back energy",
                    "Playful throughout",
                    "Gentle build toward an uplifting chorus",
                    "Intimate verses, explosive chorus",
                    "Dynamic with a stripped-back bridge",
                    "Slow emotional build",
                    "Dreamy and floating throughout",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Tempo range">
                <select className={selectClass} value={bpm}
                  onChange={(e) => setBpm(e.target.value)}>
                  {[
                    "60–80 BPM",
                    "81–95 BPM",
                    "96–105 BPM",
                    "106–125 BPM",
                    "126–150 BPM",
                    "Flexible — choose what suits the song",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Groove and rhythmic character">
                <select className={selectClass} value={groove}
                  onChange={(e) => setGroove(e.target.value)}>
                  {[
                    "Laid-back syncopation",
                    "Loose swing",
                    "Straight pop pulse",
                    "Funky bass-driven pocket",
                    "Shuffling R&B rhythm",
                    "Three-beat waltz",
                    "Bossa-inspired guitar rhythm",
                    "Half-time hip-hop groove",
                    "Broken-beat syncopation",
                    "Four-on-the-floor dance pulse",
                    "Shuffle with triplet phrasing",
                    "Loose live-band groove",
                    "Dreamy floating rhythm",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>
            </div>
          </section>

          {/* 05 MUSICAL MECHANICS */}
          <section className={sectionClass}>
            <SectionHeading number="05" title="Harmony, Melody & Musical Mechanics" />

            <div className="space-y-5">
              <Field label="Harmonic language">
                <select className={selectClass} value={chords}
                  onChange={(e) => setChords(e.target.value)}>
                  {[
                    "Simple, direct pop chords",
                    "Rich extended chords and colorful harmony",
                    "Jazz seventh and ninth chords",
                    "Neo-soul voicings and harmonic movement",
                    "Vintage doo-wop progressions",
                    "Minor-key alternative harmony",
                    "Modal and ambiguous harmony",
                    "Blues-influenced changes",
                    "Warm major-key sophistication",
                    "Unexpected chord changes",
                    "Waltz-like harmonic movement",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Melodic and hook strategy">
                <select className={selectClass} value={melody}
                  onChange={(e) => setMelody(e.target.value)}>
                  {[
                    "Strong, memorable melodic hook",
                    "Four-line melodic chorus",
                    "Repetitive chant-style hook",
                    "Conversational and understated",
                    "Clever lyrical punchline",
                    "Call-and-response hook",
                    "Melodic rise with a powerful final note",
                    "Short recurring vocal motif",
                    "Jazz-influenced melodic phrasing",
                    "Rhythmic spoken-sung refrain",
                    "Unexpected melodic resolution",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Bass character">
                <select className={selectClass} value={bass}
                  onChange={(e) => setBass(e.target.value)}>
                  {[
                    "Melodic, warm bass line",
                    "Deep restrained synth bass",
                    "Syncopated funk bass",
                    "Walking upright bass",
                    "Round, elastic R&B bass",
                    "Simple supportive root notes",
                    "Bouncy disco bass",
                    "Subtle hip-hop bass",
                    "Mobile jazz-funk bass",
                    "Sparse bass with lots of space",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Drums and percussion">
                <select className={selectClass} value={drums}
                  onChange={(e) => setDrums(e.target.value)}>
                  {[
                    "Organic drums with subtle syncopation",
                    "Dry minimal kick and snare",
                    "Brushed jazz drums",
                    "Swinging vintage kit",
                    "Y2K programmed R&B drums",
                    "Boom-bap hip-hop drums",
                    "Live funk drum pocket",
                    "Disco-inspired steady pulse",
                    "Light bossa percussion",
                    "Sparse electronic percussion",
                    "Shuffling garage-style beat",
                    "Live drums with human timing",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>
            </div>
          </section>

          {/* 06 PRODUCTION */}
          <section className={sectionClass}>
            <SectionHeading number="06" title="Instrumentation & Production" />

            <div className="space-y-5">
              <Field label="Signature instrument">
                <select className={selectClass} value={instrument}
                  onChange={(e) => setInstrument(e.target.value)}>
                  {[
                    "Rhodes / electric piano",
                    "Acoustic guitar and fingerpicking",
                    "Muted electric guitar",
                    "Jazz piano and upright bass",
                    "Vintage analog synth and synth bass",
                    "Funk bass and tight rhythm guitar",
                    "Piano-led organic arrangement",
                    "Light accordion as an occasional accent",
                    "Sparse electronic drums and bass",
                    "Clean electric guitar",
                    "Wurlitzer electric piano",
                    "Marimba and light percussion",
                    "Organ and vintage keys",
                    "Layered acoustic guitars",
                    "Minimal guitar and voice",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Production texture">
                <select className={selectClass} value={texture}
                  onChange={(e) => setTexture(e.target.value)}>
                  {[
                    "Clean, detailed and understated",
                    "Warm vintage tape character",
                    "Dry, intimate and close-miked",
                    "Polished contemporary pop",
                    "Lo-fi and softly textured",
                    "Spacious and atmospheric",
                    "Raw live-band energy",
                    "Minimalist and rhythm-focused",
                    "Soft analog saturation",
                    "Bright, crisp and punchy",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Production style">
                <select className={selectClass} value={production}
                  onChange={(e) => setProduction(e.target.value)}>
                  {[
                    "Contemporary organic studio recording",
                    "Vintage tape recording aesthetic",
                    "Intimate bedroom recording",
                    "Live acoustic session",
                    "Polished radio-ready production",
                    "Cinematic studio production",
                    "Retro analog production",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Instruments / sounds to exclude">
                <textarea className={inputClass} rows={3}
                  value={exclude}
                  onChange={(e) => setExclude(e.target.value)} />
              </Field>
            </div>
          </section>

          {/* 07 STORY */}
          <section className={sectionClass}>
            <SectionHeading number="07" title="Story & Lyrical Identity" />

            <div className="space-y-5">
              <Field label="Central theme">
                <select className={selectClass} value={theme}
                  onChange={(e) => setTheme(e.target.value)}>
                  {[
                    "An unusual or unexpected story",
                    "Unexpected romance",
                    "Unrequited love",
                    "Playful flirting",
                    "A beautiful lie",
                    "A conversation with hidden meanings",
                    "Self-discovery",
                    "Heartbreak and healing",
                    "Friendship",
                    "Nostalgia",
                    "Personal ambition",
                    "Coming-of-age",
                    "Secret feelings",
                    "A misunderstanding with a twist",
                    "A disastrous night retold",
                    "A witty social situation",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Story / scenario">
                <textarea className={inputClass} rows={4}
                  value={story}
                  onChange={(e) => setStory(e.target.value)}
                  placeholder="Describe the situation, characters, hidden meaning, conflict or twist..." />
              </Field>

              <Field label="Lyric writing style">
                <select className={selectClass} value={writing}
                  onChange={(e) => setWriting(e.target.value)}>
                  {[
                    "Conversational storytelling",
                    "Witty with clever wordplay",
                    "Playful dialogue between singers",
                    "Poetic and metaphorical",
                    "Diary-like and intimate",
                    "Minimalist and emotionally direct",
                    "Sophisticated literary writing",
                    "Cinematic narrative",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Vocabulary level">
                <select className={selectClass} value={vocabulary}
                  onChange={(e) => setVocabulary(e.target.value)}>
                  {[
                    "B1–B2 — simple and natural",
                    "B2–C1 — expressive and varied",
                    "C1 — sophisticated but conversational",
                    "C1–C2 — poetic and nuanced",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Lyric density">
                <select className={selectClass} value={density}
                  onChange={(e) => setDensity(e.target.value)}>
                  {[
                    "Minimalist — lots of breathing space",
                    "Concise, memorable lyrics",
                    "Balanced storytelling",
                    "Rich storytelling with detailed verses",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Chorus preference">
                <select className={selectClass} value={chorus}
                  onChange={(e) => setChorus(e.target.value)}>
                  {[
                    "Strong, memorable melodic hook",
                    "Four-line repeated hook",
                    "Conversational and understated",
                    "Emotionally powerful",
                    "Clever lyrical punchline",
                    "Repetitive chant-style hook",
                    "Beautiful melodic refrain",
                    "Call-and-response hook",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>
            </div>
          </section>

          {/* 08 VOCALS */}
          <section className={sectionClass}>
            <SectionHeading number="08" title="Language & Vocal Arrangement" />

            <div className="mb-6 space-y-3">
              <SingerCard
                name="HANA"
                role="Lead / Storytelling"
                description="Warm, clear, elegant and intimate. Natural Korean vocal character."
              />
              <SingerCard
                name="MIYEON"
                role="Hook / Power Vocal"
                description="Bright, expressive and commanding. Strong melodic hooks."
              />
              <SingerCard
                name="JIWON"
                role="Low / Rhythmic Vocal"
                description="Cool, slightly husky lower register with relaxed rhythmic delivery."
              />
            </div>

            <div className="space-y-5">
              <Field label="Primary language">
                <select className={selectClass} value={language}
                  onChange={(e) => setLanguage(e.target.value)}>
                  {[
                    "100% English",
                    "English with natural Korean",
                    "Korean-English 50/50",
                    "Korean-led bilingual lyrics",
                    "English with Vietnamese elements",
                    "English with French elements",
                    "Multilingual",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Korean proportion">
                <select className={selectClass} value={korean}
                  onChange={(e) => setKorean(e.target.value)}>
                  {[
                    "No Korean",
                    "Approximately 10% Korean",
                    "Approximately 20% Korean",
                    "Approximately 30% Korean",
                    "Approximately 50% Korean",
                    "Natural placement — no fixed percentage",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Vocal arrangement">
                <select className={selectClass} value={vocals}
                  onChange={(e) => setVocals(e.target.value)}>
                  {[
                    "Distinctive individual voices with conversational exchanges",
                    "HANA leads, MIYEON lifts the chorus, JIWON adds rhythmic contrast",
                    "Equal vocal distribution",
                    "Melodic trio harmonies",
                    "Alternating solo lines and group hooks",
                    "Playful dialogue with overlapping lines",
                    "Minimalist individual vocals",
                    "Layered vocal textures",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Backing vocals and ad-libs">
                <select className={selectClass} value={backing}
                  onChange={(e) => setBacking(e.target.value)}>
                  {[
                    "Spontaneous conversational replies",
                    "Soft harmonies",
                    "Whispered ad-libs",
                    "Overlapping dialogue",
                    "Call-and-response",
                    "Layered vocal textures",
                    "Vintage close harmonies",
                    "A combination of these",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="French backing vocals">
                <select className={selectClass} value={french}
                  onChange={(e) => setFrench(e.target.value)}>
                  {[
                    "None",
                    "A few natural French ad-libs",
                    "French backing replies throughout",
                    "French phrases in chorus",
                    "French bridge or outro",
                    "French-English bilingual hook",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Words and expressions to avoid">
                <textarea className={inputClass} rows={3}
                  value={avoidWords}
                  onChange={(e) => setAvoidWords(e.target.value)} />
              </Field>
            </div>
          </section>

          {/* 09 STRUCTURE */}
          <section className={sectionClass}>
            <SectionHeading number="09" title="Song Structure & Duration" />

            <div className="space-y-5">
              <Field label="Preferred song structure">
                <select className={selectClass} value={structure}
                  onChange={(e) => setStructure(e.target.value)}>
                  {structures.map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Target duration">
                <select className={selectClass} value={duration}
                  onChange={(e) => setDuration(e.target.value)}>
                  {[
                    "Under 2:30",
                    "2:30–2:45",
                    "2:45–3:00",
                    "3:00–3:30",
                    "3:30–4:00",
                    "4:00+",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <Field label="Ending">
                <select className={selectClass} value={ending}
                  onChange={(e) => setEnding(e.target.value)}>
                  {[
                    "Strong final chorus ending",
                    "Soft instrumental fade-out",
                    "Final vocal line with signature instrument",
                    "Spoken or whispered outro",
                    "Short instrumental tag",
                    "Abrupt unexpected ending",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>
            </div>
          </section>

          {/* 10 REFERENCES */}
          <section className={sectionClass}>
            <SectionHeading number="10" title="References & Special Instructions" />

            <div className="space-y-5">
              <Field label="Reference track, artist or musical inspiration">
                <input className={inputClass}
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Optional musical references..." />
              </Field>

              <Field label="Additional creative instructions">
                <textarea className={inputClass} rows={5}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Specific chord ideas, transitions, vocal handoffs, arrangement restrictions or production details..." />
              </Field>
            </div>
          </section>

          {/* 11 DELIVERABLES */}
          <section className={sectionClass}>
            <SectionHeading number="11" title="Deliverables & AI Prompts" />

            <div className="space-y-5">
              <Field label="What should this project deliver?">
                <select className={selectClass} value={deliver}
                  onChange={(e) => setDeliver(e.target.value)}>
                  {[
                    "Concept only",
                    "Detailed song blueprint",
                    "Full lyrics only",
                    "Full package: concept, blueprint, lyrics & both prompts",
                    "Full package: concept, blueprint, lyrics & InsMelo prompt",
                    "Full package: concept, blueprint, lyrics & Suno prompt",
                    "Lyrics + chord progression + both prompts",
                    "Three alternative concepts before writing",
                    "Suno prompt only",
                    "InsMelo prompt only",
                  ].map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>

              <div className="rounded-2xl border border-[#DDE2D6] bg-[#FAFAF6] p-5">
                <h3 className="font-semibold text-[#294B3C]">
                  Suno music-generation prompt
                </h3>
                <p className="mt-1 text-xs text-[#78847A]">
                  Keep your Suno prompt separate from the InsMelo version.
                </p>
                <textarea
                  className={`${inputClass} mt-4`}
                  rows={4}
                  value={sunoPrompt}
                  onChange={(e) => setSunoPrompt(e.target.value)}
                  placeholder="Your Suno-ready style prompt will be stored here..."
                />
              </div>

              <div className="rounded-2xl border border-[#DDE2D6] bg-[#FAFAF6] p-5">
                <h3 className="font-semibold text-[#294B3C]">
                  InsMelo music-generation prompt
                </h3>
                <p className="mt-1 text-xs text-[#78847A]">
                  Store your InsMelo-ready prompt independently.
                </p>
                <textarea
                  className={`${inputClass} mt-4`}
                  rows={4}
                  value={insmeloPrompt}
                  onChange={(e) => setInsmeloPrompt(e.target.value)}
                  placeholder="Your InsMelo-ready style prompt will be stored here..."
                />
              </div>
            </div>
          </section>

          {/* SUMMARY */}
          <section className="rounded-2xl border border-[#C8D9C4] bg-[#E7E9DC] p-6 sm:p-8">
            <p className="text-xs font-semibold tracking-[0.18em] text-[#789080]">
              PROJECT SUMMARY
            </p>

            <h2 className="mt-3 font-serif text-2xl text-[#294B3C]">
              {title || "Untitled Song"}
            </h2>

            <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              <Summary label="Artist" value={artist} />
              <Summary label="Genre" value={subgenre} />
              <Summary label="Mood" value={mood} />
              <Summary label="Tempo" value={bpm} />
              <Summary label="Groove" value={groove} />
              <Summary label="Influences" value={influences.join(", ") || "None"} />
              <Summary label="Duration" value={duration} />
              <Summary label="Language" value={language} />
            </div>
          </section>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {message && (
            <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              {message}
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => router.push("/manager/songs")}
              className="rounded-xl border border-[#DDE2D6] bg-white px-6 py-3 text-sm font-medium text-[#416453] hover:bg-[#F5F4EC]"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#294B3C] px-8 py-3 text-sm font-medium text-white transition hover:bg-[#416453] disabled:opacity-60"
            >
              {saving ? "Saving your song..." : "Save Song Draft"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

function SectionHeading({
  number,
  title,
}: {
  number: string;
  title: string;
}) {
  return (
    <div className="mb-7 flex items-center gap-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E7E9DC] text-sm font-semibold text-[#527D70]">
        {number}
      </div>
      <h2 className="font-serif text-2xl text-[#294B3C]">
        {title}
      </h2>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className={labelClass}>{label}</label>
      {children}
    </div>
  );
}

function SingerCard({
  name,
  role,
  description,
}: {
  name: string;
  role: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-[#DDE2D6] bg-[#FAFAF6] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-[#294B3C]">{name}</h3>
        <span className="rounded-full bg-[#E7E9DC] px-3 py-1 text-[10px] font-medium text-[#527D70]">
          {role}
        </span>
      </div>
      <p className="mt-2 text-xs leading-5 text-[#78847A]">
        {description}
      </p>
    </div>
  );
}

function Summary({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="text-[10px] font-semibold tracking-wider text-[#89936B]">
        {label.toUpperCase()}
      </p>
      <p className="mt-1 text-sm text-[#294B3C]">{value}</p>
    </div>
  );
}
