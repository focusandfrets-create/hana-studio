"use client";

import { ChangeEvent, useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase-browser";

type ArtworkCollection = {
  id: string;
  name: string;
  description: string | null;
  sort_order: number;
  created_at: string;
};

type Artwork = {
  id: string;
  collection_id: string | null;
  title: string;
  description: string | null;
  image_path: string;
  tags: string[];
  created_at: string;
  imageUrl?: string;
};

const inputClass =
  "w-full rounded-xl border border-[#dce7df] bg-white px-4 py-3 text-sm text-[#203b30] outline-none transition focus:border-[#608b70]";
const labelClass = "mb-2 block text-sm font-medium text-[#496454]";

const suggestedCollections = [
  {
    name: "Retro & Synth-pop",
    description: "Neon moods, retro colours and analog-inspired artwork.",
  },
  {
    name: "Dreamy & Indie",
    description: "Soft atmospheres, intimate imagery and indie-pop worlds.",
  },
  {
    name: "Jazz & Vintage",
    description: "Classic styling, warm tones and timeless visual references.",
  },
  {
    name: "K-pop & Contemporary",
    description: "Polished concepts, modern portraits and pop campaign visuals.",
  },
];

export default function ArtworkLibraryPage() {
  const supabase = useMemo(() => createClient(), []);

  const [collections, setCollections] = useState<ArtworkCollection[]>([]);
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingCollection, setSavingCollection] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [activeCollection, setActiveCollection] = useState<string | null>(null);
  const [showCollectionForm, setShowCollectionForm] = useState(false);
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [collectionName, setCollectionName] = useState("");
  const [collectionDescription, setCollectionDescription] = useState("");
  const [artworkTitle, setArtworkTitle] = useState("");
  const [artworkDescription, setArtworkDescription] = useState("");
  const [artworkCollection, setArtworkCollection] = useState("");
  const [artworkTags, setArtworkTags] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [editingArtwork, setEditingArtwork] = useState<Artwork | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCollection, setEditCollection] = useState("");
  const [editTags, setEditTags] = useState("");
  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const [savingArtwork, setSavingArtwork] = useState(false);
  const [deletingArtworkId, setDeletingArtworkId] = useState<string | null>(null);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    setMessage("");

    const [
      { data: collectionData, error: collectionError },
      { data: artworkData, error: artworkError },
    ] = await Promise.all([
      supabase
        .from("artwork_collections")
        .select("id, name, description, sort_order, created_at")
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("artworks")
        .select("id, collection_id, title, description, image_path, tags, created_at")
        .order("created_at", { ascending: false }),
    ]);

    if (collectionError || artworkError) {
      console.error("Artwork Library load error:", collectionError || artworkError);
      setMessage(
        `The Artwork Library could not be loaded: ${
          collectionError?.message || artworkError?.message
        }`
      );
      setLoading(false);
      return;
    }

    const collectionRows = (collectionData ?? []) as ArtworkCollection[];
    const artworkRows = (artworkData ?? []) as Artwork[];

    const artworkWithUrls = await Promise.all(
      artworkRows.map(async (artwork) => {
        const { data, error } = await supabase.storage
          .from("artwork")
          .createSignedUrl(artwork.image_path, 60 * 60);

        if (error) {
          console.error("Artwork image URL error:", error);
          return artwork;
        }

        return { ...artwork, imageUrl: data.signedUrl };
      })
    );

    setCollections(collectionRows);
    setArtworks(artworkWithUrls);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const visibleArtworks = activeCollection
    ? artworks.filter((artwork) => artwork.collection_id === activeCollection)
    : artworks;

  const activeCollectionName = activeCollection
    ? collections.find((collection) => collection.id === activeCollection)?.name ??
      "Collection"
    : "All Artwork";

  async function createCollection() {
    const name = collectionName.trim();
    if (!name) {
      setMessage("Please enter a collection name.");
      return;
    }

    setSavingCollection(true);
    setMessage("");

    const { error } = await supabase.from("artwork_collections").insert({
      name,
      description: collectionDescription.trim() || null,
      sort_order: collections.length,
    });

    if (error) {
      console.error("Create collection error:", error);
      setMessage(`Could not create the collection: ${error.message}`);
      setSavingCollection(false);
      return;
    }

    setCollectionName("");
    setCollectionDescription("");
    setShowCollectionForm(false);
    setMessage("Collection created successfully.");
    await loadLibrary();
    setSavingCollection(false);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    if (file && !artworkTitle.trim()) {
      setArtworkTitle(file.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " "));
    }
  }

  async function uploadArtwork() {
    if (!selectedFile) {
      setMessage("Please choose an image file to upload.");
      return;
    }
    if (!selectedFile.type.startsWith("image/")) {
      setMessage("Please choose an image file.");
      return;
    }
    if (!artworkTitle.trim()) {
      setMessage("Please enter an artwork title.");
      return;
    }
    if (selectedFile.size > 20 * 1024 * 1024) {
      setMessage("This image is larger than 20 MB. Please choose a smaller file.");
      return;
    }

    setUploading(true);
    setMessage("");

    const safeFileName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `library/${Date.now()}-${safeFileName}`;

    const { error: uploadError } = await supabase.storage
      .from("artwork")
      .upload(storagePath, selectedFile, {
        cacheControl: "3600",
        upsert: false,
        contentType: selectedFile.type,
      });

    if (uploadError) {
      console.error("Artwork upload error:", uploadError);
      setMessage(`Image upload failed: ${uploadError.message}`);
      setUploading(false);
      return;
    }

    const tags = artworkTags
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);

    const { error: insertError } = await supabase.from("artworks").insert({
      collection_id: artworkCollection || null,
      title: artworkTitle.trim(),
      description: artworkDescription.trim() || null,
      image_path: storagePath,
      tags,
    });

    if (insertError) {
      console.error("Artwork record error:", insertError);
      await supabase.storage.from("artwork").remove([storagePath]);
      setMessage(`The image uploaded, but its record could not be saved: ${insertError.message}`);
      setUploading(false);
      return;
    }

    setArtworkTitle("");
    setArtworkDescription("");
    setArtworkCollection("");
    setArtworkTags("");
    setSelectedFile(null);
    setShowUploadForm(false);
    setMessage("Artwork added to your library.");
    await loadLibrary();
    setUploading(false);
  }

  function startEditingArtwork(artwork: Artwork) {
    setEditingArtwork(artwork);
    setEditTitle(artwork.title);
    setEditDescription(artwork.description ?? "");
    setEditCollection(artwork.collection_id ?? "");
    setEditTags((artwork.tags ?? []).join(", "));
    setReplacementFile(null);
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveArtworkChanges() {
    if (!editingArtwork) return;

    const title = editTitle.trim();
    if (!title) {
      setMessage("Please enter an artwork title.");
      return;
    }

    if (replacementFile && !replacementFile.type.startsWith("image/")) {
      setMessage("Please choose an image file.");
      return;
    }

    if (replacementFile && replacementFile.size > 20 * 1024 * 1024) {
      setMessage("This image is larger than 20 MB. Please choose a smaller file.");
      return;
    }

    setSavingArtwork(true);
    setMessage("");

    let newStoragePath: string | null = null;

    if (replacementFile) {
      const safeFileName = replacementFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      newStoragePath = `library/${Date.now()}-${safeFileName}`;

      const { error: uploadError } = await supabase.storage
        .from("artwork")
        .upload(newStoragePath, replacementFile, {
          cacheControl: "3600",
          upsert: false,
          contentType: replacementFile.type,
        });

      if (uploadError) {
        console.error("Artwork replacement upload error:", uploadError);
        setMessage(`Could not upload the replacement image: ${uploadError.message}`);
        setSavingArtwork(false);
        return;
      }
    }

    const tags = editTags
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);

    const updates: {
      title: string;
      description: string | null;
      collection_id: string | null;
      tags: string[];
      image_path?: string;
    } = {
      title,
      description: editDescription.trim() || null,
      collection_id: editCollection || null,
      tags,
    };

    if (newStoragePath) updates.image_path = newStoragePath;

    const { error: updateError } = await supabase
      .from("artworks")
      .update(updates)
      .eq("id", editingArtwork.id);

    if (updateError) {
      console.error("Artwork update error:", updateError);

      if (newStoragePath) {
        await supabase.storage.from("artwork").remove([newStoragePath]);
      }

      setMessage(`Could not save artwork changes: ${updateError.message}`);
      setSavingArtwork(false);
      return;
    }

    setEditingArtwork(null);
    setReplacementFile(null);
    setMessage(
      replacementFile
        ? "Artwork details and image updated successfully."
        : "Artwork details updated successfully."
    );
    await loadLibrary();
    setSavingArtwork(false);
  }

  async function deleteArtwork(artwork: Artwork) {
    const confirmed = window.confirm(
      `Delete “${artwork.title}” from your Artwork Library? This cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingArtworkId(artwork.id);
    setMessage("");

    // Do not remove artwork that is still assigned to a song.
    const { data: linkedSongs, error: songCheckError } = await supabase
      .from("songs")
      .select("id, title")
      .eq("artwork_id", artwork.id)
      .limit(5);

    if (songCheckError) {
      console.error("Artwork usage check failed:", songCheckError);
      setMessage(`Could not check whether this artwork is in use: ${songCheckError.message}`);
      setDeletingArtworkId(null);
      return;
    }

    if (linkedSongs && linkedSongs.length > 0) {
      const songNames = linkedSongs.map((song) => song.title).join(", ");
      setMessage(
        `This artwork is still assigned to ${songNames}${linkedSongs.length === 5 ? " and possibly other songs" : ""}. Change or remove those song links before deleting it.`
      );
      setDeletingArtworkId(null);
      return;
    }

    // Also protect release drafts that still point to this private artwork path.
    const { data: linkedReleases, error: releaseCheckError } = await supabase
      .from("published_releases")
      .select("id, title")
      .eq("artwork_path", artwork.image_path)
      .limit(5);

    if (releaseCheckError) {
      console.error("Artwork release usage check failed:", releaseCheckError);
      setMessage(`Could not check whether a release uses this artwork: ${releaseCheckError.message}`);
      setDeletingArtworkId(null);
      return;
    }

    if (linkedReleases && linkedReleases.length > 0) {
      const releaseNames = linkedReleases.map((release) => release.title).join(", ");
      setMessage(
        `This artwork is still used by ${releaseNames}. Update those releases before deleting it.`
      );
      setDeletingArtworkId(null);
      return;
    }

    const { error: deleteRecordError } = await supabase
      .from("artworks")
      .delete()
      .eq("id", artwork.id);

    if (deleteRecordError) {
      console.error("Artwork record deletion failed:", deleteRecordError);
      setMessage(`Could not delete this artwork: ${deleteRecordError.message}`);
      setDeletingArtworkId(null);
      return;
    }

    // The database record is now gone. Remove the private storage object too.
    const { error: storageDeleteError } = await supabase.storage
      .from("artwork")
      .remove([artwork.image_path]);

    if (storageDeleteError) {
      console.error("Artwork storage cleanup failed:", storageDeleteError);
      setMessage(
        `The artwork record was deleted, but its stored image could not be removed: ${storageDeleteError.message}`
      );
    } else {
      setMessage("Artwork deleted successfully.");
    }

    if (editingArtwork?.id === artwork.id) {
      setEditingArtwork(null);
      setReplacementFile(null);
    }

    await loadLibrary();
    setDeletingArtworkId(null);
  }

  function openCollection(collectionId: string | null) {
    setActiveCollection(collectionId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <main className="min-h-screen bg-[#f5f8f4] px-5 py-8 text-[#203b30] md:px-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-9">
          <a
            href="/manager"
            className="mb-5 inline-flex text-sm text-[#64816d] transition hover:text-[#315d48]"
          >
            ← Back to Dashboard
          </a>

          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#829787]">
                HANA STUDIO / CREATIVE ARCHIVE
              </p>
              <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
                Artwork Library
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#789080]">
                A home for the visual identity of HANA, MIYEON &amp; JIWON. Keep
                covers, portraits and creative concepts organized in one place.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowCollectionForm((value) => !value);
                  setShowUploadForm(false);
                }}
                className="rounded-xl border border-[#cbdccf] bg-white px-5 py-3 text-sm font-medium text-[#496454] transition hover:bg-[#eef5ef]"
              >
                + New Collection
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowUploadForm((value) => !value);
                  setShowCollectionForm(false);
                }}
                className="rounded-xl bg-[#315d48] px-5 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#244b39]"
              >
                + Add Artwork
              </button>
            </div>
          </div>
        </header>

        {message && (
          <div className="mb-6 rounded-xl border border-[#dce7df] bg-[#eaf2eb] px-4 py-3 text-sm text-[#315d48]">
            {message}
          </div>
        )}

        {editingArtwork && (
          <section className="mb-7 rounded-2xl border border-[#cbdccf] bg-white p-6 shadow-sm md:p-7">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#829787]">
                  EDIT VISUAL ARCHIVE
                </p>
                <h2 className="mt-1 text-xl font-semibold text-[#315d48]">
                  Edit artwork
                </h2>
                <p className="mt-1 text-sm text-[#829787]">
                  Update its details or replace the image. Existing song links remain connected.
                </p>
              </div>
              {editingArtwork.imageUrl && (
                <img
                  src={editingArtwork.imageUrl}
                  alt={editingArtwork.title}
                  className="h-20 w-20 rounded-xl border border-[#e1eae2] object-cover"
                />
              )}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>Artwork title</label>
                <input
                  className={inputClass}
                  value={editTitle}
                  onChange={(event) => setEditTitle(event.target.value)}
                  placeholder="Artwork title"
                />
              </div>
              <div>
                <label className={labelClass}>Collection</label>
                <select
                  className={inputClass}
                  value={editCollection}
                  onChange={(event) => setEditCollection(event.target.value)}
                >
                  <option value="">No collection / Standalone</option>
                  {collections.map((collection) => (
                    <option key={collection.id} value={collection.id}>
                      {collection.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Description</label>
                <textarea
                  className={inputClass}
                  rows={3}
                  value={editDescription}
                  onChange={(event) => setEditDescription(event.target.value)}
                  placeholder="Describe the artwork..."
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Tags</label>
                <input
                  className={inputClass}
                  value={editTags}
                  onChange={(event) => setEditTags(event.target.value)}
                  placeholder="Separate tags with commas"
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Replace image (optional)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => setReplacementFile(event.target.files?.[0] ?? null)}
                  className="block w-full rounded-xl border border-dashed border-[#b9cdbd] bg-[#f7faf6] px-4 py-3 text-sm text-[#496454] file:mr-4 file:rounded-lg file:border-0 file:bg-[#e5eee6] file:px-3 file:py-2 file:text-sm file:font-medium file:text-[#315d48]"
                />
                <p className="mt-1 text-xs text-[#91a497]">
                  Leave this empty to keep the current image. Maximum 20 MB.
                </p>
                {replacementFile && (
                  <p className="mt-2 text-xs text-[#315d48]">
                    Selected: {replacementFile.name}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void saveArtworkChanges()}
                disabled={savingArtwork}
                className="rounded-xl bg-[#315d48] px-5 py-3 text-sm font-medium text-white disabled:opacity-60"
              >
                {savingArtwork ? "Saving..." : "Save Changes"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingArtwork(null);
                  setReplacementFile(null);
                }}
                disabled={savingArtwork}
                className="rounded-xl border border-[#dce7df] px-5 py-3 text-sm text-[#607968] disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </section>
        )}

        {showCollectionForm && (
          <section className="mb-7 rounded-2xl border border-[#e1eae2] bg-white p-6 shadow-sm md:p-7">
            <div className="mb-5">
              <h2 className="text-lg font-semibold">Create a collection</h2>
              <p className="mt-1 text-sm text-[#829787]">
                Group artwork by sound, visual direction or project.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>Collection name</label>
                <input
                  className={inputClass}
                  value={collectionName}
                  onChange={(event) => setCollectionName(event.target.value)}
                  placeholder="e.g. Retro & Synth-pop"
                />
              </div>
              <div>
                <label className={labelClass}>Description (optional)</label>
                <input
                  className={inputClass}
                  value={collectionDescription}
                  onChange={(event) => setCollectionDescription(event.target.value)}
                  placeholder="What kind of artwork belongs here?"
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void createCollection()}
                disabled={savingCollection}
                className="rounded-xl bg-[#315d48] px-5 py-3 text-sm font-medium text-white disabled:opacity-60"
              >
                {savingCollection ? "Creating..." : "Create Collection"}
              </button>
              <button
                type="button"
                onClick={() => setShowCollectionForm(false)}
                className="rounded-xl border border-[#dce7df] px-5 py-3 text-sm text-[#607968]"
              >
                Cancel
              </button>
            </div>

            {collections.length === 0 && (
              <div className="mt-6 border-t border-[#edf2ed] pt-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#829787]">
                  Suggested starting points
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {suggestedCollections.map((suggestion) => (
                    <button
                      key={suggestion.name}
                      type="button"
                      onClick={() => {
                        setCollectionName(suggestion.name);
                        setCollectionDescription(suggestion.description);
                      }}
                      className="rounded-xl border border-[#e1eae2] p-3 text-left transition hover:bg-[#f7faf6]"
                    >
                      <span className="block text-sm font-medium text-[#315d48]">
                        {suggestion.name}
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-[#829787]">
                        {suggestion.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {showUploadForm && (
          <section className="mb-7 rounded-2xl border border-[#e1eae2] bg-white p-6 shadow-sm md:p-7">
            <div className="mb-5">
              <h2 className="text-lg font-semibold">Add artwork to the library</h2>
              <p className="mt-1 text-sm text-[#829787]">
                Upload once, then organize and reuse the artwork across your song projects.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className={labelClass}>Artwork title</label>
                <input
                  className={inputClass}
                  value={artworkTitle}
                  onChange={(event) => setArtworkTitle(event.target.value)}
                  placeholder="e.g. Past Curfew — Single Cover"
                />
              </div>
              <div>
                <label className={labelClass}>Collection</label>
                <select
                  className={inputClass}
                  value={artworkCollection}
                  onChange={(event) => setArtworkCollection(event.target.value)}
                >
                  <option value="">No collection / Standalone</option>
                  {collections.map((collection) => (
                    <option key={collection.id} value={collection.id}>
                      {collection.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Description (optional)</label>
                <textarea
                  className={inputClass}
                  rows={3}
                  value={artworkDescription}
                  onChange={(event) => setArtworkDescription(event.target.value)}
                  placeholder="Describe the concept, visual direction or intended use..."
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Tags (optional)</label>
                <input
                  className={inputClass}
                  value={artworkTags}
                  onChange={(event) => setArtworkTags(event.target.value)}
                  placeholder="single cover, HANA, synth-pop, blue (separate with commas)"
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Image file</label>
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#b9cdbd] bg-[#f7faf6] px-5 py-8 text-center transition hover:border-[#608b70]">
                  <span className="mb-2 text-2xl text-[#527d70]">↑</span>
                  <span className="text-sm font-semibold text-[#315d48]">
                    {selectedFile ? selectedFile.name : "Choose an image"}
                  </span>
                  <span className="mt-1 text-xs text-[#91a497]">
                    PNG, JPG, WEBP and other image formats · Maximum 20 MB
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={handleFileChange}
                  />
                </label>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void uploadArtwork()}
                disabled={uploading}
                className="rounded-xl bg-[#315d48] px-5 py-3 text-sm font-medium text-white disabled:opacity-60"
              >
                {uploading ? "Uploading..." : "Upload Artwork"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowUploadForm(false);
                  setSelectedFile(null);
                }}
                className="rounded-xl border border-[#dce7df] px-5 py-3 text-sm text-[#607968]"
              >
                Cancel
              </button>
            </div>
          </section>
        )}

        <section className="mb-9 grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-2xl border border-[#e1eae2] bg-white p-5">
            <p className="text-xs text-[#829787]">Total artwork</p>
            <p className="mt-2 text-2xl font-semibold text-[#315d48]">{artworks.length}</p>
          </div>
          <div className="rounded-2xl border border-[#e1eae2] bg-white p-5">
            <p className="text-xs text-[#829787]">Collections</p>
            <p className="mt-2 text-2xl font-semibold text-[#315d48]">{collections.length}</p>
          </div>
          <div className="rounded-2xl border border-[#e1eae2] bg-white p-5">
            <p className="text-xs text-[#829787]">Standalone pieces</p>
            <p className="mt-2 text-2xl font-semibold text-[#315d48]">
              {artworks.filter((artwork) => !artwork.collection_id).length}
            </p>
          </div>
          <div className="rounded-2xl border border-[#e1eae2] bg-white p-5">
            <p className="text-xs text-[#829787]">Recently added</p>
            <p className="mt-2 text-2xl font-semibold text-[#315d48]">
              {artworks.filter((artwork) => {
                const created = new Date(artwork.created_at).getTime();
                return Date.now() - created < 30 * 24 * 60 * 60 * 1000;
              }).length}
            </p>
          </div>
        </section>

        <section className="mb-10">
          <div className="mb-5 flex items-end justify-between gap-3">
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#829787]">
                ORGANIZE YOUR VISUAL WORLD
              </p>
              <h2 className="text-xl font-semibold">Collections</h2>
            </div>
            <button
              type="button"
              onClick={() => openCollection(null)}
              className={`text-sm font-medium ${
                activeCollection === null ? "text-[#315d48]" : "text-[#829787] hover:text-[#315d48]"
              }`}
            >
              View all artwork
            </button>
          </div>

          {loading ? (
            <p className="py-8 text-sm text-[#829787]">Loading your collections...</p>
          ) : collections.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#cbdccf] bg-white px-6 py-10 text-center">
              <p className="text-base font-medium text-[#496454]">Your visual archive starts here</p>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#829787]">
                Create your first collection to group artwork by musical direction, artist or project.
                You can also upload standalone artwork without assigning it to a collection.
              </p>
              <button
                type="button"
                onClick={() => setShowCollectionForm(true)}
                className="mt-5 rounded-xl bg-[#315d48] px-5 py-3 text-sm font-medium text-white"
              >
                Create your first collection
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {collections.map((collection, index) => {
                const count = artworks.filter(
                  (artwork) => artwork.collection_id === collection.id
                ).length;
                const cover = artworks.find(
                  (artwork) =>
                    artwork.collection_id === collection.id && artwork.imageUrl
                );

                return (
                  <button
                    key={collection.id}
                    type="button"
                    onClick={() => openCollection(collection.id)}
                    className={`group overflow-hidden rounded-2xl border bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                      activeCollection === collection.id
                        ? "border-[#789b82] ring-2 ring-[#dce9dd]"
                        : "border-[#e1eae2]"
                    }`}
                  >
                    <div className="relative aspect-[16/10] overflow-hidden bg-[#eaf1eb]">
                      {cover?.imageUrl ? (
                        <img
                          src={cover.imageUrl}
                          alt={cover.title}
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center bg-gradient-to-br from-[#e7efe7] to-[#d7e4d9]">
                          <span className="text-4xl text-[#91a997]">✳</span>
                        </div>
                      )}
                      <span className="absolute bottom-3 right-3 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-[#496454]">
                        {count} {count === 1 ? "piece" : "pieces"}
                      </span>
                    </div>
                    <div className="p-4">
                      <h3 className="font-semibold text-[#315d48]">{collection.name}</h3>
                      <p className="mt-1 min-h-10 text-xs leading-5 text-[#829787]">
                        {collection.description || "A collection in your creative archive."}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="border-t border-[#dce7df] pt-8">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#829787]">
                VISUAL ARCHIVE
              </p>
              <h2 className="text-xl font-semibold">{activeCollectionName}</h2>
              <p className="mt-1 text-sm text-[#829787]">
                {visibleArtworks.length} {visibleArtworks.length === 1 ? "artwork" : "artworks"}
              </p>
            </div>
            {activeCollection && (
              <button
                type="button"
                onClick={() => openCollection(null)}
                className="text-sm font-medium text-[#64816d] hover:text-[#315d48]"
              >
                ← Back to all artwork
              </button>
            )}
          </div>

          {loading ? (
            <p className="py-8 text-sm text-[#829787]">Loading artwork...</p>
          ) : visibleArtworks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#cbdccf] bg-white px-6 py-12 text-center">
              <div className="text-3xl text-[#91a497]">▧</div>
              <p className="mt-3 text-sm font-medium text-[#496454]">
                No artwork in this view yet
              </p>
              <p className="mt-1 text-xs text-[#91a497]">
                Upload a cover, portrait or visual concept to get started.
              </p>
              <button
                type="button"
                onClick={() => setShowUploadForm(true)}
                className="mt-5 rounded-xl bg-[#315d48] px-5 py-3 text-sm font-medium text-white"
              >
                Add Artwork
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {visibleArtworks.map((artwork) => (
                <article
                  key={artwork.id}
                  className="overflow-hidden rounded-2xl border border-[#e1eae2] bg-white shadow-sm"
                >
                  <div className="aspect-square bg-[#eaf1eb]">
                    {artwork.imageUrl ? (
                      <img
                        src={artwork.imageUrl}
                        alt={artwork.title}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-[#829787]">
                        Preview unavailable
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <h3 className="line-clamp-2 text-sm font-semibold text-[#315d48]">
                      {artwork.title}
                    </h3>
                    {artwork.description && (
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#829787]">
                        {artwork.description}
                      </p>
                    )}
                    {artwork.tags?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {artwork.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-[#eef4ee] px-2 py-1 text-[10px] text-[#64816d]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => startEditingArtwork(artwork)}
                        className="inline-flex w-full items-center justify-center rounded-lg border border-[#cbdccf] px-3 py-2 text-xs font-medium text-[#315d48] transition hover:bg-[#eef5ef]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteArtwork(artwork)}
                        disabled={deletingArtworkId === artwork.id}
                        className="inline-flex w-full items-center justify-center rounded-lg border border-[#e7c9c2] px-3 py-2 text-xs font-medium text-[#a34f43] transition hover:bg-[#fbefec] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {deletingArtworkId === artwork.id ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
