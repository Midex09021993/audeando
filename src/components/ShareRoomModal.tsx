import { useState } from "react";
import { X, Copy, Check, RefreshCw, Loader2, Link2, Hash } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { usePageScrollLock } from "@/hooks/usePageScrollLock";
import { SHARE_URLS } from "@/lib/constants";

interface ShareRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  roomName: string;
  shareCode: string;
  onCodeRefresh: (newCode: string) => void;
}

const ShareRoomModal = ({
  isOpen,
  onClose,
  roomId,
  roomName,
  shareCode,
  onCodeRefresh,
}: ShareRoomModalProps) => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Use short link format for rooms
  const shareLink = SHARE_URLS.room(shareCode);

  usePageScrollLock(isOpen);

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(shareLink);
    setCopiedLink(true);
    toast.success("Link copied");
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(shareCode);
    setCopiedCode(true);
    toast.success("Code copied");
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleRefreshCode = async () => {
    setIsRefreshing(true);
    try {
      // Generate new code using the database function
      const { data, error } = await supabase
        .from("rooms")
        .update({ share_code: null }) // Will trigger default
        .eq("id", roomId)
        .select("share_code")
        .single();

      if (error) {
        // If update with null doesn't work, generate manually
        const newCode = Math.random().toString(36).substring(2, 8).toUpperCase();
        const { data: retryData, error: retryError } = await supabase
          .from("rooms")
          .update({ share_code: newCode })
          .eq("id", roomId)
          .select("share_code")
          .single();

        if (retryError) throw retryError;
        if (retryData) {
          onCodeRefresh(retryData.share_code);
          toast.success("Share code refreshed");
        }
      } else if (data) {
        onCodeRefresh(data.share_code);
        toast.success("Share code refreshed");
      }
    } catch (error) {
      console.error("Error refreshing code:", error);
      toast.error("Failed to refresh code");
    } finally {
      setIsRefreshing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-background/80 z-50"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed left-1/2 top-8 -translate-x-1/2 z-50 w-full max-w-sm bg-card border border-border">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-border">
          <h3 className="font-serif text-heading text-foreground">Share Room</h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted transition-instant"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-6 space-y-6">
          <p className="text-caption text-muted-foreground">
            Share this private room with friends using the link or code below.
          </p>

          {/* Share Link */}
          <div>
            <label className="font-label block mb-2 flex items-center gap-2">
              <Link2 className="w-3.5 h-3.5" />
              Share Link
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={shareLink}
                readOnly
                className="flex-1 px-3 py-2 text-caption bg-background border border-border text-foreground truncate"
              />
              <button
                onClick={handleCopyLink}
                className="btn-outline px-3"
              >
                {copiedLink ? (
                  <Check className="w-4 h-4 text-green-500" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Share Code */}
          <div>
            <label className="font-label block mb-2 flex items-center gap-2">
              <Hash className="w-3.5 h-3.5" />
              Room Code
            </label>
            <div className="flex gap-2">
              <div className="flex-1 px-4 py-3 bg-muted/50 border border-border text-center font-mono text-lg tracking-widest text-foreground">
                {shareCode}
              </div>
              <button
                onClick={handleCopyCode}
                className="btn-outline px-3"
              >
                {copiedCode ? (
                  <Check className="w-4 h-4 text-green-500" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-5 border-t border-border">
          <button
            onClick={handleRefreshCode}
            disabled={isRefreshing}
            className="btn-outline w-full justify-center"
          >
            {isRefreshing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            {isRefreshing ? "Refreshing..." : "Generate New Code"}
          </button>
          <p className="text-center text-caption text-muted-foreground mt-3">
            Previous codes will no longer work
          </p>
        </div>
      </div>
    </>
  );
};

export default ShareRoomModal;
