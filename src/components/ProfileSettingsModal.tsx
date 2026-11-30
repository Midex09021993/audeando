import { useState, useRef, useEffect } from "react";
import { Camera, Loader2, Globe, Twitter, Instagram, Music2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useIsMobile } from "@/hooks/use-mobile";
import { useContentModeration } from "@/hooks/useContentModeration";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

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

interface ProfileSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: Profile | null;
  userId: string;
  onUpdate: (profile: Profile) => void;
}

const ProfileSettingsModal = ({
  isOpen,
  onClose,
  profile,
  userId,
  onUpdate,
}: ProfileSettingsModalProps) => {
  const isMobile = useIsMobile();
  const { quickDisplayNameCheck } = useContentModeration();
  const [displayName, setDisplayName] = useState(profile?.display_name || "");
  const [bio, setBio] = useState(profile?.bio || "");
  const [website, setWebsite] = useState(profile?.website || "");
  const [twitter, setTwitter] = useState(profile?.twitter || "");
  const [instagram, setInstagram] = useState(profile?.instagram || "");
  const [spotify, setSpotify] = useState(profile?.spotify || "");
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || "");
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync state when profile changes
  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name || "");
      setBio(profile.bio || "");
      setWebsite(profile.website || "");
      setTwitter(profile.twitter || "");
      setInstagram(profile.instagram || "");
      setSpotify(profile.spotify || "");
      setAvatarUrl(profile.avatar_url || "");
    }
  }, [profile]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error("Image must be less than 2MB");
      return;
    }

    setIsUploading(true);

    try {
      const fileExt = file.name.split(".").pop();
      const filePath = `${userId}/avatar.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      const urlWithCacheBust = `${publicUrl}?t=${Date.now()}`;
      setAvatarUrl(urlWithCacheBust);
      toast.success("Avatar uploaded");
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("Failed to upload avatar");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = async () => {
    const trimmedName = displayName.trim();
    
    // Quick local check
    if (trimmedName && !quickDisplayNameCheck(trimmedName)) {
      setNameError("Display name contains inappropriate content");
      toast.error("Please choose a different display name");
      return;
    }

    setIsSaving(true);
    setNameError(null);

    try {
      const updates = {
        display_name: trimmedName || null,
        bio: bio.trim() || null,
        website: website.trim() || null,
        twitter: twitter.trim().replace("@", "") || null,
        instagram: instagram.trim().replace("@", "") || null,
        spotify: spotify.trim() || null,
        avatar_url: avatarUrl || null,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("user_id", userId)
        .select()
        .single();

      if (error) throw error;

      onUpdate(data as Profile);
      toast.success("Profile updated");
      onClose();
    } catch (error) {
      console.error("Save error:", error);
      toast.error("Failed to save profile");
    } finally {
      setIsSaving(false);
    }
  };

  const initials = (displayName || "U").slice(0, 2).toUpperCase();

  const content = (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-6 space-y-6">
        {/* Avatar */}
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="Avatar"
                className="w-24 h-24 object-cover rounded-full border border-border"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-muted flex items-center justify-center border border-border">
                <span className="text-2xl text-muted-foreground font-medium">
                  {initials}
                </span>
              </div>
            )}
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="absolute bottom-0 right-0 w-8 h-8 bg-card border border-border rounded-full flex items-center justify-center hover:bg-muted transition-instant"
            >
              {isUploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Camera className="w-4 h-4" />
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="hidden"
            />
          </div>
          <p className="text-caption text-muted-foreground">
            Click the camera icon to upload
          </p>
        </div>

        {/* Display Name */}
        <div className="space-y-2">
          <label className="text-caption uppercase tracking-wider text-muted-foreground">
            Display Name
          </label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value);
              setNameError(null); // Clear error on change
            }}
            placeholder="Your name"
            maxLength={50}
            className={`w-full px-4 py-3 bg-background border text-body focus:outline-none transition-instant ${
              nameError ? "border-destructive" : "border-border focus:border-foreground"
            }`}
          />
          {nameError && (
            <p className="text-caption text-destructive">{nameError}</p>
          )}
        </div>

        {/* Bio */}
        <div className="space-y-2">
          <label className="text-caption uppercase tracking-wider text-muted-foreground">
            Bio
          </label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Tell us about yourself..."
            maxLength={160}
            rows={3}
            className="w-full px-4 py-3 bg-background border border-border text-body focus:outline-none focus:border-foreground transition-instant resize-none"
          />
          <p className="text-[11px] text-muted-foreground text-right">
            {bio.length}/160
          </p>
        </div>

        <hr className="border-border" />

        {/* Social Links */}
        <div className="space-y-4">
          <h3 className="text-caption uppercase tracking-wider text-muted-foreground">
            Social Links
          </h3>

          {/* Website */}
          <div className="flex items-center gap-3">
            <Globe className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://yourwebsite.com"
              className="flex-1 px-3 py-2 bg-background border border-border text-caption focus:outline-none focus:border-foreground transition-instant"
            />
          </div>

          {/* Twitter */}
          <div className="flex items-center gap-3">
            <Twitter className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <div className="flex-1 flex items-center border border-border">
              <span className="px-3 py-2 bg-muted text-caption text-muted-foreground border-r border-border">
                @
              </span>
              <input
                type="text"
                value={twitter}
                onChange={(e) => setTwitter(e.target.value)}
                placeholder="username"
                maxLength={15}
                className="flex-1 px-3 py-2 bg-background text-caption focus:outline-none transition-instant"
              />
            </div>
          </div>

          {/* Instagram */}
          <div className="flex items-center gap-3">
            <Instagram className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <div className="flex-1 flex items-center border border-border">
              <span className="px-3 py-2 bg-muted text-caption text-muted-foreground border-r border-border">
                @
              </span>
              <input
                type="text"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="username"
                maxLength={30}
                className="flex-1 px-3 py-2 bg-background text-caption focus:outline-none transition-instant"
              />
            </div>
          </div>

          {/* Spotify */}
          <div className="flex items-center gap-3">
            <Music2 className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <input
              type="url"
              value={spotify}
              onChange={(e) => setSpotify(e.target.value)}
              placeholder="https://open.spotify.com/user/..."
              className="flex-1 px-3 py-2 bg-background border border-border text-caption focus:outline-none focus:border-foreground transition-instant"
            />
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex-shrink-0 px-6 py-4 border-t border-border bg-card">
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="py-3 px-4 border border-border text-caption hover:bg-muted transition-instant"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              setDisplayName(profile?.display_name || "");
              setBio(profile?.bio || "");
              setWebsite(profile?.website || "");
              setTwitter(profile?.twitter || "");
              setInstagram(profile?.instagram || "");
              setSpotify(profile?.spotify || "");
              setAvatarUrl(profile?.avatar_url || "");
            }}
            className="py-3 px-4 border border-border text-caption hover:bg-muted transition-instant"
          >
            Clear
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex-1 py-3 bg-primary text-primary-foreground text-caption font-medium hover:bg-primary/90 transition-instant disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin mx-auto" />
            ) : (
              "Save"
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side={isMobile ? "bottom" : "right"}
        className={`p-0 ${isMobile ? "h-[90vh]" : "w-[400px] sm:w-[440px]"}`}
      >
        <SheetHeader className="px-6 py-4 border-b border-border space-y-0">
          <SheetTitle className="font-serif text-heading text-left">
            Profile Settings
          </SheetTitle>
        </SheetHeader>
        {content}
      </SheetContent>
    </Sheet>
  );
};

export default ProfileSettingsModal;
