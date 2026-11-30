import { useState, useEffect, useCallback } from "react";
import { Plus, Music, RotateCcw, Repeat, Repeat1, ListMusic, ListPlus } from "lucide-react";
import { Track } from "@/types/room";
import TrackSearch from "./TrackSearch";
import SavePlaylistModal from "./SavePlaylistModal";
import ImportPlaylistModal from "./ImportPlaylistModal";
import { RepeatMode } from "@/contexts/GlobalPlayerContext";
import { supabase } from "@/integrations/supabase/client";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Cache for album art
const artworkCache = new Map<string, string>();

// Check if URL is a YouTube thumbnail
const isYouTubeThumbnail = (url?: string) => {
  if (!url) return false;
  return url.includes('ytimg.com') || url.includes('youtube.com');
};

interface FlipCardProps {
  isFlipped: boolean;
  onFlip: () => void;
  currentTrack: Track | null;
  queue: Track[];
  history?: Track[];
  onAddTrack: (track: Track) => void | Promise<void>;
  onSelectTrack?: (trackId: string) => void | Promise<void>;
  onSelectFromHistory?: (trackId: string) => void | Promise<void>;
  isPlaying: boolean;
  isMuted: boolean;
  autoPlay?: boolean;
  onAutoPlayChange?: (value: boolean) => void;
  canAddTracks?: boolean;
  repeatMode?: RepeatMode;
  onRepeatModeChange?: (mode: RepeatMode) => void;
}

