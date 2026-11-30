import { useState, useEffect, useMemo } from "react";
import { ArrowLeft, Plus, Loader2, User, Music, Users, ListMusic, Library } from "lucide-react";
import { useNavigate } from "react-router-dom";
import RoomCard from "@/components/RoomCard";
import CreateRoomModal from "@/components/CreateRoomModal";
import EditRoomModal from "@/components/EditRoomModal";
import AuthModal from "@/components/AuthModal";
import UserMenu from "@/components/UserMenu";
import { supabase } from "@/integrations/supabase/client";
import { useMultiRoomPresence } from "@/hooks/useRoomPresence";
import { useAuth } from "@/hooks/useAuth";
import { removeRecentRoom, removeCreatedRoomId } from "@/lib/storage";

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
  allows_explicit?: boolean;
  allows_collaboration?: boolean;
  auto_dj_enabled?: boolean;
  is_abandoned?: boolean;
}

const MyRooms = () => {
  const navigate = useNavigate();
  const { user, profile, isLoading: isAuthLoading, signUp, signIn, signOut, updateProfile } = useAuth();
  
  const [rooms, setRooms] = useState<DbRoom[]>([]);
  const [trackCounts, setTrackCounts] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<DbRoom | null>(null);

  // Get all room IDs for presence tracking
  const roomIds = useMemo(() => rooms.map((r) => r.id), [rooms]);
  const presenceCounts = useMultiRoomPresence(roomIds);

  // Calculate totals
  const totalListeners = useMemo(() => 
    Object.values(presenceCounts).reduce((sum, count) => sum + count, 0),
    [presenceCounts]
  );
  const totalTracks = useMemo(() => 
    Object.values(trackCounts).reduce((sum, count) => sum + count, 0),
    [trackCounts]
  );

  // Load user's rooms from database
  useEffect(() => {
    const loadRooms = async () => {
      if (!user) {
        setRooms([]);
        setTrackCounts({});
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from("rooms")
          .select("*")
          .eq("created_by", user.id)
          .order("created_at", { ascending: false });

        if (error) throw error;
        setRooms(data || []);

        // Fetch track counts for each room
        if (data && data.length > 0) {
          const roomIds = data.map(r => r.id);
          const { data: trackData, error: trackError } = await supabase
            .from("room_tracks")
            .select("room_id")
            .in("room_id", roomIds);

          if (!trackError && trackData) {
            const counts: Record<string, number> = {};
            trackData.forEach(track => {
              counts[track.room_id] = (counts[track.room_id] || 0) + 1;
            });
            setTrackCounts(counts);
          }
        }
      } catch (error) {
        console.error("Error loading rooms:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadRooms();
  }, [user]);

  const handleCreateRoom = (newRoom: DbRoom) => {
    setRooms((prev) => [newRoom, ...prev]);
  };

  const handleUpdateRoom = (updatedRoom: DbRoom) => {
    setRooms((prev) =>
      prev.map((r) => (r.id === updatedRoom.id ? updatedRoom : r))
    );
  };

  const handleDeleteRoom = (roomId: string) => {
    setRooms((prev) => prev.filter((r) => r.id !== roomId));
    removeRecentRoom(roomId);
    removeCreatedRoomId(roomId);
  };

  return (
    <div className="h-[100dvh] bg-background flex flex-col overflow-hidden">
      {/* Header */}
      <header className="flex-shrink-0 px-4 sm:px-8 py-4 sm:py-5 border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 sm:gap-6">
          <button
            onClick={() => navigate("/browse")}
            className="text-link flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-caption hidden sm:inline">Browse</span>
          </button>
          <span className="font-label text-muted-foreground hidden sm:inline">My Rooms</span>
        </div>

        <div className="flex items-center gap-1 sm:gap-3">
          <button
            onClick={() => navigate("/playlists")}
            className="btn-outline text-xs sm:text-sm px-2 sm:px-3"
          >
            <Library className="w-4 h-4" />
            <span className="hidden sm:inline">Playlists</span>
          </button>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="btn-outline text-xs sm:text-sm px-2 sm:px-3"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New Room</span>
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
              onClick={() => setIsAuthModalOpen(true)}
              className="btn-outline text-xs sm:text-sm px-2 sm:px-3"
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}
        </div>
      </header>

      {/* Content - scrollable area */}
      <main className="flex-1 overflow-y-auto">
        <div className="px-4 sm:px-8 py-6 sm:py-8">
          {/* Page title */}
          <div className="mb-6 sm:mb-8">
            <h1 className="font-serif text-heading text-foreground mb-1">My Rooms</h1>
            <p className="text-caption text-muted-foreground">
              Rooms you've created
            </p>
          </div>

          {/* Divider */}
          <hr className="rule mb-6 sm:mb-8" />

          {/* Statistics - show when user has rooms */}
          {user && rooms.length > 0 && !isLoading && (
            <div className="grid grid-cols-3 gap-px bg-border mb-6 sm:mb-8">
              <div className="bg-card p-3 sm:p-6 text-center">
                <p className="text-xl sm:text-2xl font-serif text-foreground mb-1">{rooms.length}</p>
                <p className="text-caption text-muted-foreground flex items-center justify-center gap-1.5">
                  <Music className="w-3 h-3" />
                  <span className="hidden sm:inline">Rooms</span>
                </p>
              </div>
              <div className="bg-card p-3 sm:p-6 text-center">
                <p className="text-xl sm:text-2xl font-serif text-foreground mb-1">{totalListeners}</p>
                <p className="text-caption text-muted-foreground flex items-center justify-center gap-1.5">
                  <Users className="w-3 h-3" />
                  <span className="hidden sm:inline">Listeners</span>
                </p>
              </div>
              <div className="bg-card p-3 sm:p-6 text-center">
                <p className="text-xl sm:text-2xl font-serif text-foreground mb-1">{totalTracks}</p>
                <p className="text-caption text-muted-foreground flex items-center justify-center gap-1.5">
                  <ListMusic className="w-3 h-3" />
                  <span className="hidden sm:inline">Tracks</span>
                </p>
              </div>
            </div>
          )}

          {/* Not signed in state */}
          {!isAuthLoading && !user ? (
            <div className="text-center py-12 sm:py-20 border border-border bg-card/50">
              <User className="w-8 h-8 text-muted-foreground mx-auto mb-4" />
              <p className="text-caption text-muted-foreground mb-3">Sign in to see your rooms</p>
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="btn-outline text-xs"
              >
                Sign In
              </button>
            </div>
          ) : isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
            </div>
          ) : rooms.length === 0 ? (
            <div className="text-center py-12 sm:py-20 border border-border bg-card/50">
              <Music className="w-8 h-8 text-muted-foreground mx-auto mb-4" />
              <p className="text-caption text-muted-foreground mb-3">You haven't created any rooms yet</p>
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="btn-outline text-xs"
              >
                <Plus className="w-3 h-3" />
                <span>Create Your First Room</span>
              </button>
            </div>
          ) : (
            /* Room grid */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-border">
              {rooms.map((room, index) => (
                <RoomCard
                  key={room.id}
                  room={room}
                  index={index}
                  listenerCount={presenceCounts[room.id] || 0}
                  currentUserId={user?.id}
                  onEdit={(r) => setEditingRoom(r as DbRoom)}
                />
              ))}
            </div>
          )}
        </div>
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

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSignUp={signUp}
        onSignIn={signIn}
      />
    </div>
  );
};

export default MyRooms;
