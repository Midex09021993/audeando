import { useState, useEffect, useRef, useCallback } from "react";
import { Plus, Music, ListMusic, Link, X, Search, Loader2, Youtube, CheckCircle, ArrowLeft } from "lucide-react";
import { Track } from "@/types/room";
import TrackSearch from "./TrackSearch";
import ExplicitBadge from "./ExplicitBadge";
import AlbumArtImage from "./AlbumArtImage";
import SavePlaylistModal from "./SavePlaylistModal";
import { toast } from "sonner";
import { useIsMobile } from "@/hooks/use-mobile";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sheet,
  SheetContent,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface QueuePanelProps {
  isOpen: boolean;
  onClose: () => void;
  queue: Track[];
  playedTracks?: Track[];
  currentTrack?: Track | null;
  onAddTrack: (track: Track) => void | Promise<void>;
  onSelectTrack?: (trackId: string) => void | Promise<void>;
  autoPlay?: boolean;
  onAutoPlayChange?: (value: boolean) => void;
}

interface YouTubeResult {
  id: string;
  title: string;
  artist: string;
  channelTitle: string;
  thumbnailUrl: string;
  isOfficial: boolean;
  youtubeId: string;
  duration: number;
}

// Basic title/artist parsing without AI
function parseTrackInfo(rawTitle: string, channelName: string) {
  let artist = channelName.replace(/VEVO$/i, "").replace(/ - Topic$/i, "").trim();
  let title = rawTitle;
  
  const parts = rawTitle.split(" - ");
  if (parts.length >= 2) {
    artist = parts[0].trim();
    title = parts.slice(1).join(" - ").trim();
  }
  
  title = title
    .replace(/\s*[\(\[]\s*(official\s*)?(music\s*)?(video|audio|lyrics?|mv|hd|4k|visualizer|remaster(ed)?)\s*[\)\]]/gi, "")
    .replace(/\s*[\(\[]?feat\.?\s*[^\)\]]+[\)\]]/gi, "")
    .trim();
  
  return { title, artist };
}

