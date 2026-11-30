import { useState, useEffect, useCallback } from "react";
import { Play, Pause, SkipForward, SkipBack, X, Volume2, VolumeX } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { useGlobalPlayer } from "@/contexts/GlobalPlayerContext";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { useIsMobile } from "@/hooks/use-mobile";
import { Slider } from "@/components/ui/slider";

const MiniPlayer = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    currentRoom,
    currentTrack,
    isPlaying,
    progress,
    duration,
    isMuted,
    togglePlayPause,
    skipTrack,
    previousTrack,
    setIsMuted,
    leaveRoom,
    seekTo,
  } = useGlobalPlayer();

  const [albumArtUrl, setAlbumArtUrl] = useState<string | undefined>(undefined);
  const isMobile = useIsMobile();

  // Check if we're currently on the room page
  const isOnRoomPage = location.pathname.startsWith("/room/");

  // Fetch album art
  const fetchAlbumArt = useCallback(async () => {
    if (!currentTrack) return;

    try {
      const { data } = await supabase.functions.invoke("fetch-album-art", {
        body: {
          artist: currentTrack.artist,
          album: currentTrack.album,
          title: currentTrack.title,
        },
      });

      if (data?.artworkUrl) {
        setAlbumArtUrl(data.artworkUrl);
      }
    } catch (error) {
      console.error("Error fetching album art:", error);
    }
  }, [currentTrack]);

  useEffect(() => {
    if (currentTrack) {
      setAlbumArtUrl(currentTrack.thumbnailUrl);
      // Fetch better art if it's a YouTube thumbnail
      if (!currentTrack.thumbnailUrl || currentTrack.thumbnailUrl.includes("ytimg.com")) {
        fetchAlbumArt();
      }
    }
  }, [currentTrack, fetchAlbumArt]);

  // Don't show if no room, no track, or on room page
  if (!currentRoom || !currentTrack || isOnRoomPage) {
    return null;
  }

  const handleGoToRoom = () => {
    navigate(`/room/${currentRoom.id}`);
  };

  const handleClose = () => {
    leaveRoom();
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const currentTime = (progress / 100) * duration;

  const handleSeek = (value: number[]) => {
    seekTo(value[0]);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="fixed bottom-0 left-0 right-0 z-50 bg-card border-t border-border shadow-lg pb-[env(safe-area-inset-bottom)]"
      >
        {/* Progress bar at top - mobile only */}
        {isMobile && (
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-muted">
            <div
              className="h-full bg-primary transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}

        {isMobile ? (
          /* Mobile: simple compact row with progress bar at top */
          <div className="flex items-center gap-3 px-3 py-2">
            {/* Album art */}
            <button
              onClick={handleGoToRoom}
              className="relative w-11 h-11 flex-shrink-0 bg-muted overflow-hidden"
            >
              {albumArtUrl ? (
                <img
                  src={albumArtUrl}
                  alt={currentTrack.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5" />
              )}
            </button>

            {/* Track info */}
            <button onClick={handleGoToRoom} className="flex-1 min-w-0 text-left">
              <p className="text-[13px] font-medium text-foreground truncate">
                {currentTrack.title}
              </p>
              <p className="text-[11px] text-muted-foreground truncate">
                {currentTrack.artist} · {currentRoom.name}
              </p>
            </button>

            {/* Compact controls */}
            <div className="flex items-center gap-0.5 flex-shrink-0">
              <button
                onClick={togglePlayPause}
                className="p-2.5 bg-foreground text-background hover:bg-foreground/90 transition-instant rounded-full"
                title={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4 ml-0.5" />
                )}
              </button>

              <button
                onClick={skipTrack}
                className="p-2 hover:bg-muted transition-instant"
                title="Next"
              >
                <SkipForward className="w-4 h-4 text-muted-foreground" />
              </button>

              <button
                onClick={handleClose}
                className="p-2 hover:bg-muted transition-instant"
                title="Stop playing"
              >
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
          </div>
        ) : (
          /* Desktop: row layout with timeline slider */
          <div className="px-4 py-3">
            <div className="flex items-center gap-4">
              {/* Album art */}
              <button
                onClick={handleGoToRoom}
                className="relative w-12 h-12 flex-shrink-0 bg-muted overflow-hidden group"
              >
                {albumArtUrl ? (
                  <img
                    src={albumArtUrl}
                    alt={currentTrack.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5" />
                )}
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <span className="text-[10px] text-white font-medium">Open</span>
                </div>
              </button>

              {/* Track info */}
              <button
                onClick={handleGoToRoom}
                className="w-48 flex-shrink-0 text-left"
              >
                <p className="text-caption font-medium text-foreground truncate">
                  {currentTrack.title}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {currentTrack.artist} · {currentRoom.name}
                </p>
              </button>

              {/* Timeline slider - desktop */}
              <div className="flex-1 flex items-center gap-3 min-w-0">
                <span className="text-[11px] text-muted-foreground tabular-nums w-10 text-right">
                  {formatTime(currentTime)}
                </span>
                <Slider
                  value={[progress]}
                  max={100}
                  step={0.1}
                  onValueChange={handleSeek}
                  className="flex-1 [&_[data-radix-slider-track]]:h-1 [&_[data-radix-slider-range]]:h-1 [&_[data-radix-slider-thumb]]:h-3 [&_[data-radix-slider-thumb]]:w-3"
                />
                <span className="text-[11px] text-muted-foreground tabular-nums w-10">
                  {formatTime(duration)}
                </span>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  onClick={() => setIsMuted(!isMuted)}
                  className="p-2 hover:bg-muted transition-instant"
                  title={isMuted ? "Unmute" : "Mute"}
                >
                  {isMuted ? (
                    <VolumeX className="w-4 h-4 text-muted-foreground" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-muted-foreground" />
                  )}
                </button>

                <button
                  onClick={previousTrack}
                  className="p-2 hover:bg-muted transition-instant"
                  title="Previous"
                >
                  <SkipBack className="w-4 h-4 text-muted-foreground" />
                </button>

                <button
                  onClick={togglePlayPause}
                  className="p-2 bg-foreground text-background hover:bg-foreground/90 transition-instant"
                  title={isPlaying ? "Pause" : "Play"}
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                </button>

                <button
                  onClick={skipTrack}
                  className="p-2 hover:bg-muted transition-instant"
                  title="Next"
                >
                  <SkipForward className="w-4 h-4 text-muted-foreground" />
                </button>

                <button
                  onClick={handleClose}
                  className="p-2 hover:bg-muted transition-instant ml-1"
                  title="Stop playing"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
};

export default MiniPlayer;