const FlipCard = ({
  isFlipped,
  onFlip,
  currentTrack,
  queue,
  history = [],
  onAddTrack,
  onSelectTrack,
  onSelectFromHistory,
  isPlaying,
  isMuted,
  autoPlay,
  onAutoPlayChange,
  canAddTracks = true,
  repeatMode = "off",
  onRepeatModeChange,
}: FlipCardProps) => {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [albumArtUrl, setAlbumArtUrl] = useState<string | undefined>(currentTrack?.thumbnailUrl);
  const [isFetchingArt, setIsFetchingArt] = useState(false);

  // Fetch album art from iTunes as fallback
  const fetchAlbumArt = useCallback(async () => {
    if (!currentTrack?.artist || isFetchingArt) return;

    const cacheKey = `${currentTrack.artist}-${currentTrack.album || currentTrack.title}`;
    
    // Check cache first
    if (artworkCache.has(cacheKey)) {
      const cachedUrl = artworkCache.get(cacheKey);
      if (cachedUrl) {
        setAlbumArtUrl(cachedUrl);
      }
      return;
    }

    setIsFetchingArt(true);

    try {
      const { data, error } = await supabase.functions.invoke('fetch-album-art', {
        body: { 
          artist: currentTrack.artist, 
          album: currentTrack.album, 
          title: currentTrack.title 
        },
      });

      if (!error && data?.success && data?.artworkUrl) {
        artworkCache.set(cacheKey, data.artworkUrl);
        setAlbumArtUrl(data.artworkUrl);
      } else {
        // Cache failure to avoid repeated requests
        artworkCache.set(cacheKey, currentTrack.thumbnailUrl || '');
      }
    } catch (err) {
      console.error('Failed to fetch album art:', err);
    } finally {
      setIsFetchingArt(false);
    }
  }, [currentTrack, isFetchingArt]);

  // Proactively fetch better art when track changes
  useEffect(() => {
    if (!currentTrack) {
      setAlbumArtUrl(undefined);
      return;
    }

    const cacheKey = `${currentTrack.artist}-${currentTrack.album || currentTrack.title}`;
    
    // Check cache first
    if (artworkCache.has(cacheKey)) {
      const cachedUrl = artworkCache.get(cacheKey);
      if (cachedUrl) {
        setAlbumArtUrl(cachedUrl);
        return;
      }
    }

    setAlbumArtUrl(currentTrack.thumbnailUrl);

    // Proactively fetch if no image or just a YouTube thumbnail
    if (!currentTrack.thumbnailUrl || isYouTubeThumbnail(currentTrack.thumbnailUrl)) {
      fetchAlbumArt();
    }
  }, [currentTrack, fetchAlbumArt]);

  const cycleRepeatMode = () => {
    if (!onRepeatModeChange) return;
    const modes: RepeatMode[] = ["off", "all", "one"];
    const currentIndex = modes.indexOf(repeatMode);
    const nextMode = modes[(currentIndex + 1) % modes.length];
    onRepeatModeChange(nextMode);
  };

  const getRepeatIcon = () => {
    if (repeatMode === "one") {
      return <Repeat1 className="w-4 h-4" />;
    }
    return <Repeat className="w-4 h-4" />;
  };

  const getRepeatTooltip = () => {
    switch (repeatMode) {
      case "off":
        return "Repeat: Off";
      case "all":
        return "Repeat: All";
      case "one":
        return "Repeat: One";
      default:
        return "Repeat";
    }
  };

  return (
    <div className="min-h-[50vh] md:min-h-[55vh] lg:min-h-[60vh] lg:flex-1 flex items-center justify-center relative overflow-hidden film-grain-animated">
      {/* Background image - atmospheric vibe */}
      {albumArtUrl && (
        <div 
          className="absolute inset-0"
          style={{
            backgroundImage: `url(${albumArtUrl})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            filter: 'blur(40px) saturate(1.5)',
            transform: 'scale(1.2)',
          }}
        />
      )}
      
      {/* Adaptive overlay - works for both light and dark images */}
      <div 
        className="absolute inset-0"
        style={{
          background: `
            radial-gradient(ellipse at center, 
              hsla(var(--background) / 0.3) 0%, 
              hsla(var(--background) / 0.5) 100%
            ),
            linear-gradient(to bottom,
              hsla(var(--background) / 0.4) 0%,
              hsla(var(--background) / 0.4) 50%,
              hsla(var(--background) / 0.4) 100%
            )
          `,
        }}
      />
      
      {/* Flip container - responsive to container height */}
      <div 
        className="relative w-[min(70vw,38vh)] h-[min(70vw,38vh)] sm:w-[min(55vw,40vh)] sm:h-[min(55vw,40vh)] md:w-[min(45vw,45vh)] md:h-[min(45vw,45vh)] lg:w-[min(28vw,52vh)] lg:h-[min(28vw,52vh)] cursor-pointer z-10"
        style={{ perspective: "1000px" }}
        onClick={onFlip}
      >
        <div
          className="relative w-full h-full transition-transform duration-500"
          style={{
            transformStyle: "preserve-3d",
            transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
          }}
        >
          {/* Front - Realistic Vinyl */}
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ backfaceVisibility: "hidden" }}
          >
            <div className="relative w-full h-full group flex items-center justify-center">
              {/* Vinyl record */}
              <div
                className={`relative w-full h-full rounded-full ${
                  isPlaying && !isMuted ? "animate-vinyl-slow" : ""
                }`}
                style={{
                  background: `
                    radial-gradient(circle at 50% 50%, 
                      transparent 0%, 
                      transparent 14%,
                      hsl(200 30% 8%) 14.5%,
                      hsl(200 30% 8%) 100%
                    )
                  `,
                  boxShadow: `
                    inset 0 0 60px rgba(0,0,0,0.8),
                    0 4px 30px rgba(0,0,0,0.5),
                    0 0 0 1px rgba(255,255,255,0.05)
                  `,
                }}
              >
                {/* Vinyl texture - marbled/swirl effect */}
                <div 
                  className="absolute inset-0 rounded-full overflow-hidden"
                  style={{
                    background: `
                      conic-gradient(
                        from 0deg at 50% 50%,
                        hsl(200 40% 12%) 0deg,
                        hsl(195 35% 18%) 30deg,
                        hsl(200 30% 10%) 60deg,
                        hsl(190 40% 15%) 90deg,
                        hsl(200 35% 12%) 120deg,
                        hsl(195 30% 16%) 150deg,
                        hsl(200 40% 10%) 180deg,
                        hsl(190 35% 14%) 210deg,
                        hsl(200 30% 12%) 240deg,
                        hsl(195 40% 16%) 270deg,
                        hsl(200 35% 11%) 300deg,
                        hsl(190 30% 15%) 330deg,
                        hsl(200 40% 12%) 360deg
                      )
                    `,
                    opacity: 0.7,
                  }}
                />
                
                {/* Additional swirl layer for depth */}
                <div 
                  className="absolute inset-0 rounded-full"
                  style={{
                    background: `
                      radial-gradient(ellipse 120% 80% at 30% 40%, 
                        hsla(195 50% 25% / 0.3) 0%, 
                        transparent 50%
                      ),
                      radial-gradient(ellipse 100% 120% at 70% 60%, 
                        hsla(200 40% 20% / 0.25) 0%, 
                        transparent 40%
                      )
                    `,
                  }}
                />

                {/* Vinyl grooves - multiple rings */}
                {[...Array(40)].map((_, i) => {
                  const radius = 16 + i * 2;
                  if (radius > 85) return null;
                  return (
                    <div
                      key={i}
                      className="absolute rounded-full pointer-events-none"
                      style={{ 
                        inset: `${radius}%`,
                        border: '0.5px solid',
                        borderColor: i % 3 === 0 
                          ? 'hsla(0 0% 100% / 0.04)' 
                          : 'hsla(0 0% 0% / 0.15)',
                      }}
                    />
                  );
                })}

                {/* Shine/reflection overlay */}
                <div 
                  className="absolute inset-0 rounded-full pointer-events-none"
                  style={{
                    background: `
                      linear-gradient(
                        135deg,
                        hsla(0 0% 100% / 0.08) 0%,
                        transparent 40%,
                        transparent 60%,
                        hsla(0 0% 100% / 0.03) 100%
                      )
                    `,
                  }}
                />

                {/* Edge highlight */}
                <div 
                  className="absolute inset-0 rounded-full pointer-events-none"
                  style={{
                    boxShadow: `
                      inset 0 1px 0 hsla(0 0% 100% / 0.1),
                      inset 0 -1px 0 hsla(0 0% 0% / 0.3)
                    `,
                  }}
                />

                {/* Center label with album art */}
                <div 
                  className="absolute rounded-full overflow-hidden"
                  style={{ 
                    inset: '32%',
                    boxShadow: `
                      0 0 0 2px hsla(0 0% 0% / 0.5),
                      0 0 10px hsla(0 0% 0% / 0.3),
                      inset 0 1px 0 hsla(0 0% 100% / 0.1)
                    `,
                  }}
                >
                  {albumArtUrl ? (
                    <img
                      src={albumArtUrl}
                      alt={currentTrack?.title}
                      className="w-full h-full object-cover"
                      onError={() => {
                        if (!isFetchingArt) fetchAlbumArt();
                      }}
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center">
                      <Music className="w-6 h-6 text-muted-foreground/40" />
                    </div>
                  )}
                  
                  {/* Label overlay for authentic look */}
                  <div 
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background: `
                        radial-gradient(circle at 30% 30%, 
                          hsla(0 0% 100% / 0.15) 0%, 
                          transparent 50%
                        )
                      `,
                    }}
                  />
                </div>

                {/* Center spindle hole */}
                <div 
                  className="absolute rounded-full"
                  style={{ 
                    inset: '48%',
                    background: 'hsl(var(--background))',
                    boxShadow: `
                      inset 0 1px 2px hsla(0 0% 0% / 0.5),
                      0 0 0 1px hsla(0 0% 0% / 0.3)
                    `,
                  }}
                />
              </div>
              
              {/* Flip hint */}
              <div className="absolute bottom-3 right-3 text-caption text-muted-foreground opacity-0 group-hover:opacity-100 transition-instant bg-background/80 px-2 py-1">
                Click for queue
              </div>
            </div>
          </div>

          {/* Back - Queue */}
          <div
            className="absolute inset-0 border border-border bg-card overflow-hidden"
            style={{
              backfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h4>Queue</h4>
              <TooltipProvider delayDuration={300}>
                <div className="flex items-center gap-1">
                  {(queue.length > 0 || history.length > 0 || currentTrack) && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsSaveModalOpen(true);
                          }}
                          className="p-1.5 hover:bg-muted transition-instant"
                        >
                          <ListMusic className="w-4 h-4 text-muted-foreground" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">
                        <p>Save as playlist</p>
                      </TooltipContent>
                    </Tooltip>
                  )}
                  {onRepeatModeChange && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            cycleRepeatMode();
                          }}
                          className={`p-1.5 hover:bg-muted transition-instant ${
                            repeatMode !== "off" ? "text-primary" : "text-muted-foreground"
                          }`}
                        >
                          {getRepeatIcon()}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">
                        <p>{getRepeatTooltip()}</p>
                      </TooltipContent>
                    </Tooltip>
                  )}
                  {canAddTracks && (
                    <>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsImportModalOpen(true);
                            }}
                            className="p-1.5 hover:bg-muted transition-instant"
                          >
                            <ListPlus className="w-4 h-4 text-muted-foreground" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">
                          <p>Import playlist</p>
                        </TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsSearchOpen(true);
                            }}
                            className="p-1.5 hover:bg-muted transition-instant"
                          >
                            <Plus className="w-4 h-4 text-muted-foreground" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">
                          <p>Add track</p>
                        </TooltipContent>
                      </Tooltip>
                    </>
                  )}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onFlip();
                        }}
                        className="p-1.5 hover:bg-muted transition-instant"
                      >
                        <RotateCcw className="w-4 h-4 text-muted-foreground" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">
                      <p>Back to vinyl</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
              </TooltipProvider>
            </div>

            {/* Queue list with history */}
            <div className="overflow-y-auto" style={{ height: "calc(100% - 53px)" }}>
              {/* History section */}
              {history.length > 0 && (
                <div>
                  <div className="px-5 py-2 bg-muted/50 border-b border-border">
                    <span className="text-label text-muted-foreground uppercase tracking-wider">
                      Previously Played
                    </span>
                  </div>
                  {history.map((track) => (
                    <div
                      key={`history-${track.id}`}
                      className="flex items-center gap-3 px-5 py-3 border-b border-border hover:bg-muted transition-instant cursor-pointer opacity-60 hover:opacity-100"
                      role={onSelectFromHistory ? "button" : undefined}
                      tabIndex={onSelectFromHistory ? 0 : undefined}
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (!onSelectFromHistory) return;
                        await onSelectFromHistory(track.id);
                      }}
                      onKeyDown={async (e) => {
                        if (!onSelectFromHistory) return;
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          await onSelectFromHistory(track.id);
                        }
                      }}
                    >
                      {/* Play indicator */}
                      <span className="text-caption text-muted-foreground w-4 text-center">
                        ↩
                      </span>

                      {/* Thumbnail */}
                      {track.thumbnailUrl ? (
                        <img
                          src={track.thumbnailUrl}
                          alt={track.title}
                          className="w-8 h-8 object-cover border border-border grayscale"
                        />
                      ) : (
                        <div className="w-8 h-8 border border-border flex items-center justify-center bg-muted">
                          <Music className="w-3 h-3 text-muted-foreground/50" />
                        </div>
                      )}

                      {/* Track info */}
                      <div className="flex-1 min-w-0">
                        <p className="text-caption text-foreground truncate">
                          {track.title}
                        </p>
                        <p className="text-label text-muted-foreground truncate">
                          {track.artist}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Up Next section */}
              {queue.length > 0 && (
                <div>
                  <div className="px-5 py-2 bg-muted/50 border-b border-border">
                    <span className="text-label text-muted-foreground uppercase tracking-wider">
                      Up Next
                    </span>
                  </div>
                  {queue.map((track, index) => (
                    <div
                      key={track.id}
                      className="flex items-center gap-3 px-5 py-3 border-b border-border hover:bg-muted transition-instant cursor-pointer"
                      role={onSelectTrack ? "button" : undefined}
                      tabIndex={onSelectTrack ? 0 : undefined}
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (!onSelectTrack) return;
                        await onSelectTrack(track.id);
                      }}
                      onKeyDown={async (e) => {
                        if (!onSelectTrack) return;
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          await onSelectTrack(track.id);
                        }
                      }}
                    >
                      {/* Track number */}
                      <span className="text-caption text-muted-foreground w-4 text-center">
                        {index + 1}
                      </span>

                      {/* Thumbnail */}
                      {track.thumbnailUrl ? (
                        <img
                          src={track.thumbnailUrl}
                          alt={track.title}
                          className="w-8 h-8 object-cover border border-border"
                        />
                      ) : (
                        <div className="w-8 h-8 border border-border flex items-center justify-center bg-muted">
                          <Music className="w-3 h-3 text-muted-foreground/50" />
                        </div>
                      )}

                      {/* Track info */}
                      <div className="flex-1 min-w-0">
                        <p className="text-caption text-foreground truncate">
                          {track.title}
                        </p>
                        <p className="text-label text-muted-foreground truncate">
                          {track.artist}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Empty state */}
              {queue.length === 0 && history.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full text-center p-6">
                  <Music className="w-6 h-6 text-muted-foreground/30 mb-3" />
                  <p className="text-caption text-muted-foreground">Queue is empty</p>
                  {canAddTracks ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsSearchOpen(true);
                      }}
                      className="text-link text-caption mt-1"
                    >
                      Add a track
                    </button>
                  ) : (
                    <p className="text-caption text-muted-foreground/60 mt-1">
                      Only the room owner can add tracks
                    </p>
                  )}
                </div>
              )}

              {/* End of queue message with repeat hint */}
              {queue.length === 0 && history.length > 0 && (
                <div className="flex flex-col items-center justify-center p-6 text-center">
                  <p className="text-caption text-muted-foreground">End of queue</p>
                  {repeatMode === "off" && onRepeatModeChange && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRepeatModeChange("all");
                      }}
                      className="text-link text-caption mt-1 flex items-center gap-1"
                    >
                      <Repeat className="w-3 h-3" />
                      Enable repeat
                    </button>
                  )}
                  {repeatMode !== "off" && (
                    <p className="text-caption text-muted-foreground/60 mt-1">
                      Repeat {repeatMode} is on
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Track Search Modal */}
      <TrackSearch
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onAddTrack={onAddTrack}
        currentQueue={queue}
        autoPlay={autoPlay}
        onAutoPlayChange={onAutoPlayChange}
      />

      {/* Save Playlist Modal */}
      <SavePlaylistModal
        isOpen={isSaveModalOpen}
        onClose={() => setIsSaveModalOpen(false)}
        playedTracks={history}
        currentTrack={currentTrack}
        upcomingTracks={queue}
      />

      {/* Import Playlist Modal */}
      <ImportPlaylistModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={async (tracks) => {
          for (const track of tracks) {
            await onAddTrack(track);
          }
        }}
      />
    </div>
  );
};

export default FlipCard;