const QueuePanel = ({ 
  isOpen, 
  onClose, 
  queue, 
  playedTracks = [],
  currentTrack = null,
  onAddTrack, 
  onSelectTrack, 
  autoPlay, 
  onAutoPlayChange 
}: QueuePanelProps) => {
  const isMobile = useIsMobile();
  const [view, setView] = useState<"queue" | "search">("queue");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  
  // Inline search state (for mobile)
  const [searchQuery, setSearchQuery] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [youtubeResults, setYoutubeResults] = useState<YouTubeResult[]>([]);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Reset view when panel closes
  useEffect(() => {
    if (!isOpen) {
      setView("queue");
      setSearchQuery("");
      setYoutubeResults([]);
    }
  }, [isOpen]);

  // Debounced YouTube search
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (!searchQuery.trim() || searchQuery.length < 2) {
      setYoutubeResults([]);
      return;
    }

    searchTimeoutRef.current = setTimeout(async () => {
      setIsLoading(true);
      try {
        const { data, error } = await supabase.functions.invoke("search-youtube", {
          body: { query: searchQuery },
        });

        if (error) throw error;

        if (data.results) {
          setYoutubeResults(data.results);
        }
      } catch (error) {
        console.error("Search error:", error);
        toast.error("Search failed. Try again.");
      } finally {
        setIsLoading(false);
      }
    }, 400);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery]);

  const isInQueue = (trackId: string) => {
    return queue.some((t) => t.id === trackId);
  };

  const addTrack = useCallback((result: YouTubeResult) => {
    if (queue.some((track) => track.id === result.id)) {
      toast.info("Already in queue");
      return;
    }

    const parsed = parseTrackInfo(result.title, result.channelTitle);

    const track: Track = {
      id: result.id,
      title: parsed.title,
      artist: parsed.artist,
      duration: result.duration,
      youtubeId: result.youtubeId,
      thumbnailUrl: result.thumbnailUrl,
      channelTitle: result.channelTitle,
      isOfficial: result.isOfficial,
    };

    onAddTrack(track);
    toast.success(`Added "${track.title}"`);
  }, [queue, onAddTrack]);

  const isYouTubeUrl = (url: string) => {
    return url.includes("youtube.com") || url.includes("youtu.be");
  };

  const handleAddFromUrl = async () => {
    if (!urlInput.trim()) return;

    if (!isYouTubeUrl(urlInput)) {
      toast.error("Please enter a valid YouTube URL");
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("parse-youtube", {
        body: { url: urlInput },
      });

      if (error) throw error;

      if (data.type === "video" && data.data) {
        const parsed = parseTrackInfo(data.data.title, data.data.artist);

        const track: Track = {
          id: `yt-${data.data.id}`,
          title: parsed.title,
          artist: parsed.artist,
          duration: data.data.duration || 240,
          youtubeId: data.data.youtubeId,
          thumbnailUrl: data.data.thumbnailUrl,
        };

        if (isInQueue(track.id)) {
          toast.info("This track is already in the queue");
        } else {
          onAddTrack(track);
          toast.success(`Added "${track.title}"`);
          setUrlInput("");
        }
      }
    } catch (error) {
      console.error("Error parsing YouTube URL:", error);
      toast.error("Failed to add track. Check the URL and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyYouTubeUrls = () => {
    const allTracks = [...playedTracks, currentTrack, ...queue].filter(Boolean) as Track[];
    const urls = allTracks
      .filter((track) => track.youtubeId)
      .map((track) => `https://youtube.com/watch?v=${track.youtubeId}`);

    if (urls.length === 0) {
      toast.error("No YouTube URLs to copy");
      return;
    }

    navigator.clipboard.writeText(urls.join("\n")).then(
      () => toast.success(`Copied ${urls.length} YouTube URL${urls.length !== 1 ? "s" : ""}`),
      () => toast.error("Failed to copy URLs")
    );
  };

  const handleAddClick = () => {
    if (isMobile) {
      setView("search");
    } else {
      setIsSearchOpen(true);
    }
  };

  const hasAnyTracks = queue.length > 0 || playedTracks.length > 0 || currentTrack;

  return (
    <>
      <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <SheetContent
          side={isMobile ? "bottom" : "right"}
          className={`p-0 flex flex-col ${isMobile ? "h-[85dvh] max-h-[85dvh]" : "w-full max-w-md"}`}
          hideCloseButton
        >
          <AnimatePresence mode="wait" initial={false}>
            {/* Queue View */}
            {view === "queue" && (
              <motion.div
                key="queue"
                initial={{ x: -20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -20, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="flex flex-col h-full"
              >
                {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-border">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Queue</span>
                  <span className="text-caption text-muted-foreground">
                    {queue.length} {queue.length === 1 ? "track" : "tracks"}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <TooltipProvider delayDuration={300}>
                    {hasAnyTracks && (
                      <>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              onClick={handleCopyYouTubeUrls}
                              className="p-2 hover:bg-muted transition-instant"
                            >
                              <Link className="w-4 h-4 text-muted-foreground" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="bottom">
                            <p>Copy YouTube URLs</p>
                          </TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              onClick={() => setIsSaveModalOpen(true)}
                              className="p-2 hover:bg-muted transition-instant"
                            >
                              <ListMusic className="w-4 h-4 text-muted-foreground" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="bottom">
                            <p>Save as playlist</p>
                          </TooltipContent>
                        </Tooltip>
                      </>
                    )}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={handleAddClick}
                          className="p-2 hover:bg-muted transition-instant"
                        >
                          <Plus className="w-4 h-4 text-muted-foreground" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">
                        <p>Add track</p>
                      </TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={onClose}
                          className="p-2 hover:bg-muted transition-instant"
                        >
                          <X className="w-4 h-4 text-muted-foreground" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">
                        <p>Close</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              </div>

              {/* Queue list */}
              <div className="flex-1 overflow-y-auto overscroll-contain">
                {queue.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center p-8">
                    <Music className="w-8 h-8 text-muted-foreground/30 mb-4" />
                    <p className="text-muted-foreground">Queue is empty</p>
                    <button
                      onClick={handleAddClick}
                      className="text-link mt-2"
                    >
                      Add a track
                    </button>
                  </div>
                ) : (
                  <div>
                    {queue.map((track, index) => (
                      <div
                        key={track.id}
                        className="flex items-center gap-4 px-6 py-4 border-b border-border hover:bg-muted transition-instant"
                        role={onSelectTrack ? "button" : undefined}
                        tabIndex={onSelectTrack ? 0 : undefined}
                        onClick={async () => {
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
                        <span className="text-caption text-muted-foreground w-6 text-center">
                          {index + 1}
                        </span>

                        {/* Thumbnail */}
                        <AlbumArtImage
                          src={track.thumbnailUrl}
                          alt={track.title}
                          artist={track.artist}
                          title={track.title}
                          size="sm"
                          className="border border-border"
                        />

                        {/* Track info */}
                        <div className="flex-1 min-w-0">
                          <p className="text-body text-foreground truncate flex items-center gap-1.5">
                            <span>{track.title}</span>
                            {track.isExplicit && <ExplicitBadge />}
                          </p>
                          <p className="text-caption text-muted-foreground truncate">
                            {track.artist}
                          </p>
                        </div>

                        {/* Duration */}
                        <span className="text-caption text-muted-foreground">
                          {Math.floor(track.duration / 60)}:{String(track.duration % 60).padStart(2, "0")}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Search View (Mobile inline) */}
          {view === "search" && isMobile && (
            <motion.div
              key="search"
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 20, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="flex flex-col h-full"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-border">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setView("queue")}
                    className="p-1 -ml-1 hover:bg-muted transition-instant"
                  >
                    <ArrowLeft className="w-4 h-4 text-muted-foreground" />
                  </button>
                  <span className="text-sm font-medium">Add Track</span>
                </div>
                <div className="flex items-center gap-2">
                  {onAutoPlayChange !== undefined && (
                    <div className="flex items-center gap-2">
                      <Switch
                        id="autoplay-mobile"
                        checked={autoPlay}
                        onCheckedChange={onAutoPlayChange}
                        className="data-[state=checked]:bg-primary scale-90"
                      />
                      <label htmlFor="autoplay-mobile" className="text-caption text-muted-foreground cursor-pointer">
                        Auto
                      </label>
                    </div>
                  )}
                  <button
                    onClick={onClose}
                    className="p-2 hover:bg-muted transition-instant"
                  >
                    <X className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>
              </div>

              {/* URL Input */}
              <div className="px-4 py-3 border-b border-border">
                <label className="text-[10px] text-muted-foreground mb-1.5 block flex items-center gap-1">
                  <Link className="w-3 h-3" />
                  Paste YouTube URL
                </label>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    placeholder="https://youtube.com/watch?v=..."
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAddFromUrl()}
                    className="flex-1 h-9 text-sm"
                    disabled={isLoading}
                  />
                  <button
                    onClick={handleAddFromUrl}
                    disabled={isLoading || !urlInput.trim()}
                    className="px-3 py-2 bg-primary/20 hover:bg-primary/40 text-primary transition-colors disabled:opacity-50"
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Search Input */}
              <div className="px-4 py-3 border-b border-border">
                <label className="text-[10px] text-muted-foreground mb-1.5 block flex items-center gap-1">
                  <Youtube className="w-3 h-3" />
                  Search YouTube
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="Search for songs, artists..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 h-9 text-sm"
                  />
                  {isLoading && (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground animate-spin" />
                  )}
                </div>
              </div>

              {/* Results */}
              <div className="flex-1 overflow-y-auto overscroll-contain">
                {youtubeResults.length === 0 && !isLoading && searchQuery.length >= 2 ? (
                  <div className="text-center py-12">
                    <Music className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                    <p className="text-muted-foreground text-caption">No results found</p>
                  </div>
                ) : youtubeResults.length === 0 && !searchQuery ? (
                  <div className="text-center py-12">
                    <Youtube className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                    <p className="text-muted-foreground text-caption">Search for music</p>
                  </div>
                ) : (
                  <div>
                    {youtubeResults.map((result) => {
                      const inQueue = isInQueue(result.id);
                      
                      return (
                        <div
                          key={result.id}
                          className={`flex items-center gap-3 px-4 py-3 border-b border-border transition-instant ${
                            inQueue 
                              ? "opacity-50" 
                              : "hover:bg-muted active:bg-muted"
                          }`}
                          onClick={() => !inQueue && addTrack(result)}
                        >
                          {/* Thumbnail */}
                          <div className="relative w-10 h-10 flex-shrink-0 bg-muted">
                            <img
                              src={result.thumbnailUrl}
                              alt={result.title}
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                            {result.isOfficial && (
                              <div className="absolute bottom-0 right-0 p-0.5 bg-primary">
                                <CheckCircle className="w-2 h-2 text-background" />
                              </div>
                            )}
                          </div>

                          {/* Track info */}
                          <div className="flex-1 min-w-0">
                            <p className="text-body text-foreground truncate">
                              {result.title}
                            </p>
                            <p className="text-caption text-muted-foreground truncate">
                              {result.artist}
                            </p>
                          </div>

                          {/* Duration / Status */}
                          {inQueue ? (
                            <span className="text-caption text-muted-foreground">Added</span>
                          ) : (
                            <>
                              <span className="text-caption text-muted-foreground">
                                {Math.floor(result.duration / 60)}:{String(result.duration % 60).padStart(2, "0")}
                              </span>
                              <Plus className="w-4 h-4 text-muted-foreground" />
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          )}
          </AnimatePresence>
        </SheetContent>
      </Sheet>

      {/* Track Search Modal - Desktop only */}
      {!isMobile && (
        <TrackSearch
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
          onAddTrack={onAddTrack}
          currentQueue={queue}
          autoPlay={autoPlay}
          onAutoPlayChange={onAutoPlayChange}
        />
      )}

      {/* Save Playlist Modal */}
      <SavePlaylistModal
        isOpen={isSaveModalOpen}
        onClose={() => setIsSaveModalOpen(false)}
        playedTracks={playedTracks}
        currentTrack={currentTrack}
        upcomingTracks={queue}
      />
    </>
  );
};

export default QueuePanel;
