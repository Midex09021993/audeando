import { useState } from "react";
import { Copy, Check, X, Share2, Download, Eye, EyeOff } from "lucide-react";
import { toPng } from "html-to-image";
import { toast } from "sonner";
import { useRef } from "react";
import { SHARE_URLS } from "@/lib/constants";
interface Profile {
  id: string;
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  website: string | null;
  twitter: string | null;
  instagram: string | null;
  spotify: string | null;
}
interface ProfileShareCardProps {
  isOpen: boolean;
  onClose: () => void;
  profile: Profile | null;
  memberSince?: string;
  recentlyListened?: {
    title: string;
    artist: string;
  } | null;
}
const ProfileShareCard = ({
  isOpen,
  onClose,
  profile,
  memberSince,
  recentlyListened
}: ProfileShareCardProps) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [showRecentlyListened, setShowRecentlyListened] = useState(true);
  if (!isOpen || !profile) return null;
  const displayName = profile.display_name || "Anonymous";
  const profileUrl = SHARE_URLS.profile(profile.user_id);
  const initials = displayName.slice(0, 2).toUpperCase();
  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(profileUrl);
    setCopied(true);
    toast.success("Profile link copied");
    setTimeout(() => setCopied(false), 2000);
  };
  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${displayName} on StereoClub`,
          text: profile.bio || `Check out ${displayName}'s profile`,
          url: profileUrl
        });
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          handleCopyLink();
        }
      }
    } else {
      handleCopyLink();
    }
  };
  const handleDownload = async () => {
    if (!cardRef.current) return;
    setIsDownloading(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        quality: 1,
        pixelRatio: 3
      });
      const link = document.createElement("a");
      link.download = `${displayName.toLowerCase().replace(/\s+/g, "-")}-profile.png`;
      link.href = dataUrl;
      link.click();
      toast.success("Card saved!");
    } catch (error) {
      console.error("Download error:", error);
      toast.error("Failed to download");
    } finally {
      setIsDownloading(false);
    }
  };
  return <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-background/90 z-50 animate-fade-in" onClick={onClose} />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[15vh] pointer-events-none">
        <div className="bg-card border border-border max-w-sm w-full pointer-events-auto animate-scale-in">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <h3 className="font-serif text-heading">Share Profile</h3>
            <button onClick={onClose} className="p-2 hover:bg-muted transition-instant">
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>

          {/* Card Preview */}
          <div className="p-5">
            <div ref={cardRef} className="relative overflow-hidden rounded-lg p-6" style={{
            background: "linear-gradient(135deg, hsl(280 60% 15%) 0%, hsl(320 50% 12%) 50%, hsl(350 45% 10%) 100%)"
          }}>
              {/* User Info */}
              <div className="flex items-start gap-4 mb-6">
                {profile.avatar_url ? <img src={profile.avatar_url} alt={displayName} className="w-16 h-16 rounded-full object-cover border-2 border-white/20" /> : <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center border-2 border-white/20">
                    <span className="text-xl font-medium text-white/80">
                      {initials}
                    </span>
                  </div>}
                <div className="flex-1 min-w-0">
                  <h2 className="text-xl font-serif text-white truncate">
                    {displayName}
                  </h2>
                  {profile.bio && <p className="text-sm text-white/60 mt-1 line-clamp-2">
                      {profile.bio}
                    </p>}
                </div>
              </div>

              {/* Details */}
              <div className="space-y-3">
                <div className="flex items-center justify-between py-2 border-t border-white/10">
                  <span className="text-xs uppercase tracking-wider text-white/40">
                    Member Since
                  </span>
                  <span className="text-sm text-white/80">
                    {memberSince || "2025"}
                  </span>
                </div>

                {showRecentlyListened && recentlyListened && <div className="py-2 border-t border-white/10">
                    <span className="text-xs uppercase tracking-wider text-white/40 block mb-1">
                      Recently Listened
                    </span>
                    <p className="text-sm text-white/80 truncate">
                      {recentlyListened.title}
                    </p>
                    <p className="text-xs text-white/50 truncate">
                      {recentlyListened.artist}
                    </p>
                  </div>}
              </div>

              {/* Branding */}
              <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-[0.2em] text-white/30">
                  SOUNDINDEX 
                </span>
                <span className="text-[10px] text-white/30">
                  soundindex.app
                </span>
              </div>
            </div>

            {/* Toggle Recently Listened */}
            {recentlyListened && <button onClick={() => setShowRecentlyListened(!showRecentlyListened)} className="mt-3 flex items-center gap-2 text-caption text-muted-foreground hover:text-foreground transition-instant">
                {showRecentlyListened ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showRecentlyListened ? "Hide" : "Show"} recently listened
              </button>}
          </div>

          {/* Actions */}
          <div className="px-5 pb-5 space-y-3">
            <div className="flex gap-3">
              <button onClick={handleCopyLink} className="flex-1 flex items-center justify-center gap-2 py-3 border border-border text-caption hover:bg-muted transition-instant">
                {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                Copy Link
              </button>
              <button onClick={handleShare} className="flex-1 flex items-center justify-center gap-2 py-3 border border-border text-caption hover:bg-muted transition-instant">
                <Share2 className="w-4 h-4" />
                Share
              </button>
            </div>
            <button onClick={handleDownload} disabled={isDownloading} className="w-full flex items-center justify-center gap-2 py-3 bg-primary text-primary-foreground text-caption font-medium hover:bg-primary/90 transition-instant disabled:opacity-50">
              <Download className="w-4 h-4" />
              {isDownloading ? "Saving..." : "Save Image"}
            </button>
          </div>
        </div>
      </div>
    </>;
};
export default ProfileShareCard;