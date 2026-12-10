"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type TrackSelection = {
  id: string;
  title: string;
  artist: string;
  artworkUrl: string | null;
  audioUrl: string;
};

type PlaybackRequest = {
  queue: TrackSelection[];
  selectedIndex: number;
};

type RepeatMode = "off" | "all" | "one";

function ControlIcon({
  name,
  active = false,
}: {
  name: "shuffle" | "previous" | "play" | "pause" | "next" | "repeat";
  active?: boolean;
}) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "shuffle":
      return (
        <svg {...common}>
          <path d="m18 14 4 4-4 4" />
          <path d="M2 18h2.5a5 5 0 0 0 4-2l7-8a5 5 0 0 1 4-2H22" />
          <path d="m18 2 4 4-4 4" />
          <path d="M2 6h2.5a5 5 0 0 1 4 2" />
        </svg>
      );
    case "previous":
      return (
        <svg {...common}>
          <path d="M19 20 9 12l10-8v16Z" fill="currentColor" stroke="none" />
          <path d="M5 5v14" />
        </svg>
      );
    case "play":
      return (
        <svg {...common}>
          <path d="m8 5 12 7-12 7V5Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "pause":
      return (
        <svg {...common}>
          <path d="M8 5v14M16 5v14" strokeWidth="3" />
        </svg>
      );
    case "next":
      return (
        <svg {...common}>
          <path d="m5 4 10 8-10 8V4Z" fill="currentColor" stroke="none" />
          <path d="M19 5v14" />
        </svg>
      );
    case "repeat":
      return (
        <svg {...common}>
          <path d="m17 2 4 4-4 4" />
          <path d="M3 11V9a3 3 0 0 1 3-3h15" />
          <path d="m7 22-4-4 4-4" />
          <path d="M21 13v2a3 3 0 0 1-3 3H3" />
          {active && <path d="M10 10h4v4h-4z" fill="currentColor" stroke="none" />}
        </svg>
      );
  }
}

