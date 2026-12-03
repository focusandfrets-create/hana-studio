"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase-browser";

type ArtistPhoto = {
  id: string;
  url: string;
  caption: string;
};

type DiscographyItem = {
  id: string;
  title: string;
  genre: string;
  bpm: string;
  status: string;
};

type Artist = {
  id: string;
  name: string;
  artistType: string;
  role: string;
  description: string;
  biography: string;
  genres: string[];
  vocalCharacteristics: string;
  influences: string[];
  profileImageUrl: string | null;
  gallery: ArtistPhoto[];
  discography: DiscographyItem[];
  initials: string;
  color: string;
  text: string;
};

const BUCKET = "references";
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

function splitList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function safeFileName(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

export default function ArtistProfiles({ artists }: { artists: Artist[] }) {
  const supabase = createClient();
  const [selectedArtist, setSelectedArtist] = useState<Artist | null>(null);
  const [activePhoto, setActivePhoto] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingPhotoId, setDeletingPhotoId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [artistType, setArtistType] = useState("solo");
  const [description, setDescription] = useState("");
  const [biography, setBiography] = useState("");
  const [genres, setGenres] = useState("");
  const [vocalCharacteristics, setVocalCharacteristics] = useState("");
  const [influences, setInfluences] = useState("");
  const [galleryCaption, setGalleryCaption] = useState("");

  useEffect(() => {
    if (!selectedArtist) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving && !uploading) {
        closeModal();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [selectedArtist, saving, uploading]);

  function beginEditing(artist: Artist) {
    setName(artist.name);
    setArtistType(artist.artistType || "solo");
    setDescription(artist.description || "");
    setBiography(artist.biography || "");
    setGenres((artist.genres || []).join(", "));
    setVocalCharacteristics(artist.vocalCharacteristics || "");
    setInfluences((artist.influences || []).join(", "));
    setMessage("");
    setError("");
    setIsEditing(true);
  }

  function closeModal() {
    if (saving || uploading) return;
    setSelectedArtist(null);
    setActivePhoto(null);
    setIsEditing(false);
    setMessage("");
    setError("");
  }

  async function saveProfile() {
    if (!selectedArtist) return;
    if (!name.trim()) {
      setError("Artist name cannot be empty.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    const { error: updateError } = await supabase
      .from("artists")
      .update({
        name: name.trim(),
        artist_type: artistType,
        description: description.trim() || null,
        biography: biography.trim() || null,
        genres: splitList(genres),
        vocal_characteristics: vocalCharacteristics.trim() || null,
        influences: splitList(influences),
        updated_at: new Date().toISOString(),
      })
      .eq("id", selectedArtist.id);

    setSaving(false);

    if (updateError) {
      setError(`Could not save artist profile: ${updateError.message}`);
      return;
    }

    setSelectedArtist({
      ...selectedArtist,
      name: name.trim(),
      artistType,
      role: artistType === "solo" ? "Solo Artist" : "Group Artist",
      description: description.trim(),
      biography: biography.trim(),
      genres: splitList(genres),
      vocalCharacteristics: vocalCharacteristics.trim(),
      influences: splitList(influences),
      initials: name.trim().charAt(0).toUpperCase(),
    });
    setIsEditing(false);
    setMessage("Artist profile saved.");
  }

  async function uploadMainPortrait(file?: File) {
    if (!selectedArtist || !file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setError("Please choose an image smaller than 10 MB.");
      return;
    }

    setUploading(true);
    setError("");
    setMessage("");

    const path = `artists/${selectedArtist.id}/profile-${Date.now()}-${safeFileName(file.name)}`;
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false });

    if (uploadError) {
      setUploading(false);
      setError(`Could not upload portrait: ${uploadError.message}`);
      return;
    }

    const { error: updateError } = await supabase
      .from("artists")
      .update({ profile_image_path: path, updated_at: new Date().toISOString() })
      .eq("id", selectedArtist.id);

    if (updateError) {
      await supabase.storage.from(BUCKET).remove([path]);
      setUploading(false);
      setError(`Portrait uploaded but could not be linked: ${updateError.message}`);
      return;
    }

    const { data: signedData, error: signedError } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(path, 60 * 60);

    setUploading(false);

    if (signedError || !signedData?.signedUrl) {
      setError("Portrait was saved, but its preview URL could not be created. Refresh the page to reload it.");
      return;
    }

    setSelectedArtist({
      ...selectedArtist,
      profileImageUrl: signedData.signedUrl,
    });
    setActivePhoto(signedData.signedUrl);
    setMessage("Main portrait uploaded.");
  }

  async function uploadGalleryPhoto(file?: File) {
    if (!selectedArtist || !file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setError("Please choose an image smaller than 10 MB.");
      return;
    }

    setUploading(true);
    setError("");
    setMessage("");

    const path = `artists/${selectedArtist.id}/gallery-${Date.now()}-${safeFileName(file.name)}`;
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false });

    if (uploadError) {
      setUploading(false);
      setError(`Could not upload gallery photo: ${uploadError.message}`);
      return;
    }

    const { data: imageRecord, error: insertError } = await supabase
      .from("artist_images")
      .insert({
        artist_id: selectedArtist.id,
        image_path: path,
        caption: galleryCaption.trim() || null,
      })
      .select("id, caption")
      .single();

    if (insertError || !imageRecord) {
      await supabase.storage.from(BUCKET).remove([path]);
      setUploading(false);
      setError(`Could not save gallery photo: ${insertError?.message || "No image record returned."}`);
      return;
    }

    const { data: signedData, error: signedError } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(path, 60 * 60);

    setUploading(false);

    if (signedError || !signedData?.signedUrl) {
      setError("Photo was uploaded, but its preview URL could not be created. Refresh the page to reload it.");
      return;
    }

    const newPhoto: ArtistPhoto = {
      id: imageRecord.id,
      url: signedData.signedUrl,
      caption: imageRecord.caption || "",
    };

    setSelectedArtist({
      ...selectedArtist,
      gallery: [...selectedArtist.gallery, newPhoto],
    });
    setActivePhoto(signedData.signedUrl);
    setGalleryCaption("");
    setMessage("Gallery photo uploaded.");
  }

  async function deleteGalleryPhoto(photo: ArtistPhoto) {
    if (!selectedArtist) return;
    const confirmed = window.confirm("Delete this gallery photo? This cannot be undone.");
    if (!confirmed) return;

    setDeletingPhotoId(photo.id);
    setError("");
    setMessage("");

    const { data: record, error: lookupError } = await supabase
      .from("artist_images")
      .select("image_path")
      .eq("id", photo.id)
      .eq("artist_id", selectedArtist.id)
      .single();

    if (lookupError || !record) {
      setDeletingPhotoId(null);
      setError(`Could not find this photo record: ${lookupError?.message || "Record not found."}`);
      return;
    }

    const { error: storageError } = await supabase.storage
      .from(BUCKET)
      .remove([record.image_path]);

    if (storageError) {
      setDeletingPhotoId(null);
      setError(`Could not delete photo file: ${storageError.message}`);
      return;
    }

    const { error: rowError } = await supabase
      .from("artist_images")
      .delete()
      .eq("id", photo.id)
      .eq("artist_id", selectedArtist.id);

    setDeletingPhotoId(null);

    if (rowError) {
      setError(`Photo file deleted, but its database record could not be removed: ${rowError.message}`);
      return;
    }

    const remaining = selectedArtist.gallery.filter((item) => item.id !== photo.id);
    setSelectedArtist({ ...selectedArtist, gallery: remaining });
    if (activePhoto === photo.url) {
      setActivePhoto(selectedArtist.profileImageUrl || remaining[0]?.url || null);
    }
    setMessage("Gallery photo deleted.");
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        {artists.map((artist) => (
          <button
            key={artist.id}
            type="button"
            onClick={() => {
              setSelectedArtist(artist);
              setActivePhoto(artist.profileImageUrl ?? artist.gallery[0]?.url ?? null);
              setIsEditing(false);
              setError("");
              setMessage("");
            }}
            className="group rounded-2xl border border-[#DDE2D6] bg-white p-5 text-left transition hover:-translate-y-1 hover:border-[#A9C9B9] hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#78A99B]"
          >
            <div className="mb-5 h-20 w-20 overflow-hidden rounded-2xl bg-[#E7E9DC]">
              {artist.profileImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={artist.profileImageUrl} alt={`${artist.name} portrait`} className="h-full w-full object-cover" />
              ) : (
                <div className={`flex h-full w-full items-center justify-center ${artist.color} ${artist.text}`}>
                  <span className="font-serif text-3xl">{artist.initials}</span>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-lg font-semibold tracking-wide">{artist.name}</h4>
              <span className="text-xs text-[#527D70] transition group-hover:translate-x-1">View profile →</span>
            </div>
            <p className="mt-1 text-xs text-[#89936B]">{artist.role}</p>
            <p className="mt-3 line-clamp-3 text-xs leading-5 text-[#78847A]">
              {artist.description || "Add an artist description to introduce this profile."}
            </p>
          </button>
        ))}
      </div>

      {selectedArtist && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#14251D]/70 p-3 backdrop-blur-sm sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="artist-profile-title"
            className="relative flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-[26px] bg-[#F5F4EC] shadow-2xl md:flex-row"
          >
            <button
              type="button"
              onClick={closeModal}
              aria-label="Close artist profile"
              disabled={saving || uploading}
              className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-xl text-[#294B3C] shadow-sm transition hover:bg-white disabled:opacity-50"
            >
              ×
            </button>

            <div className="w-full shrink-0 overflow-y-auto bg-[#E7E9DC] p-4 sm:p-6 md:w-[39%]">
              <div className="mb-4 flex items-center justify-between pr-12">
                <p className="text-[10px] font-semibold tracking-[0.2em] text-[#527D70]">ARTIST VISUALS</p>
                <span className="text-xs text-[#78847A]">
                  {(selectedArtist.gallery.length + (selectedArtist.profileImageUrl ? 1 : 0)).toString().padStart(2, "0")} photos
                </span>
              </div>

              <div className="flex min-h-[220px] items-center justify-center overflow-hidden rounded-2xl bg-[#D5DFD1] md:min-h-[420px]">
                {activePhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={activePhoto} alt={`${selectedArtist.name} selected photo`} className="max-h-[52vh] w-full object-contain md:max-h-[58vh]" />
                ) : (
                  <div className={`flex h-48 w-full items-center justify-center ${selectedArtist.color} ${selectedArtist.text}`}>
                    <span className="font-serif text-7xl">{selectedArtist.initials}</span>
                  </div>
                )}
              </div>

              {(selectedArtist.profileImageUrl || selectedArtist.gallery.length > 0) && (
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {selectedArtist.profileImageUrl && (
                    <button
                      type="button"
                      onClick={() => setActivePhoto(selectedArtist.profileImageUrl)}
                      className={`aspect-square overflow-hidden rounded-xl border-2 ${activePhoto === selectedArtist.profileImageUrl ? "border-[#527D70]" : "border-transparent"}`}
                      aria-label="Show main portrait"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={selectedArtist.profileImageUrl} alt="Main portrait thumbnail" className="h-full w-full object-cover" />
                    </button>
                  )}
                  {selectedArtist.gallery.map((photo) => (
                    <div key={photo.id} className="group relative aspect-square">
                      <button
                        type="button"
                        onClick={() => setActivePhoto(photo.url)}
                        title={photo.caption || "Artist photo"}
                        className={`h-full w-full overflow-hidden rounded-xl border-2 ${activePhoto === photo.url ? "border-[#527D70]" : "border-transparent"}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={photo.url} alt={photo.caption || `${selectedArtist.name} gallery photo`} className="h-full w-full object-cover" />
                      </button>
                      {isEditing && (
                        <button
                          type="button"
                          onClick={() => deleteGalleryPhoto(photo)}
                          disabled={deletingPhotoId === photo.id || uploading}
                          aria-label="Delete gallery photo"
                          className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-xs text-white shadow hover:bg-red-700 disabled:opacity-50"
                        >
                          {deletingPhotoId === photo.id ? "…" : "×"}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {isEditing && (
                <div className="mt-5 space-y-4 rounded-2xl border border-[#D2DDCF] bg-white/70 p-4">
                  <div>
                    <p className="mb-2 text-xs font-semibold text-[#294B3C]">Main portrait</p>
                    <label className="block cursor-pointer rounded-xl border border-dashed border-[#A9C9B9] px-3 py-3 text-center text-xs text-[#527D70] hover:bg-[#F5F7F1]">
                      {uploading ? "Uploading…" : "Choose portrait image"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploading}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) uploadMainPortrait(file);
                          event.currentTarget.value = "";
                        }}
                      />
                    </label>
                  </div>
                  <div>
                    <p className="mb-2 text-xs font-semibold text-[#294B3C]">Add gallery photo</p>
                    <input
                      value={galleryCaption}
                      onChange={(event) => setGalleryCaption(event.target.value)}
                      placeholder="Photo caption (optional)"
                      className="mb-2 w-full rounded-xl border border-[#DDE2D6] bg-white px-3 py-2 text-xs outline-none focus:border-[#78A99B]"
                    />
                    <label className="block cursor-pointer rounded-xl border border-dashed border-[#A9C9B9] px-3 py-3 text-center text-xs text-[#527D70] hover:bg-[#F5F7F1]">
                      {uploading ? "Uploading…" : "Choose gallery image"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploading}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) uploadGalleryPhoto(file);
                          event.currentTarget.value = "";
                        }}
                      />
                    </label>
                  </div>
                  <p className="text-[11px] leading-5 text-[#78847A]">Images must be under 10 MB. Files stay in your private references bucket.</p>
                </div>
              )}

              {!isEditing && (
                <p className="mt-3 text-xs leading-5 text-[#78847A]">Select a thumbnail to view another photo.</p>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8 sm:py-8">
              <div className="mb-7 flex items-start justify-between gap-4 pr-10">
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.2em] text-[#89936B]">THE ARTIST</p>
                  <h2 id="artist-profile-title" className="mt-2 font-serif text-3xl tracking-wide text-[#294B3C] sm:text-4xl">
                    {isEditing ? "Edit Artist Profile" : selectedArtist.name}
                  </h2>
                  {!isEditing && (
                    <p className="mt-2 text-xs font-medium uppercase tracking-[0.14em] text-[#78847A]">{selectedArtist.role}</p>
                  )}
                </div>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => beginEditing(selectedArtist)}
                    className="shrink-0 rounded-full border border-[#A9C9B9] px-4 py-2 text-xs font-medium text-[#416B55] transition hover:bg-[#E7E9DC]"
                  >
                    Edit Profile
                  </button>
                )}
              </div>

              {message && <p role="status" className="mb-4 rounded-xl bg-[#E4EEE3] px-4 py-3 text-xs text-[#416B55]">{message}</p>}
              {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-xs text-red-700">{error}</p>}

              {isEditing ? (
                <div className="space-y-5">
                  <section className="space-y-3">
                    <h3 className="text-xs font-semibold tracking-[0.16em] text-[#527D70]">ARTIST DETAILS</h3>
                    <label className="block text-xs font-medium text-[#64766A]">
                      Artist name
                      <input value={name} onChange={(event) => setName(event.target.value)} className="mt-1.5 w-full rounded-xl border border-[#DDE2D6] bg-white px-3 py-2.5 text-sm text-[#294B3C] outline-none focus:border-[#78A99B]" />
                    </label>
                    <label className="block text-xs font-medium text-[#64766A]">
                      Artist type
                      <select value={artistType} onChange={(event) => setArtistType(event.target.value)} className="mt-1.5 w-full rounded-xl border border-[#DDE2D6] bg-white px-3 py-2.5 text-sm text-[#294B3C] outline-none focus:border-[#78A99B]">
                        <option value="solo">Solo artist</option>
                        <option value="group">Group artist</option>
                      </select>
                    </label>
                    <label className="block text-xs font-medium text-[#64766A]">
                      Short description
                      <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} className="mt-1.5 w-full resize-y rounded-xl border border-[#DDE2D6] bg-white px-3 py-2.5 text-sm text-[#294B3C] outline-none focus:border-[#78A99B]" />
                    </label>
                  </section>

                  <div className="h-px bg-[#DDE2D6]" />

                  <section className="space-y-3">
                    <h3 className="text-xs font-semibold tracking-[0.16em] text-[#527D70]">BIOGRAPHY</h3>
                    <textarea value={biography} onChange={(event) => setBiography(event.target.value)} rows={6} placeholder="Write the artist's background and introduction…" className="w-full resize-y rounded-xl border border-[#DDE2D6] bg-white px-3 py-2.5 text-sm leading-6 text-[#294B3C] outline-none focus:border-[#78A99B]" />
                  </section>

                  <div className="h-px bg-[#DDE2D6]" />

                  <section className="space-y-3">
                    <h3 className="text-xs font-semibold tracking-[0.16em] text-[#527D70]">MUSICAL IDENTITY</h3>
                    <label className="block text-xs font-medium text-[#64766A]">
                      Genres
                      <input value={genres} onChange={(event) => setGenres(event.target.value)} placeholder="Jazz, Indie Pop, Synth-pop" className="mt-1.5 w-full rounded-xl border border-[#DDE2D6] bg-white px-3 py-2.5 text-sm text-[#294B3C] outline-none focus:border-[#78A99B]" />
                      <span className="mt-1 block text-[11px] font-normal text-[#89936B]">Separate entries with commas.</span>
                    </label>
                    <label className="block text-xs font-medium text-[#64766A]">
                      Vocal characteristics
                      <textarea value={vocalCharacteristics} onChange={(event) => setVocalCharacteristics(event.target.value)} rows={4} placeholder="Describe the artist's vocal tone, delivery and strengths…" className="mt-1.5 w-full resize-y rounded-xl border border-[#DDE2D6] bg-white px-3 py-2.5 text-sm leading-6 text-[#294B3C] outline-none focus:border-[#78A99B]" />
                    </label>
                    <label className="block text-xs font-medium text-[#64766A]">
                      Influences
                      <input value={influences} onChange={(event) => setInfluences(event.target.value)} placeholder="Artists, genres, eras or musical traditions" className="mt-1.5 w-full rounded-xl border border-[#DDE2D6] bg-white px-3 py-2.5 text-sm text-[#294B3C] outline-none focus:border-[#78A99B]" />
                      <span className="mt-1 block text-[11px] font-normal text-[#89936B]">Separate entries with commas.</span>
                    </label>
                  </section>

                  <div className="flex flex-wrap justify-end gap-2 border-t border-[#DDE2D6] pt-5">
                    <button type="button" onClick={() => { setIsEditing(false); setError(""); setMessage(""); }} disabled={saving || uploading} className="rounded-full border border-[#C9D4C8] px-5 py-2.5 text-xs font-medium text-[#52645A] hover:bg-white disabled:opacity-50">Cancel</button>
                    <button type="button" onClick={saveProfile} disabled={saving || uploading} className="rounded-full bg-[#294B3C] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#416453] disabled:opacity-50">{saving ? "Saving…" : "Save Profile"}</button>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <section>
                    <h3 className="text-xs font-semibold tracking-[0.16em] text-[#527D70]">BIOGRAPHY</h3>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[#52645A]">{selectedArtist.biography || "No biography has been added yet."}</p>
                  </section>

                  <div className="h-px bg-[#DDE2D6]" />

                  <section>
                    <h3 className="text-xs font-semibold tracking-[0.16em] text-[#527D70]">MUSICAL IDENTITY</h3>
                    <div className="mt-3 space-y-4">
                      <div>
                        <p className="text-xs font-medium text-[#89936B]">Genres</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {selectedArtist.genres.length ? selectedArtist.genres.map((genre) => (
                            <span key={genre} className="rounded-full bg-[#E7E9DC] px-3 py-1.5 text-xs text-[#416B55]">{genre}</span>
                          )) : <p className="text-sm text-[#78847A]">No genres added yet.</p>}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#89936B]">Vocal characteristics</p>
                        <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#52645A]">{selectedArtist.vocalCharacteristics || "Not specified yet."}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#89936B]">Influences</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {selectedArtist.influences.length ? selectedArtist.influences.map((influence) => (
                            <span key={influence} className="rounded-full border border-[#DDE2D6] px-3 py-1.5 text-xs text-[#52645A]">{influence}</span>
                          )) : <p className="text-sm text-[#78847A]">No influences added yet.</p>}
                        </div>
                      </div>
                    </div>
                  </section>

                  <div className="h-px bg-[#DDE2D6]" />

                  <section>
                    <h3 className="text-xs font-semibold tracking-[0.16em] text-[#527D70]">ARTIST DETAILS</h3>
                    <div className="mt-3 rounded-2xl border border-[#DDE2D6] bg-white p-4">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div><p className="text-[11px] text-[#89936B]">Name</p><p className="mt-1 text-sm font-medium text-[#294B3C]">{selectedArtist.name}</p></div>
                        <div><p className="text-[11px] text-[#89936B]">Artist type</p><p className="mt-1 text-sm font-medium text-[#294B3C]">{selectedArtist.role}</p></div>
                      </div>
                      <p className="mt-3 border-t border-[#EEF0E8] pt-3 text-sm leading-6 text-[#52645A]">{selectedArtist.description || "No short description added yet."}</p>
                    </div>
                  </section>

                  <div className="h-px bg-[#DDE2D6]" />

                  <section className="pb-2">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-xs font-semibold tracking-[0.16em] text-[#527D70]">DISCOGRAPHY</h3>
                      <span className="text-xs text-[#89936B]">{selectedArtist.discography.length} songs</span>
                    </div>
                    {selectedArtist.discography.length ? (
                      <div className="mt-3 divide-y divide-[#E6E9DF] rounded-2xl border border-[#DDE2D6] bg-white">
                        {selectedArtist.discography.map((song) => (
                          <div key={song.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-[#294B3C]">{song.title}</p>
                              <p className="mt-1 text-xs text-[#89936B]">{song.genre}{song.bpm ? ` · ${song.bpm}` : ""}</p>
                            </div>
                            <span className="shrink-0 rounded-full bg-[#E7E9DC] px-3 py-1 text-[10px] font-medium text-[#527D70]">{song.status}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-3 rounded-2xl border border-dashed border-[#C9D4C8] p-5 text-sm text-[#78847A]">No songs have been linked to this artist yet. Add the artist to a song to build this discography automatically.</p>
                    )}
                  </section>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
