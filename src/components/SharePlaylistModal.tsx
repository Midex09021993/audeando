import { useState } from "react";
import { Copy, Check, Globe, Lock, ExternalLink } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { SHARE_URLS } from "@/lib/constants";

interface SharePlaylistModalProps {
  isOpen: boolean;
  onClose: () => void;
  playlistId: string;
  playlistName: string;
  shortCode: string | null;
  isPublic: boolean;
  onTogglePublic: (isPublic: boolean) => Promise<void>;
}

const SharePlaylistModal = ({
  isOpen,
  onClose,
  playlistName,
  shortCode,
  isPublic,
  onTogglePublic,
}: SharePlaylistModalProps) => {
  const [isUpdating, setIsUpdating] = useState(false);
  const [copied, setCopied] = useState(false);

  // Use short link if available, otherwise fall back to full URL
  const shareUrl = shortCode ? SHARE_URLS.playlist(shortCode) : `${SHARE_URLS.playlist("")}`.replace(/\/p\/$/, "/playlist");

  const handleTogglePublic = async (checked: boolean) => {
    setIsUpdating(true);
    try {
      await onTogglePublic(checked);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareUrl).then(
      () => {
        setCopied(true);
        toast.success("Link copied to clipboard");
        setTimeout(() => setCopied(false), 2000);
      },
      () => toast.error("Failed to copy link")
    );
  };

  const handleOpenLink = () => {
    window.open(shareUrl, "_blank");
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share Playlist</DialogTitle>
          <DialogDescription>
            Make "{playlistName}" accessible to anyone with the link
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Public toggle */}
          <div className="flex items-center justify-between gap-4 p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-3">
              {isPublic ? (
                <Globe className="w-5 h-5 text-primary" />
              ) : (
                <Lock className="w-5 h-5 text-muted-foreground" />
              )}
              <div>
                <Label htmlFor="public-toggle" className="text-sm font-medium">
                  {isPublic ? "Public" : "Private"}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {isPublic
                    ? "Anyone with the link can view"
                    : "Only you can see this playlist"}
                </p>
              </div>
            </div>
            <Switch
              id="public-toggle"
              checked={isPublic}
              onCheckedChange={handleTogglePublic}
              disabled={isUpdating}
            />
          </div>

          {/* Share link */}
          {isPublic && (
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">Share link</Label>
              <div className="flex gap-2">
                <Input
                  value={shareUrl}
                  readOnly
                  className="flex-1 text-sm bg-muted/30"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleCopyLink}
                  className="shrink-0"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleOpenLink}
                  className="shrink-0"
                >
                  <ExternalLink className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}

          {!isPublic && (
            <p className="text-sm text-muted-foreground text-center">
              Toggle the switch above to generate a shareable link
            </p>
          )}

        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SharePlaylistModal;
