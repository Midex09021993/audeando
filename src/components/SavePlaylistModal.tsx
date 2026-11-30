import { useState } from "react";
import { X, Music } from "lucide-react";
import { Track } from "@/types/room";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { usePlaylistManager } from "@/hooks/usePlaylistManager";
import { useAuth } from "@/hooks/useAuth";
import { usePageScrollLock } from "@/hooks/usePageScrollLock";

interface SavePlaylistModalProps {
  isOpen: boolean;
  onClose: () => void;
  playedTracks: Track[];
  currentTrack: Track | null;
  upcomingTracks: Track[];
}

const SavePlaylistModal = ({
  isOpen,
  onClose,
  playedTracks,
  currentTrack,
  upcomingTracks,
}: SavePlaylistModalProps) => {
  const { user } = useAuth();
  const { createPlaylist } = usePlaylistManager();
  const [name, setName] = useState("");
  const [includePlayed, setIncludePlayed] = useState(true);
  const [includeCurrent, setIncludeCurrent] = useState(true);
  const [includeUpcoming, setIncludeUpcoming] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  usePageScrollLock(isOpen);

  if (!isOpen) return null;

  const totalTracks =
    (includePlayed ? playedTracks.length : 0) +
    (includeCurrent && currentTrack ? 1 : 0) +
    (includeUpcoming ? upcomingTracks.length : 0);

  const handleSave = async () => {
    if (!name.trim() || totalTracks === 0) return;

    setIsSaving(true);
    try {
      const tracks: Track[] = [];
      if (includePlayed) tracks.push(...playedTracks);
      if (includeCurrent && currentTrack) tracks.push(currentTrack);
      if (includeUpcoming) tracks.push(...upcomingTracks);

      await createPlaylist(name.trim(), tracks);
      onClose();
      setName("");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-background/80 z-50"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-card border border-border z-50">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-border">
          <h3 className="font-serif text-heading text-foreground">Save as Playlist</h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted transition-instant"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-6">
          {!user ? (
            <div className="text-center py-8">
              <Music className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-muted-foreground mb-2">Sign in to save playlists</p>
              <p className="text-caption text-muted-foreground/60">
                Your playlists will be saved to your account
              </p>
            </div>
          ) : (
            <>
              {/* Name input */}
              <div className="mb-6">
                <Label htmlFor="playlist-name" className="text-caption text-muted-foreground mb-2 block">
                  Playlist Name
                </Label>
                <Input
                  id="playlist-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="My Playlist"
                  className="bg-background"
                  autoFocus
                />
              </div>

              {/* Track selection */}
              <div className="space-y-3 mb-6">
                <p className="text-caption text-muted-foreground uppercase tracking-wider">
                  Include
                </p>

                {playedTracks.length > 0 && (
                  <label className="flex items-center gap-3 cursor-pointer">
                    <Checkbox
                      checked={includePlayed}
                      onCheckedChange={(checked) => setIncludePlayed(checked === true)}
                    />
                    <span className="text-body">
                      Played tracks ({playedTracks.length})
                    </span>
                  </label>
                )}

                {currentTrack && (
                  <label className="flex items-center gap-3 cursor-pointer">
                    <Checkbox
                      checked={includeCurrent}
                      onCheckedChange={(checked) => setIncludeCurrent(checked === true)}
                    />
                    <span className="text-body">
                      Current track
                    </span>
                  </label>
                )}

                {upcomingTracks.length > 0 && (
                  <label className="flex items-center gap-3 cursor-pointer">
                    <Checkbox
                      checked={includeUpcoming}
                      onCheckedChange={(checked) => setIncludeUpcoming(checked === true)}
                    />
                    <span className="text-body">
                      Upcoming tracks ({upcomingTracks.length})
                    </span>
                  </label>
                )}
              </div>

              {/* Total */}
              <div className="flex items-center justify-between py-3 border-t border-border mb-6">
                <span className="text-caption text-muted-foreground">Total tracks</span>
                <span className="text-body font-medium">{totalTracks}</span>
              </div>

              {/* Actions */}
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={onClose}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={!name.trim() || totalTracks === 0 || isSaving}
                  className="flex-1"
                >
                  {isSaving ? "Saving..." : "Save"}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default SavePlaylistModal;
