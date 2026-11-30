import { useState, useEffect, useMemo } from "react";
import { ArrowLeft, Plus, Loader2, User, Hash, HelpCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import RoomCard from "@/components/RoomCard";
import CreateRoomModal from "@/components/CreateRoomModal";
import EditRoomModal from "@/components/EditRoomModal";
import JoinRoomModal from "@/components/JoinRoomModal";
import OnboardingModal, { useOnboarding } from "@/components/OnboardingModal";
import UserMenu from "@/components/UserMenu";
import DiscoverSection from "@/components/DiscoverSection";
import FooterCredit from "@/components/FooterCredit";
import { supabase } from "@/integrations/supabase/client";
import { useMultiRoomPresence } from "@/hooks/useRoomPresence";
import { useAuth } from "@/hooks/useAuth";
import { getRecentRooms, removeRecentRoom, removeCreatedRoomId, clearRecentRooms } from "@/lib/storage";

interface DbRoom {
  id: string;
  name: string;
  mood: string;
  description: string | null;
  gradient_from: string | null;
  gradient_to: string | null;
  created_at: string;
  is_public?: boolean;
  share_code?: string;
}

const Browse = () => {
  const navigate = useNavigate();
  const { user, profile, isLoading: isAuthLoading, signOut, updateProfile } = useAuth();
  
  const [rooms, setRooms] = useState<DbRoom[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<DbRoom | null>(null);
  const [recentRoomsList, setRecentRoomsList] = useState(getRecentRooms());
  const { showOnboarding, openOnboarding, closeOnboarding } = useOnboarding();

  // Get all room IDs for presence tracking
  const roomIds = useMemo(() => rooms.map((r) => r.id), [rooms]);
  const presenceCounts = useMultiRoomPresence(roomIds);

  // Load user-curated public rooms (exclude app-curated ones)
  useEffect(() => {
    const loadRooms = async () => {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from("rooms")
          .select("*")
          .eq("is_public", true)
          .eq("is_curated", false)
          .order("created_at", { ascending: false });

        if (error) throw error;
        setRooms(data || []);
      } catch (error) {
        console.error("Error loading rooms:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadRooms();
  }, []);

  const handleCreateRoom = (newRoom: DbRoom) => {
    setRooms((prev) => [newRoom, ...prev]);
  };

  const handleUpdateRoom = (updatedRoom: DbRoom) => {
    setRooms((prev) =>
      prev.map((r) => (r.id === updatedRoom.id ? updatedRoom : r))
    );
    setRecentRoomsList(getRecentRooms());
  };

  const handleDeleteRoom = (roomId: string) => {
    setRooms((prev) => prev.filter((r) => r.id !== roomId));
    removeRecentRoom(roomId);
    removeCreatedRoomId(roomId);
    setRecentRoomsList(getRecentRooms());
  };

  return (
    <div className="min-h-[100dvh] bg-background pb-20">
      {/* Header */}
      <header className="px-4 sm:px-8 py-4 sm:py-5 border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 sm:gap-6">
          <button
            onClick={() => navigate("/")}
            className="text-link flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-caption hidden sm:inline">Back</span>
          </button>
          <span className="font-label text-muted-foreground hidden sm:inline">Rooms</span>
        </div>

        <div className="flex items-center gap-1 sm:gap-3">
          {user && (
            <button
              onClick={() => navigate("/my-rooms")}
              className="btn-outline text-xs sm:text-sm px-2 sm:px-3"
            >
              <span className="hidden sm:inline">My Rooms</span>
              <span className="sm:hidden">Mine</span>
            </button>
          )}
          <button
            onClick={() => setIsJoinModalOpen(true)}
            className="btn-outline text-xs sm:text-sm px-2 sm:px-3"
          >
            <Hash className="w-4 h-4" />
            <span className="hidden sm:inline">Join by Code</span>
          </button>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="btn-outline text-xs sm:text-sm px-2 sm:px-3"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New Room</span>
          </button>
          <button
            onClick={openOnboarding}
            className="p-2 hover:bg-muted transition-instant text-muted-foreground hover:text-foreground"
            title="How it works"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          {isAuthLoading ? (
            <div className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center">
              <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />
            </div>
          ) : user ? (
            <UserMenu
              profile={profile}
              email={user.email}
              userId={user.id}
              onSignOut={signOut}
              onViewRooms={() => {}}
              onProfileUpdate={updateProfile}
            />
          ) : (
            <button
              onClick={() => navigate("/auth")}
              className="btn-outline text-xs sm:text-sm px-2 sm:px-3"
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}
        </div>
      </header>

      {/* Content */}
      <main className="px-4 sm:px-8 py-6 sm:py-8">
        {/* Page title */}
        <div className="mb-6 sm:mb-8">
          <h1 className="font-serif text-heading text-foreground mb-1">Browse</h1>
          <p className="text-caption text-muted-foreground">
            Discover new music and explore listening rooms
          </p>
        </div>

        {/* Divider before content */}
        <hr className="rule mb-6 sm:mb-8" />

        {/* Recently Visited - show first */}
        {recentRoomsList.length > 0 && (
          <section className="mb-8 sm:mb-10">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <h4 className="text-caption uppercase tracking-wider text-muted-foreground">Recently Visited</h4>
              <button
                onClick={() => {
                  clearRecentRooms();
                  setRecentRoomsList([]);
                }}
                className="text-caption text-muted-foreground hover:text-foreground transition-instant"
              >
                Clear history
              </button>
            </div>
            <div className="flex gap-2 sm:gap-3 overflow-x-auto pb-2 -mr-4 sm:-mr-8 pr-4 sm:pr-8">
              {recentRoomsList.slice(0, 5).map((recent) => (
                <button
                  key={recent.id}
                  onClick={() => navigate(`/room/${recent.id}`)}
                  className="flex-shrink-0 px-3 sm:px-5 py-2 sm:py-3 border border-border bg-card hover:border-foreground transition-instant text-left min-w-[140px] sm:min-w-[160px]"
                >
                  <p className="text-body text-foreground truncate text-sm sm:text-base">{recent.name}</p>
                  <p className="text-caption text-muted-foreground mt-0.5 capitalize">{recent.mood}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Listening Rooms Header */}
        <div className="flex items-center justify-between mb-4 sm:mb-6">
          <h2 className="font-serif text-lg sm:text-xl text-foreground">Listening Rooms</h2>
        </div>

        {/* Discover Section */}
        <DiscoverSection />

        {/* Footer Credit */}
        <FooterCredit />
      </main>

      {/* Modals */}
      <CreateRoomModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreateRoom={handleCreateRoom}
      />

      {editingRoom && (
        <EditRoomModal
          isOpen={!!editingRoom}
          onClose={() => setEditingRoom(null)}
          room={editingRoom}
          onUpdate={handleUpdateRoom}
          onDelete={handleDeleteRoom}
        />
      )}

      <JoinRoomModal
        isOpen={isJoinModalOpen}
        onClose={() => setIsJoinModalOpen(false)}
      />

      <OnboardingModal
        isOpen={showOnboarding}
        onClose={closeOnboarding}
      />
    </div>
  );
};

export default Browse;
