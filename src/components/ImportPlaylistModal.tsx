import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, ListMusic, AlertCircle, Music2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Track } from "@/types/room";
import { toast } from "sonner";

interface PlaylistVideo {
  youtubeId: string;
  title: string;
  artist: string;
  duration: number;
  thumbnailUrl?: string;
  channelTitle?: string;
}

interface ImportPlaylistModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (tracks: Track[]) => Promise<void>;
}

const ImportPlaylistModal = ({ isOpen, onClose, onImport }: ImportPlaylistModalProps) => {
  const [url, setUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playlistTitle, setPlaylistTitle] = useState<string>("");
  const [videos, setVideos] = useState<PlaylistVideo[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isImporting, setIsImporting] = useState(false);

  const handleFetchPlaylist = async () => {
    if (!url.trim()) {
      setError("Please enter a YouTube playlist URL");
      return;
    }

    setIsLoading(true);
    setError(null);
    setVideos([]);
    setPlaylistTitle("");
    setSelectedIds(new Set());

    try {
      const { data, error: fnError } = await supabase.functions.invoke("import-playlist", {
        body: { url: url.trim() },
      });

      if (fnError) throw fnError;
      if (data.error) throw new Error(data.error);

      setPlaylistTitle(data.title || "Playlist");
      setVideos(data.videos || []);
      // Select all by default
      setSelectedIds(new Set(data.videos?.map((v: PlaylistVideo) => v.youtubeId) || []));
    } catch (err) {
      console.error("Error fetching playlist:", err);
      setError(err instanceof Error ? err.message : "Failed to fetch playlist");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectAll = () => {
    if (selectedIds.size === videos.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(videos.map((v) => v.youtubeId)));
    }
  };

  const handleToggleVideo = (youtubeId: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(youtubeId)) {
      newSelected.delete(youtubeId);
    } else {
      newSelected.add(youtubeId);
    }
    setSelectedIds(newSelected);
  };

  const handleImport = async () => {
    if (selectedIds.size === 0) {
      toast.error("Please select at least one track");
      return;
    }

    setIsImporting(true);
    try {
      const selectedTracks: Track[] = videos
        .filter((v) => selectedIds.has(v.youtubeId))
        .map((v) => ({
          id: crypto.randomUUID(),
          title: v.title,
          artist: v.artist,
          duration: v.duration,
          youtubeId: v.youtubeId,
          thumbnailUrl: v.thumbnailUrl,
          channelTitle: v.channelTitle,
        }));

      await onImport(selectedTracks);
      toast.success(`Added ${selectedTracks.length} tracks to queue`);
      handleClose();
    } catch (err) {
      console.error("Error importing tracks:", err);
      toast.error("Failed to import tracks");
    } finally {
      setIsImporting(false);
    }
  };

  const handleClose = () => {
    setUrl("");
    setError(null);
    setVideos([]);
    setPlaylistTitle("");
    setSelectedIds(new Set());
    onClose();
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const allSelected = videos.length > 0 && selectedIds.size === videos.length;
  const someSelected = selectedIds.size > 0 && selectedIds.size < videos.length;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ListMusic className="w-5 h-5" />
            Import YouTube Playlist
          </DialogTitle>
          <DialogDescription>
            Paste a YouTube playlist URL to import multiple tracks at once.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 flex flex-col gap-4 min-h-0">
          {/* URL Input */}
          <div className="flex gap-2">
            <Input
              placeholder="https://youtube.com/playlist?list=..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleFetchPlaylist()}
              disabled={isLoading}
              className="flex-1"
            />
            <Button onClick={handleFetchPlaylist} disabled={isLoading || !url.trim()}>
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Fetch"}
            </Button>
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Playlist Results */}
          {videos.length > 0 && (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-medium text-foreground">{playlistTitle}</h4>
                  <p className="text-xs text-muted-foreground">{videos.length} tracks found</p>
                </div>
                <button
                  onClick={handleSelectAll}
                  className="text-xs text-primary hover:underline"
                >
                  {allSelected ? "Deselect all" : "Select all"}
                </button>
              </div>

              <ScrollArea className="flex-1 min-h-0 max-h-[300px] -mx-6 px-6">
                <div className="space-y-1">
                  {videos.map((video) => (
                    <label
                      key={video.youtubeId}
                      className="flex items-center gap-3 p-2 hover:bg-muted/50 rounded-md cursor-pointer transition-colors"
                    >
                      <Checkbox
                        checked={selectedIds.has(video.youtubeId)}
                        onCheckedChange={() => handleToggleVideo(video.youtubeId)}
                      />
                      {video.thumbnailUrl ? (
                        <img
                          src={video.thumbnailUrl}
                          alt=""
                          className="w-10 h-10 object-cover rounded"
                        />
                      ) : (
                        <div className="w-10 h-10 bg-muted rounded flex items-center justify-center">
                          <Music2 className="w-4 h-4 text-muted-foreground" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground truncate">{video.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{video.artist}</p>
                      </div>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatDuration(video.duration)}
                      </span>
                    </label>
                  ))}
                </div>
              </ScrollArea>
            </>
          )}
        </div>

        <DialogFooter className="flex-shrink-0">
          <Button variant="outline" onClick={handleClose} disabled={isImporting}>
            Cancel
          </Button>
          {videos.length > 0 && (
            <Button onClick={handleImport} disabled={isImporting || selectedIds.size === 0}>
              {isImporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Importing...
                </>
              ) : (
                `Import ${selectedIds.size} track${selectedIds.size !== 1 ? "s" : ""}`
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ImportPlaylistModal;
