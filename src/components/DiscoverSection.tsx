import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { RefreshCw, Play, Music, Sparkles, ChevronLeft, ChevronRight, Users, X } from "lucide-react";
import { motion } from "framer-motion";
import { useDiscoverPlaylists, useDiscoverPlaylistTracks } from "@/hooks/useDiscoverPlaylists";
import { Track } from "@/types/room";
import { useIsMobile } from "@/hooks/use-mobile";
import { getPlaylistCover } from "@/lib/genreCovers";
import AlbumArtImage from "./AlbumArtImage";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerClose,
} from "@/components/ui/drawer";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

interface DiscoverSectionProps {
  onPlayTrack?: (track: Track) => void;
  onQueueTracks?: (tracks: Track[]) => void;
}

// Upgrade YouTube thumbnail to higher quality
const getHighQualityThumbnail = (url: string | null): string | null => {
  if (!url) return null;
  
  const videoIdMatch = url.match(/\/vi\/([^/]+)\//);
  if (videoIdMatch) {
    const videoId = videoIdMatch[1];
    return `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
  }
  
  return url;
};

// Fallback to lower quality if maxres doesn't exist
const handleImageError = (e: React.SyntheticEvent<HTMLImageElement>) => {
  const img = e.currentTarget;
  const src = img.src;
  
  if (src.includes('maxresdefault')) {
    img.src = src.replace('maxresdefault', 'hqdefault');
  } else if (src.includes('hqdefault')) {
    img.src = src.replace('hqdefault', 'mqdefault');
  }
};

interface CarouselProps {
  children: React.ReactNode;
  label: string;
}

const Carousel = ({ children, label }: CarouselProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScroll = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setCanScrollLeft(scrollLeft > 0);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
  };

  const scroll = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return;
    const scrollAmount = 300;
    scrollRef.current.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth'
    });
  };

  return (
    <div className="relative group -mr-4 sm:-mr-8">
      <h4 className="text-caption uppercase tracking-wider text-muted-foreground mb-3 pr-4 sm:pr-8">{label}</h4>
      
      {canScrollLeft && (
        <button
          onClick={() => scroll('left')}
          className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-card/90 border border-border flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-muted"
          style={{ marginTop: '12px' }}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}
      {canScrollRight && (
        <button
          onClick={() => scroll('right')}
          className="absolute right-4 sm:right-8 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-card/90 border border-border flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-muted"
          style={{ marginTop: '12px' }}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}


      <div
        ref={scrollRef}
        onScroll={checkScroll}
        className="flex gap-3 overflow-x-auto overscroll-x-contain pb-2 scrollbar-hide pr-4 sm:pr-8"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {children}
      </div>
    </div>
  );
};

interface PlaylistTracksProps {
  tracks: Array<{
    id: string;
    title: string;
    artist: string;
    album: string | null;
    duration: number;
    youtube_id: string | null;
    thumbnail_url: string | null;
    channel_title: string | null;
    is_official: boolean | null;
    year: number | null;
    genre: string | null;
    mood: string | null;
    liner_notes: string | null;
  }>;
  isLoading: boolean;
  onPlayTrack: (track: Track) => void;
}

const PlaylistTracks = ({ tracks, isLoading, onPlayTrack }: PlaylistTracksProps) => {
  const handlePlay = (track: typeof tracks[0]) => {
    onPlayTrack({
      id: track.id,
      title: track.title,
      artist: track.artist,
      album: track.album || undefined,
      duration: track.duration,
      youtubeId: track.youtube_id || undefined,
      thumbnailUrl: track.thumbnail_url || undefined,
      channelTitle: track.channel_title || undefined,
      isOfficial: track.is_official || undefined,
      year: track.year || undefined,
      genre: track.genre || undefined,
      mood: track.mood || undefined,
      linerNotes: track.liner_notes || undefined,
    });
  };

  if (isLoading) {
    return (
      <div className="py-12 text-center">
        <RefreshCw className="w-4 h-4 animate-spin text-muted-foreground mx-auto" />
      </div>
    );
  }

  if (tracks.length === 0) {
    return (
      <p className="text-caption text-muted-foreground text-center py-12">
        No tracks in this playlist
      </p>
    );
  }

  return (
    <div className="space-y-px">
      {tracks.map((track, index) => (
        <motion.div
          key={track.id}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: index * 0.03 }}
          className="flex items-center gap-3 p-3 hover:bg-muted/50 transition-colors group cursor-pointer"
          onClick={() => handlePlay(track)}
        >
          {/* Thumbnail */}
          <div className="relative w-12 h-12 flex-shrink-0 overflow-hidden">
            <AlbumArtImage
              src={getHighQualityThumbnail(track.thumbnail_url) || track.thumbnail_url}
              alt={track.title}
              artist={track.artist}
              title={track.title}
              size="md"
              className="w-full h-full"
            />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <Play className="w-5 h-5 text-white" />
            </div>
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <p className="text-body text-foreground truncate">{track.title}</p>
            <p className="text-caption text-muted-foreground truncate">
              {track.artist}
              {track.album && ` • ${track.album}`}
            </p>
          </div>

          {/* Duration */}
          <span className="text-caption text-muted-foreground flex-shrink-0">
            {Math.floor(track.duration / 60)}:{String(track.duration % 60).padStart(2, "0")}
          </span>
        </motion.div>
      ))}
    </div>
  );
};

const DiscoverSection = ({ onPlayTrack, onQueueTracks }: DiscoverSectionProps) => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { playlists, isLoading, isRefreshing, refreshPlaylists } = useDiscoverPlaylists();
  const [selectedPlaylist, setSelectedPlaylist] = useState<typeof playlists[0] | null>(null);
  const { tracks, isLoading: isLoadingTracks } = useDiscoverPlaylistTracks(selectedPlaylist?.id || null);

  const groupedPlaylists = playlists.reduce((acc, playlist) => {
    const category = playlist.category;
    if (!acc[category]) acc[category] = [];
    acc[category].push(playlist);
    return acc;
  }, {} as Record<string, typeof playlists>);

  const categoryLabels: Record<string, string> = {
    new_releases: "Fresh Drops",
    genre: "Genres",
    mood: "Vibes",
  };

  const handlePlayTrack = (track: Track) => {
    onPlayTrack?.(track);
  };

  const handleJoinRoom = () => {
    if (!selectedPlaylist?.room_id) return;
    setSelectedPlaylist(null);
    navigate(`/room/${selectedPlaylist.room_id}`);
  };

  const handleClose = () => {
    setSelectedPlaylist(null);
  };

  if (isLoading && playlists.length === 0) {
    return (
      <div className="py-8 text-center">
        <div className="inline-flex items-center gap-2 text-muted-foreground">
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span className="text-caption">Loading discover playlists...</span>
        </div>
      </div>
    );
  }

  const TracksPanel = () => (
    <PlaylistTracks
      tracks={tracks}
      isLoading={isLoadingTracks}
      onPlayTrack={handlePlayTrack}
    />
  );

  return (
    <>
      <section className="mb-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <h3 className="text-caption uppercase tracking-wider text-muted-foreground">Discover</h3>
          </div>
          <button
            onClick={() => refreshPlaylists()}
            disabled={isRefreshing}
            className="text-link text-caption text-muted-foreground hover:text-foreground flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3 h-3 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>

        {playlists.length === 0 ? (
          <div className="text-center py-12 border border-border bg-card/50">
            <Music className="w-6 h-6 text-muted-foreground mx-auto mb-3" />
            <p className="text-caption text-muted-foreground mb-3">No discover playlists yet</p>
            <button
              onClick={() => refreshPlaylists()}
              disabled={isRefreshing}
              className="btn-outline text-xs"
            >
              <Sparkles className="w-3 h-3" />
              <span>Generate Playlists</span>
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(categoryLabels).map(([category, label]) => {
              const categoryPlaylists = groupedPlaylists[category];
              if (!categoryPlaylists || categoryPlaylists.length === 0) return null;

              return (
                <Carousel key={category} label={label}>
                  {categoryPlaylists.map((playlist) => (
                    <button
                      key={playlist.id}
                      onClick={() => setSelectedPlaylist(playlist)}
                      className={`flex-shrink-0 relative overflow-hidden border transition-instant w-[160px] md:w-[200px] ${
                        selectedPlaylist?.id === playlist.id
                          ? "border-primary bg-card"
                          : "border-border bg-card hover:border-foreground hover:bg-muted/50"
                      }`}
                    >
                      <div className="aspect-square w-full overflow-hidden bg-muted">
                        {(() => {
                          const coverUrl = getPlaylistCover(playlist.tag, playlist.cover_url);
                          return coverUrl ? (
                            <img
                              src={coverUrl.startsWith('/') || coverUrl.startsWith('http') 
                                ? (getHighQualityThumbnail(coverUrl) || coverUrl)
                                : coverUrl}
                              alt={playlist.name}
                              className="w-full h-full object-cover"
                              onError={handleImageError}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Music className="w-10 h-10 text-muted-foreground" />
                            </div>
                          );
                        })()}
                      </div>
                      <div className="p-3 text-left">
                        <p className="text-[13px] text-foreground font-medium truncate">
                          {playlist.name}
                        </p>
                        <p className="text-caption text-muted-foreground">
                          {playlist.track_count} tracks
                        </p>
                      </div>
                    </button>
                  ))}
                </Carousel>
              );
            })}
          </div>
        )}
      </section>

      {/* Mobile: Drawer */}
      {isMobile && (
        <Drawer open={!!selectedPlaylist} onOpenChange={(open) => !open && handleClose()}>
          <DrawerContent className="max-h-[85dvh] flex flex-col">
            <DrawerHeader className="shrink-0 border-b border-border">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {(() => {
                    const coverUrl = selectedPlaylist ? getPlaylistCover(selectedPlaylist.tag, selectedPlaylist.cover_url) : null;
                    return coverUrl && (
                      <img
                        src={coverUrl.startsWith('/') || coverUrl.startsWith('http') 
                          ? (getHighQualityThumbnail(coverUrl) || coverUrl)
                          : coverUrl}
                        alt={selectedPlaylist?.name}
                        className="w-10 h-10 object-cover"
                        onError={handleImageError}
                      />
                    );
                  })()}
                  <div>
                    <DrawerTitle className="font-serif text-heading text-left">
                      {selectedPlaylist?.name}
                    </DrawerTitle>
                    <p className="text-caption text-muted-foreground text-left">
                      {selectedPlaylist?.track_count} tracks
                    </p>
                  </div>
                </div>
                <DrawerClose asChild>
                  <button className="p-2 hover:bg-muted transition-instant">
                    <X className="w-4 h-4 text-muted-foreground" />
                  </button>
                </DrawerClose>
              </div>
            </DrawerHeader>
            <div className="overflow-y-auto overscroll-contain flex-1 min-h-0">
              <TracksPanel />
            </div>
            {/* Sticky footer */}
            <div className="shrink-0 border-t border-border px-4 py-3 bg-card pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <button
                onClick={handleJoinRoom}
                disabled={!selectedPlaylist?.room_id}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                <Users className="w-4 h-4" />
                <span>Join Room</span>
              </button>
            </div>
          </DrawerContent>
        </Drawer>
      )}

      {/* Desktop: Sheet Sidebar */}
      {!isMobile && (
        <Sheet open={!!selectedPlaylist} onOpenChange={(open) => !open && handleClose()}>
          <SheetContent side="right" className="w-full max-w-md p-0 flex flex-col">
            <SheetHeader className="flex-shrink-0 px-6 py-5 border-b border-border space-y-0">
              <div className="flex items-start gap-4">
                {selectedPlaylist && (() => {
                  const coverUrl = getPlaylistCover(selectedPlaylist.tag, selectedPlaylist.cover_url);
                  return coverUrl && (
                    <img
                      src={coverUrl.startsWith('/') || coverUrl.startsWith('http') 
                        ? (getHighQualityThumbnail(coverUrl) || coverUrl)
                        : coverUrl}
                      alt={selectedPlaylist.name}
                      className="w-[100px] h-[100px] object-cover flex-shrink-0"
                      onError={handleImageError}
                    />
                  );
                })()}
                <div className="flex-1 min-w-0 text-left">
                  <SheetTitle className="font-serif text-heading text-foreground">
                    {selectedPlaylist?.name}
                  </SheetTitle>
                  <p className="text-caption text-muted-foreground mt-1">
                    {selectedPlaylist?.track_count} tracks • {selectedPlaylist?.description}
                  </p>
                </div>
              </div>
            </SheetHeader>

            {/* Tracks list */}
            <div className="flex-1 overflow-y-auto overscroll-contain min-h-0">
              <TracksPanel />
            </div>

            {/* Sticky footer with Join Room */}
            <div className="flex-shrink-0 border-t border-border px-6 py-4 bg-card">
              <button
                onClick={handleJoinRoom}
                disabled={!selectedPlaylist?.room_id}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                <Users className="w-4 h-4" />
                <span>Join Room</span>
              </button>
            </div>
          </SheetContent>
        </Sheet>
      )}
    </>
  );
};

export default DiscoverSection;
