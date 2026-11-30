import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, X, Plus, Music, Link, Loader2, Youtube, CheckCircle } from "lucide-react";
import { Track } from "@/types/room";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { usePageScrollLock } from "@/hooks/usePageScrollLock";

interface TrackSearchProps {
  isOpen: boolean;
  onClose: () => void;
  onAddTrack: (track: Track) => void | Promise<void>;
  currentQueue: Track[];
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
  
  // Try "Artist - Song" format
  const parts = rawTitle.split(" - ");
  if (parts.length >= 2) {
    artist = parts[0].trim();
    title = parts.slice(1).join(" - ").trim();
  }
  
  // Clean up title
  title = title
    .replace(/\s*[\(\[]\s*(official\s*)?(music\s*)?(video|audio|lyrics?|mv|hd|4k|visualizer|remaster(ed)?)\s*[\)\]]/gi, "")
    .replace(/\s*[\(\[]?feat\.?\s*[^\)\]]+[\)\]]/gi, "")
    .trim();
  
  return { title, artist };
}

const TrackSearch = ({ isOpen, onClose, onAddTrack, currentQueue, autoPlay, onAutoPlayChange }: TrackSearchProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [youtubeResults, setYoutubeResults] = useState<YouTubeResult[]>([]);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  usePageScrollLock(isOpen);

  const isYouTubeUrl = (url: string) => {
    return url.includes("youtube.com") || url.includes("youtu.be");
  };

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
    return currentQueue.some((t) => t.id === trackId);
  };

  const addTrack = useCallback((result: YouTubeResult) => {
    if (currentQueue.some((track) => track.id === result.id)) {
      toast.info("Already in queue");
      return;
    }

    // Parse track info locally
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
  }, [currentQueue, onAddTrack]);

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
        // Parse locally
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

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 bg-background/80 backdrop-blur-md z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          {/* Modal - full screen on mobile, centered on desktop */}
          <motion.div
            className="fixed inset-0 sm:inset-x-4 sm:top-[8%] sm:bottom-[8%] z-50 sm:mx-auto sm:max-w-lg bg-card sm:glass-warm sm:rounded-2xl border-0 sm:border sm:border-border/50 overflow-hidden flex flex-col"
            initial={{ opacity: 0, y: "100%" }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 sm:px-5 py-4 sm:py-4 border-b border-border/30 bg-card/80 backdrop-blur-sm">
              <div className="flex items-center gap-3 sm:gap-4">
                <button
                  onClick={onClose}
                  className="p-2 -ml-2 rounded-full hover:bg-muted transition-colors sm:hidden"
                >
                  <X className="w-5 h-5 text-muted-foreground" />
                </button>
                <h3 className="font-serif text-lg sm:text-xl text-foreground">Add to Queue</h3>
              </div>
              <div className="flex items-center gap-2">
                {onAutoPlayChange !== undefined && (
                  <div className="flex items-center gap-2">
                    <Switch
                      id="autoplay"
                      checked={autoPlay}
                      onCheckedChange={onAutoPlayChange}
                      className="data-[state=checked]:bg-primary"
                    />
                    <label htmlFor="autoplay" className="text-xs text-muted-foreground cursor-pointer hidden sm:inline">
                      Auto-play
                    </label>
                  </div>
                )}
                <button
                  onClick={onClose}
                  className="p-2 rounded-full hover:bg-muted transition-colors hidden sm:block"
                >
                  <X className="w-5 h-5 text-muted-foreground" />
                </button>
              </div>
            </div>

            {/* YouTube URL input */}
            <div className="px-4 sm:px-5 py-3 sm:py-4 border-b border-border/30">
              <label className="text-xs text-muted-foreground/70 mb-2 block flex items-center gap-1.5">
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
                  className="flex-1 bg-muted/30 border-border/30 text-foreground placeholder:text-muted-foreground/50 focus-visible:ring-primary/50"
                  disabled={isLoading}
                />
                <button
                  onClick={handleAddFromUrl}
                  disabled={isLoading || !urlInput.trim()}
                  className="px-4 py-2 rounded-lg bg-primary/20 hover:bg-primary/40 text-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Search input */}
            <div className="px-4 sm:px-5 py-3 sm:py-4">
              <label className="text-xs text-muted-foreground/70 mb-2 block flex items-center gap-1.5">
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
                  className="pl-10 bg-muted/30 border-border/30 text-foreground placeholder:text-muted-foreground/50 focus-visible:ring-primary/50"
                />
                {isLoading && (
                  <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground animate-spin" />
                )}
              </div>
            </div>

            {/* Results */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-5 pb-5">
              {youtubeResults.length === 0 && !isLoading && searchQuery.length >= 2 ? (
                <div className="text-center py-12">
                  <Music className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                  <p className="text-muted-foreground text-sm">
                    No results found
                  </p>
                </div>
              ) : youtubeResults.length === 0 && !searchQuery ? (
                <div className="text-center py-12">
                  <Youtube className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                  <p className="text-muted-foreground text-sm">
                    Search for music from official channels
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {youtubeResults.map((result, index) => {
                    const inQueue = isInQueue(result.id);
                    
                    return (
                      <motion.div
                        key={result.id}
                        className={`flex items-center gap-3 p-3 rounded-xl transition-colors group ${
                          inQueue 
                            ? "bg-muted/20 opacity-50" 
                            : "hover:bg-muted/30 cursor-pointer"
                        }`}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.03 }}
                        onClick={() => !inQueue && addTrack(result)}
                      >
                        {/* Thumbnail */}
                        <div className="relative w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 bg-muted/30">
                          <img
                            src={result.thumbnailUrl}
                            alt={result.title}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                          {result.isOfficial && (
                            <div className="absolute bottom-0.5 right-0.5 p-0.5 rounded bg-primary/90">
                              <CheckCircle className="w-2.5 h-2.5 text-background" />
                            </div>
                          )}
                        </div>

                        {/* Track info */}
                        <div className="flex-1 min-w-0">
                          <p className="text-foreground truncate text-sm font-medium">
                            {result.title}
                          </p>
                          <p className="text-muted-foreground text-xs truncate flex items-center gap-1">
                            {result.artist}
                            {result.isOfficial && (
                              <span className="text-primary/70 text-[10px]">• Official</span>
                            )}
                          </p>
                        </div>

                        {/* Duration */}
                        <span className="text-muted-foreground/50 text-xs">
                          {Math.floor(result.duration / 60)}:{String(result.duration % 60).padStart(2, "0")}
                        </span>

                        {/* Add button */}
                        {inQueue ? (
                          <span className="text-xs text-muted-foreground/50 px-2">
                            In queue
                          </span>
                        ) : (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              addTrack(result);
                            }}
                            className="p-2 rounded-full bg-primary/20 hover:bg-primary/40 transition-colors sm:opacity-0 sm:group-hover:opacity-100"
                          >
                            <Plus className="w-4 h-4 text-primary" />
                          </button>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default TrackSearch;