export default function ListenerPlayer() {
  const [expanded, setExpanded] = useState(false);
  const [queue, setQueue] = useState<TrackSelection[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isShuffling, setIsShuffling] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>("off");
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playError, setPlayError] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const queueRef = useRef<TrackSelection[]>([]);
  const indexRef = useRef(-1);
  const shuffleRef = useRef(false);
  const repeatRef = useRef<RepeatMode>("off");
  const historyRef = useRef<number[]>([]);
  const isLoadingSelectionRef = useRef(false);

  const currentTrack = currentIndex >= 0 ? queue[currentIndex] ?? null : null;

  const loadTrack = useCallback(
    async (index: number, autoplay = true, addHistory = true) => {
      const audio = audioRef.current;
      const nextTrack = queueRef.current[index];
      if (!audio || !nextTrack) return;

      if (addHistory && indexRef.current >= 0 && indexRef.current !== index) {
        historyRef.current.push(indexRef.current);
      }

      indexRef.current = index;
      setCurrentIndex(index);
      setCurrentTime(0);
      setDuration(0);
      setPlayError("");
      setExpanded(true);
      isLoadingSelectionRef.current = true;

      // A newly selected track starts in the paused state until the browser
      // confirms that audio is actually playing.
      if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
        navigator.mediaSession.playbackState = "paused";
      }
      audio.src = nextTrack.audioUrl;
      audio.load();

      if (autoplay) {
        try {
          await audio.play();
        } catch {
          setIsPlaying(false);
          setPlayError("Playback could not start. Press Play to try again.");
        }
      } else {
        setIsPlaying(false);
      }
    },
    []
  );

  const playNext = useCallback(
    (fromEnded = false) => {
      const list = queueRef.current;
      if (!list.length || indexRef.current < 0) return;

      if (fromEnded && repeatRef.current === "one") {
        const audio = audioRef.current;
        if (audio) {
          audio.currentTime = 0;
          void audio.play().catch(() => setPlayError("Playback could not restart."));
        }
        return;
      }

      let nextIndex = indexRef.current + 1;
      if (shuffleRef.current && list.length > 1) {
        const choices = list.map((_, index) => index).filter((index) => index !== indexRef.current);
        nextIndex = choices[Math.floor(Math.random() * choices.length)];
      } else if (nextIndex >= list.length) {
        if (repeatRef.current === "all") nextIndex = 0;
        else {
          setIsPlaying(false);
          return;
        }
      }

      void loadTrack(nextIndex, true);
    },
    [loadTrack]
  );

  const playPrevious = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const previousIndex = historyRef.current.pop();
    if (previousIndex !== undefined && queueRef.current[previousIndex]) {
      void loadTrack(previousIndex, true, false);
      return;
    }

    const list = queueRef.current;
    if (!list.length || indexRef.current < 0) return;
    const fallbackIndex =
      indexRef.current > 0
        ? indexRef.current - 1
        : repeatRef.current === "all"
          ? list.length - 1
          : 0;
    void loadTrack(fallbackIndex, true, false);
  }, [loadTrack]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onLoadedMetadata = () =>
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    // "play" fires before audio is necessarily audible. Wait for "playing"
    // before updating the UI or reporting playback to iOS.
    const onPlay = () => setPlayError("");
    const onPlaying = () => {
      setIsPlaying(true);
      setPlayError("");
      if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
        navigator.mediaSession.playbackState = "playing";
      }
    };
    const onPause = () => {
      setIsPlaying(false);
      if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
        navigator.mediaSession.playbackState = queueRef.current.length ? "paused" : "none";
      }
    };
    const onEnded = () => {
      setIsPlaying(false);
      if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
        navigator.mediaSession.playbackState = "paused";
      }
      playNext(true);
    };
    const onError = () => {
      if (audio.currentSrc) {
        setIsPlaying(false);
        setPlayError("This audio file could not be played.");
      }
    };

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);

    return () => {
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  }, [playNext]);

  useEffect(() => {
    function handleTrackSelection(event: Event) {
      const customEvent = event as CustomEvent<PlaybackRequest>;
      const request = customEvent.detail;
      if (!request?.queue?.length) return;

      queueRef.current = request.queue;
      indexRef.current = -1;
      historyRef.current = [];
      setQueue(request.queue);
      void loadTrack(request.selectedIndex, true, false);
    }

    window.addEventListener("hana-studio:play-track", handleTrackSelection);
    return () => window.removeEventListener("hana-studio:play-track", handleTrackSelection);
  }, [loadTrack]);

  useEffect(() => {
    shuffleRef.current = isShuffling;
  }, [isShuffling]);

  useEffect(() => {
    repeatRef.current = repeatMode;
  }, [repeatMode]);

  const startPlayback = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !queueRef.current[indexRef.current]) return;

    // Restart the current song when Play is pressed after it has ended.
    if (audio.ended || (Number.isFinite(audio.duration) && audio.duration > 0 && audio.currentTime >= audio.duration)) {
      audio.currentTime = 0;
      setCurrentTime(0);
    }

    try {
      await audio.play();
      setPlayError("");
    } catch (error) {
      console.error("Listener playback could not start:", error);
      setIsPlaying(false);
      setPlayError("Playback could not start. Tap Play again to retry.");
    }
  }, []);

  function togglePlayback() {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    if (audio.paused) {
      void startPlayback();
    } else {
      audio.pause();
    }
  }

  function seek(value: number) {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(value)) return;
    audio.currentTime = value;
    setCurrentTime(value);
  }

  // iOS Safari is more reliable when track actions are registered after
  // the audio element has actually started playing, not only on component mount.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;

    const session = navigator.mediaSession;
    const setHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        session.setActionHandler(action, handler);
      } catch {
        // Ignore media actions unsupported by this browser.
      }
    };

    const registerRemoteActions = () => {
      setHandler("play", () => {
        const currentAudio = audioRef.current;
        const currentTrackIndex = indexRef.current;
        const selectedTrack = queueRef.current[currentTrackIndex];

        if (!currentAudio || !selectedTrack) return;

        const resumeFrom =
          currentAudio.ended ||
          (Number.isFinite(currentAudio.duration) &&
            currentAudio.duration > 0 &&
            currentAudio.currentTime >= currentAudio.duration)
            ? 0
            : currentAudio.currentTime || 0;

        // First try resuming the existing media element so playback continues
        // from the exact paused position.
        currentAudio.play().then(() => {
          setPlayError("");
        }).catch(async (error) => {
          console.warn("Direct Lock Screen resume failed; reloading current source:", error);

          // iOS Safari can leave a paused background audio element unable to
          // resume. Reload the same track, restore its position, then play.
          try {
            currentAudio.pause();
            currentAudio.src = selectedTrack.audioUrl;
            currentAudio.load();

            const restoreAndPlay = async () => {
              currentAudio.removeEventListener("loadedmetadata", restoreAndPlay);
              if (resumeFrom > 0 && Number.isFinite(currentAudio.duration)) {
                currentAudio.currentTime = Math.min(resumeFrom, Math.max(0, currentAudio.duration - 0.25));
              } else {
                currentAudio.currentTime = 0;
              }

              try {
                await currentAudio.play();
                setCurrentTime(currentAudio.currentTime || 0);
                setPlayError("");
              } catch (retryError) {
                console.error("Lock Screen retry failed:", retryError);
                setIsPlaying(false);
                setPlayError(
                  `iPhone could not resume audio (${retryError instanceof Error ? retryError.name : "playback error"}). Reopen HANA STUDIO and press Play.`
                );
              }
            };

            if (currentAudio.readyState >= HTMLMediaElement.HAVE_METADATA) {
              await restoreAndPlay();
            } else {
              currentAudio.addEventListener("loadedmetadata", restoreAndPlay, { once: true });
              currentAudio.load();
            }
          } catch (retryError) {
            console.error("Lock Screen recovery failed:", retryError);
            setIsPlaying(false);
            setPlayError(
              `iPhone could not resume audio (${retryError instanceof Error ? retryError.name : "playback error"}).`
            );
          }
        });
      });

      setHandler("pause", () => {
        const currentAudio = audioRef.current;
        if (currentAudio && !currentAudio.paused) currentAudio.pause();
      });

      setHandler("previoustrack", () => playPrevious());
      setHandler("nexttrack", () => playNext(false));

      setHandler("seekto", (details) => {
        const currentAudio = audioRef.current;
        if (currentAudio && typeof details.seekTime === "number") {
          currentAudio.currentTime = details.seekTime;
          setCurrentTime(details.seekTime);
        }
      });
    };

    audio.addEventListener("playing", registerRemoteActions);
    if (!audio.paused && !audio.ended) registerRemoteActions();

    return () => {
      audio.removeEventListener("playing", registerRemoteActions);
      setHandler("play", null);
      setHandler("pause", null);
      setHandler("previoustrack", null);
      setHandler("nexttrack", null);
      setHandler("seekto", null);
    };
  }, [playNext, playPrevious]);

  // Publish the current track and cover art to the operating system player.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;

    const session = navigator.mediaSession;
    if (!currentTrack) {
      session.metadata = null;
      session.playbackState = "none";
      return;
    }

    if ("MediaMetadata" in window) {
      const artwork = currentTrack.artworkUrl
        ? [
            { src: currentTrack.artworkUrl, sizes: "96x96" },
            { src: currentTrack.artworkUrl, sizes: "128x128" },
            { src: currentTrack.artworkUrl, sizes: "192x192" },
            { src: currentTrack.artworkUrl, sizes: "256x256" },
            { src: currentTrack.artworkUrl, sizes: "384x384" },
            { src: currentTrack.artworkUrl, sizes: "512x512" },
          ]
        : [];

      session.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: "HANA STUDIO",
        artwork,
      });
    }
  }, [currentTrack]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    if (!duration || !Number.isFinite(duration)) return;

    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: audioRef.current?.playbackRate || 1,
        position: Math.min(currentTime, duration),
      });
    } catch {
      // Position state is not available in every browser.
    }
  }, [currentTime, duration]);

  function cycleRepeat() {
    setRepeatMode((mode) =>
      mode === "off" ? "all" : mode === "all" ? "one" : "off"
    );
  }

  function formatTime(value: number) {
    if (!Number.isFinite(value) || value < 0) return "0:00";
    const minutes = Math.floor(value / 60);
    const seconds = Math.floor(value % 60);
    return `${minutes}:${String(seconds).padStart(2, "0")}`;
  }

  const controlClass =
    "inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E76F51] disabled:opacity-35";

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50">
      <audio ref={audioRef} preload="none" />

      <div className="mx-auto max-w-7xl">
        {expanded && (
          <div className="mx-3 mb-2 rounded-2xl border border-[#5FA8A0]/40 bg-[#FFF4E8] p-5 shadow-xl sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <p className="text-xs font-semibold tracking-[0.25em] text-[#0F6B60]">
                HANA STUDIO LISTENING ROOM
              </p>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Minimize player"
                className="flex h-11 w-11 items-center justify-center rounded-full text-2xl text-[#0F6B60] hover:bg-[#5FA8A0]/15"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
            </div>

            <div className="mx-auto flex max-w-2xl flex-col items-center gap-5 sm:flex-row">
              <div className="flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#5FA8A0]/40 bg-gradient-to-br from-[#5FA8A0] to-[#0F6B60]">
                {currentTrack?.artworkUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={currentTrack.artworkUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="font-serif text-3xl text-[#FFF4E8]">HS</span>
                )}
              </div>

              <div className="w-full min-w-0 text-center sm:text-left">
                <h2 className="truncate font-serif text-2xl text-[#0F6B60]">
                  {currentTrack?.title ?? "Your listening room"}
                </h2>
                <p className="mt-1 truncate text-sm text-[#467D73]">
                  {currentTrack?.artist ?? "Choose a song from our catalogue to begin listening."}
                </p>
                {playError && <p className="mt-3 text-xs text-[#E76F51]">{playError}</p>}

                <div className="mt-5 flex items-center gap-3">
                  <span className="text-xs tabular-nums text-[#467D73]">{formatTime(currentTime)}</span>
                  <input
                    aria-label="Seek audio"
                    type="range"
                    min={0}
                    max={duration || 0}
                    step={0.1}
                    value={Math.min(currentTime, duration || 0)}
                    onChange={(event) => seek(Number(event.target.value))}
                    disabled={!currentTrack || !duration}
                    className="min-w-0 flex-1 accent-[#0F6B60]"
                  />
                  <span className="text-xs tabular-nums text-[#467D73]">{formatTime(duration)}</span>
                </div>

                <div className="mt-4 flex items-center justify-center gap-2 sm:justify-start sm:gap-3">
                  <button
                    type="button"
                    onClick={() => setIsShuffling((value) => !value)}
                    aria-label={isShuffling ? "Turn shuffle off" : "Turn shuffle on"}
                    aria-pressed={isShuffling}
                    title="Shuffle"
                    disabled={queue.length < 2}
                    className={`${controlClass} ${isShuffling ? "bg-[#5FA8A0]/20 text-[#E76F51]" : "text-[#467D73] hover:bg-[#5FA8A0]/15"}`}
                  >
                    <ControlIcon name="shuffle" active={isShuffling} />
                  </button>

                  <button
                    type="button"
                    onClick={playPrevious}
                    aria-label="Previous track"
                    title="Previous"
                    disabled={queue.length < 2}
                    className={`${controlClass} text-[#0F6B60] hover:bg-[#5FA8A0]/15`}
                  >
                    <ControlIcon name="previous" />
                  </button>

                  <button
                    type="button"
                    onClick={togglePlayback}
                    aria-label={isPlaying ? "Pause" : "Play"}
                    title={isPlaying ? "Pause" : "Play"}
                    disabled={!currentTrack}
                    className="inline-flex h-12 w-12 min-h-[48px] min-w-[48px] items-center justify-center rounded-full bg-[#0F6B60] text-[#FFF4E8] transition hover:bg-[#E76F51] active:scale-95 disabled:opacity-40"
                  >
                    <ControlIcon name={isPlaying ? "pause" : "play"} />
                  </button>

                  <button
                    type="button"
                    onClick={() => playNext(false)}
                    aria-label="Next track"
                    title="Next"
                    disabled={queue.length < 2}
                    className={`${controlClass} text-[#0F6B60] hover:bg-[#5FA8A0]/15`}
                  >
                    <ControlIcon name="next" />
                  </button>

                  <button
                    type="button"
                    onClick={cycleRepeat}
                    aria-label={`Repeat ${repeatMode}`}
                    aria-pressed={repeatMode !== "off"}
                    title={`Repeat: ${repeatMode}`}
                    className={`${controlClass} ${repeatMode !== "off" ? "bg-[#5FA8A0]/20 text-[#E76F51]" : "text-[#467D73] hover:bg-[#5FA8A0]/15"}`}
                  >
                    <ControlIcon name="repeat" active={repeatMode !== "off"} />
                    <span className="absolute translate-x-3 translate-y-3 text-[9px] font-bold">
                      {repeatMode === "one" ? "1" : ""}
                    </span>
                  </button>
                </div>
                <p className="mt-2 text-center text-[10px] text-[#5FA8A0] sm:text-left">
                  {repeatMode === "one" ? "Repeat one" : repeatMode === "all" ? "Repeat all" : "Repeat off"}
                  {isShuffling ? " · Shuffle on" : ""}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="border-t border-[#5FA8A0]/40 bg-[#FFF4E8] px-4 py-3 shadow-[0_-4px_20px_rgba(15,107,96,0.08)]">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#5FA8A0]/40 bg-gradient-to-br from-[#5FA8A0] to-[#0F6B60]">
              {currentTrack?.artworkUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={currentTrack.artworkUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="font-serif text-lg text-[#FFF4E8]">HS</span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              className="min-w-0 flex-1 text-left"
              aria-label="Open listening room"
            >
              <p className="truncate text-sm font-semibold text-[#0F6B60]">
                {currentTrack?.title ?? "HANA STUDIO"}
              </p>
              <p className="truncate text-xs text-[#467D73]">
                {currentTrack?.artist ?? "Select a published song"}
              </p>
            </button>

            <button
              type="button"
              onClick={currentTrack ? togglePlayback : () => setExpanded((value) => !value)}
              aria-label={isPlaying ? "Pause playback" : "Play or open player"}
              className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#0F6B60] text-[#FFF4E8] transition hover:bg-[#E76F51]"
            >
              <ControlIcon name={isPlaying ? "pause" : currentTrack ? "play" : "shuffle"} />
            </button>
          </div>
          <div className="mt-3 h-[3px] rounded-full bg-[#5FA8A0]/25">
            <div
              className="h-full rounded-full bg-[#E76F51] transition-[width]"
              style={{ width: duration ? `${(currentTime / duration) * 100}%` : "0%" }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
