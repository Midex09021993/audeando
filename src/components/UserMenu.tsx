import { LogOut, Settings, Share2 } from "lucide-react";
import { useState } from "react";
import ProfileSettingsModal from "./ProfileSettingsModal";
import ProfileShareCard from "./ProfileShareCard";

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

interface UserMenuProps {
  profile: Profile | null;
  email?: string;
  userId?: string;
  onSignOut: () => void;
  onViewRooms?: () => void;
  onProfileUpdate?: (profile: Profile) => void;
}

const UserMenu = ({ profile, email, userId, onSignOut, onViewRooms, onProfileUpdate }: UserMenuProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);

  const displayName = profile?.display_name || email?.split("@")[0] || "User";
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <>
      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 px-3 py-2 border border-border hover:border-foreground transition-instant"
        >
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={displayName}
              className="w-5 h-5 object-cover rounded-full"
            />
          ) : (
            <div className="w-5 h-5 bg-muted flex items-center justify-center rounded-full">
              <span className="text-[9px] text-muted-foreground font-medium">{initials}</span>
            </div>
          )}
          <span className="text-caption text-foreground hidden sm:inline">{displayName}</span>
        </button>

        {isOpen && (
          <>
            {/* Backdrop */}
            <div
              className="fixed inset-0 z-30"
              onClick={() => setIsOpen(false)}
            />

            {/* Dropdown */}
            <div className="absolute right-0 top-full mt-1 bg-card border border-border z-40 min-w-[180px]">
              {/* User info */}
              <div className="px-4 py-3 border-b border-border">
                <p className="text-body text-foreground">{displayName}</p>
                {email && <p className="text-caption text-muted-foreground">{email}</p>}
              </div>

              {/* Menu items */}
              <div>

                <button
                  onClick={() => {
                    setIsOpen(false);
                    setIsSettingsOpen(true);
                  }}
                  className="flex items-center gap-3 px-4 py-3 text-caption text-foreground hover:bg-muted w-full transition-instant"
                >
                  <Settings className="w-4 h-4" />
                  Profile Settings
                </button>

                <button
                  onClick={() => {
                    setIsOpen(false);
                    setIsShareOpen(true);
                  }}
                  className="flex items-center gap-3 px-4 py-3 text-caption text-foreground hover:bg-muted w-full transition-instant"
                >
                  <Share2 className="w-4 h-4" />
                  Share Profile
                </button>

                <button
                  onClick={() => {
                    setIsOpen(false);
                    onSignOut();
                  }}
                  className="flex items-center gap-3 px-4 py-3 text-caption text-foreground hover:bg-muted w-full transition-instant"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Profile Settings Modal */}
      {userId && (
        <ProfileSettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          profile={profile}
          userId={userId}
          onUpdate={(updatedProfile) => {
            onProfileUpdate?.(updatedProfile);
          }}
        />
      )}

      {/* Profile Share Card */}
      <ProfileShareCard
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        profile={profile}
        memberSince="2025"
        recentlyListened={{ title: "Midnight City", artist: "M83" }}
      />
    </>
  );
};

export default UserMenu;
