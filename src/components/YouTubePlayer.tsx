import { useEffect, useRef, useState } from "react";

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  mute: () => void;
  unMute: () => void;
  setVolume: (volume: number) => void;
  getVolume: () => number;
  getCurrentTime: () => number;
  getDuration: () => number;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  destroy: () => void;
}

interface YTPlayerEvent {
  target: YTPlayer;
  data: number;
}

interface YTPlayerOptions {
  videoId: string;
  playerVars: {
    autoplay: number;
    controls: number;
    disablekb: number;
    fs: number;
    modestbranding: number;
    rel: number;
    showinfo: number;
    origin: string;
    playsinline?: number;
  };
  events: {
    onReady: (event: YTPlayerEvent) => void;
    onStateChange: (event: YTPlayerEvent) => void;
  };
}

interface YTPlayerState {
  ENDED: number;
  PLAYING: number;
  PAUSED: number;
}

interface YTNamespace {
  Player: new (element: HTMLElement, options: YTPlayerOptions) => YTPlayer;
  PlayerState: YTPlayerState;
}

declare global {
  interface Window {
    YT: YTNamespace;
    onYouTubeIframeAPIReady: () => void;
  }
}

interface YouTubePlayerProps {
  videoId: string | null;
  isPlaying: boolean;
  isMuted: boolean;
  volume?: number; // 0-1
  seekTo?: number | null;
  onProgress: (progress: number, duration: number) => void;
  onEnded: () => void;
  onReady?: () => void;
  onSeekComplete?: () => void;
  onPlaybackStart?: () => void;
  onError?: (error: string) => void;
}

const YouTubePlayer = ({
  videoId,
  isPlaying,
  isMuted,
  volume = 1,
  seekTo,
  onProgress,
  onEnded,
  onReady,
  onSeekComplete,
  onPlaybackStart,
  onError,
}: YouTubePlayerProps) => {
  const playerRef = useRef<YTPlayer | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const progressIntervalRef = useRef<number | null>(null);
  const [isAPIReady, setIsAPIReady] = useState(false);
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const isPlayingRef = useRef(isPlaying);
  const isMutedRef = useRef(isMuted);

  // Keep refs in sync
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  // Load YouTube IFrame API
  useEffect(() => {
    if (window.YT && window.YT.Player) {
      setIsAPIReady(true);
      return;
    }

    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    const firstScriptTag = document.getElementsByTagName("script")[0];
    firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);

    window.onYouTubeIframeAPIReady = () => {
      setIsAPIReady(true);
    };

    return () => {
      window.onYouTubeIframeAPIReady = () => {};
    };
  }, []);

  // Initialize player when API is ready and we have a video
  useEffect(() => {
    if (!isAPIReady || !videoId || !containerRef.current) return;

    setIsPlayerReady(false);

    if (playerRef.current) {
      try {
        playerRef.current.destroy();
      } catch (e) {
        // Player might already be destroyed
      }
      playerRef.current = null;
    }

    const playerDiv = document.createElement('div');
    containerRef.current.innerHTML = '';
    containerRef.current.appendChild(playerDiv);

    playerRef.current = new window.YT.Player(playerDiv, {
      videoId,
      playerVars: {
        autoplay: 1,
        controls: 0,
        disablekb: 1,
        fs: 0,
        modestbranding: 1,
        rel: 0,
        showinfo: 0,
        origin: window.location.origin,
        playsinline: 1,
      },
      events: {
        onReady: (event) => {
          setIsPlayerReady(true);
          // Always start muted to bypass autoplay restrictions
          event.target.mute();
          if (isPlayingRef.current) {
            event.target.playVideo();
          }
          // Unmute after playback starts if user wants unmuted
          if (!isMutedRef.current) {
            setTimeout(() => {
              try {
                if (playerRef.current && typeof playerRef.current.unMute === 'function') {
                  playerRef.current.unMute();
                }
              } catch (e) {
                // Player might not be ready yet
              }
            }, 300);
          }
          onReady?.();
        },
        onStateChange: (event) => {
          if (event.data === window.YT.PlayerState.ENDED) {
            onEnded();
          }
          // Notify when playback actually starts
          if (event.data === window.YT.PlayerState.PLAYING) {
            onPlaybackStart?.();
          }
        },
        onError: (event: { data: number }) => {
          const errorMessages: Record<number, string> = {
            2: "Invalid video ID",
            5: "Video cannot be played in embed",
            100: "Video not found or private",
            101: "Embedding disabled by owner",
            150: "Embedding disabled by owner",
          };
          onError?.(errorMessages[event.data] || "Playback error");
        },
      },
    } as YTPlayerOptions & { events: { onError?: (event: { data: number }) => void } });

    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, [isAPIReady, videoId, onReady, onEnded]);

  // Handle play/pause
  useEffect(() => {
    if (!playerRef.current || !isPlayerReady) return;

    try {
      if (isPlaying) {
        if (typeof playerRef.current.playVideo === 'function') {
          playerRef.current.playVideo();
        }
      } else {
        if (typeof playerRef.current.pauseVideo === 'function') {
          playerRef.current.pauseVideo();
        }
      }
    } catch (e) {
      // Player not ready yet
    }
  }, [isPlaying, isPlayerReady]);

  // Handle mute/unmute
  useEffect(() => {
    if (!playerRef.current || !isPlayerReady) return;

    try {
      if (isMuted) {
        if (typeof playerRef.current.mute === 'function') {
          playerRef.current.mute();
        }
      } else {
        if (typeof playerRef.current.unMute === 'function') {
          playerRef.current.unMute();
        }
      }
    } catch (e) {
      // Player not ready yet
    }
  }, [isMuted, isPlayerReady]);

  // Handle volume
  useEffect(() => {
    if (!playerRef.current || !isPlayerReady) return;

    try {
      if (typeof playerRef.current.setVolume === 'function') {
        playerRef.current.setVolume(Math.round(volume * 100));
      }
    } catch (e) {
      // Player not ready yet
    }
  }, [volume, isPlayerReady]);

  // Handle seeking
  useEffect(() => {
    if (seekTo === null || seekTo === undefined || !playerRef.current || !isPlayerReady) return;

    try {
      if (typeof playerRef.current.seekTo === 'function') {
        playerRef.current.seekTo(seekTo, true);
        onSeekComplete?.();
      }
    } catch (e) {
      // Player not ready yet
    }
  }, [seekTo, onSeekComplete, isPlayerReady]);
  useEffect(() => {
    if (!isPlaying || !isPlayerReady) {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
      return;
    }

    progressIntervalRef.current = window.setInterval(() => {
      if (playerRef.current && typeof playerRef.current.getCurrentTime === "function") {
        try {
          const currentTime = playerRef.current.getCurrentTime();
          const duration = playerRef.current.getDuration();
          if (duration > 0) {
            onProgress(currentTime, duration);
          }
        } catch (e) {
          // Player not ready
        }
      }
    }, 500);

    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, [isPlaying, isPlayerReady, onProgress]);

  // Hidden player - audio only experience
  // Use opacity:0 instead of visibility:hidden to ensure the player loads
  // Position off-screen to avoid blocking interactions
  return (
    <div
      ref={containerRef}
      className="fixed pointer-events-none"
      style={{ 
        opacity: 0,
        width: '1px',
        height: '1px',
        left: '-9999px',
        top: '-9999px',
      }}
      aria-hidden="true"
    />
  );
};

export default YouTubePlayer;
