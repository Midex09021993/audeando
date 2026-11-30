import { useState, useEffect, useMemo } from "react";
import { ArrowLeft, Plus, Loader2, User, Hash, Filter, X, Users, Sparkles, AlertTriangle, Clock, TrendingUp, Search, Music } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useNavigate } from "react-router-dom";
import RoomCard from "@/components/RoomCard";
import CreateRoomModal from "@/components/CreateRoomModal";
import EditRoomModal from "@/components/EditRoomModal";
import JoinRoomModal from "@/components/JoinRoomModal";
import UserMenu from "@/components/UserMenu";
import { supabase } from "@/integrations/supabase/client";
import { useMultiRoomPresence } from "@/hooks/useRoomPresence";
import { useAuth } from "@/hooks/useAuth";
import { removeRecentRoom, removeCreatedRoomId } from "@/lib/storage";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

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
  allows_collaboration?: boolean;
  allows_explicit?: boolean;
  last_active_at?: string;
}

type SortOption = "recent" | "active" | "listeners";

const MOOD_OPTIONS = [
  "chill",
  "focus",
  "party",
  "romantic",
  "melancholy",
  "upbeat",
  "ambient",
  "energetic",
];

const GENRE_OPTIONS = [
  "r&b",
  "soul",
  "jazz",
  "hip-hop",
  "afrobeats",
  "gospel",
  "blues",
  "rock",
  "pop",
  "electronic",
  "classical",
  "country",
];

const AllRooms = () => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { user, profile, isLoading: isAuthLoading, signOut, updateProfile } = useAuth();

  const [rooms, setRooms] = useState<DbRoom[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<DbRoom | null>(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMoods, setSelectedMoods] = useState<string[]>([]);
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [showCollaborative, setShowCollaborative] = useState(false);
  const [showExplicit, setShowExplicit] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("recent");

  // Get all room IDs for presence tracking
  const roomIds = useMemo(() => rooms.map((r) => r.id), [rooms]);
  const presenceCounts = useMultiRoomPresence(roomIds);

  // Load community rooms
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

  // Apply filters and sorting
  const filteredRooms = useMemo(() => {
    let result = [...rooms];

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      result = result.filter((room) =>
        room.name.toLowerCase().includes(query)
      );
    }

    // Filter by mood
    if (selectedMoods.length > 0) {
      result = result.filter((room) =>
        selectedMoods.some((mood) =>
          room.mood.toLowerCase().includes(mood.toLowerCase())
        )
      );
    }

    // Filter by genre (check name, description, and mood)
    if (selectedGenres.length > 0) {
      result = result.filter((room) => {
        const searchText = `${room.name} ${room.description || ""} ${room.mood}`.toLowerCase();
        return selectedGenres.some((genre) => searchText.includes(genre.toLowerCase()));
      });
    }

    // Filter by collaboration
    if (showCollaborative) {
      result = result.filter((room) => room.allows_collaboration !== false);
    }

    // Filter by explicit
    if (showExplicit) {
      result = result.filter((room) => room.allows_explicit === true);
    }

    // Sort
    if (sortBy === "active") {
      result.sort((a, b) => {
        const aDate = a.last_active_at ? new Date(a.last_active_at).getTime() : 0;
        const bDate = b.last_active_at ? new Date(b.last_active_at).getTime() : 0;
        return bDate - aDate;
      });
    } else if (sortBy === "listeners") {
      result.sort((a, b) => {
        const aCount = presenceCounts[a.id] || 0;
        const bCount = presenceCounts[b.id] || 0;
        return bCount - aCount;
      });
    } else {
      // recent (default)
      result.sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }

    return result;
  }, [rooms, searchQuery, selectedMoods, selectedGenres, showCollaborative, showExplicit, sortBy, presenceCounts]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedMoods.length > 0) count++;
    if (selectedGenres.length > 0) count++;
    if (showCollaborative) count++;
    if (showExplicit) count++;
    return count;
  }, [selectedMoods, selectedGenres, showCollaborative, showExplicit]);

  const toggleMood = (mood: string) => {
    setSelectedMoods((prev) =>
      prev.includes(mood)
        ? prev.filter((m) => m !== mood)
        : [...prev, mood]
    );
  };

  const toggleGenre = (genre: string) => {
    setSelectedGenres((prev) =>
      prev.includes(genre)
        ? prev.filter((g) => g !== genre)
        : [...prev, genre]
    );
  };

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedMoods([]);
    setSelectedGenres([]);
    setShowCollaborative(false);
    setShowExplicit(false);
    setSortBy("recent");
  };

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

  // Filter sidebar content
  const filterContent = (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* Sort By */}
        <div>
          <h4 className="text-caption uppercase tracking-wider text-muted-foreground mb-3">
            Sort By
          </h4>
          <div className="space-y-1">
            {[
              { value: "recent" as SortOption, label: "Recently Created", icon: Clock },
              { value: "active" as SortOption, label: "Recently Active", icon: Sparkles },
              { value: "listeners" as SortOption, label: "Most Listeners", icon: TrendingUp },
            ].map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => setSortBy(value)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-caption transition-instant ${
                  sortBy === value
                    ? "bg-primary/10 text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <hr className="rule" />

        {/* Genre Filter */}
        <div>
          <h4 className="text-caption uppercase tracking-wider text-muted-foreground mb-3">
            Genre
          </h4>
          <div className="flex flex-wrap gap-2">
            {GENRE_OPTIONS.map((genre) => (
              <button
                key={genre}
                onClick={() => toggleGenre(genre)}
                className={`px-3 py-1.5 text-caption capitalize transition-instant border ${
                  selectedGenres.includes(genre)
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
                }`}
              >
                {genre}
              </button>
            ))}
          </div>
        </div>

        <hr className="rule" />

        {/* Mood Filter */}
        <div>
          <h4 className="text-caption uppercase tracking-wider text-muted-foreground mb-3">
            Mood
          </h4>
          <div className="flex flex-wrap gap-2">
            {MOOD_OPTIONS.map((mood) => (
              <button
                key={mood}
                onClick={() => toggleMood(mood)}
                className={`px-3 py-1.5 text-caption capitalize transition-instant border ${
                  selectedMoods.includes(mood)
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
                }`}
              >
                {mood}
              </button>
            ))}
          </div>
        </div>

        <hr className="rule" />

        {/* Features */}
        <div>
          <h4 className="text-caption uppercase tracking-wider text-muted-foreground mb-3">
            Features
          </h4>
          <div className="space-y-2">
            <label className="flex items-center gap-3 cursor-pointer group">
              <input
                type="checkbox"
                checked={showCollaborative}
                onChange={(e) => setShowCollaborative(e.target.checked)}
                className="w-4 h-4 border-border accent-primary"
              />
              <div className="flex items-center gap-2 text-caption text-muted-foreground group-hover:text-foreground transition-instant">
                <Users className="w-4 h-4" />
                Collaborative
              </div>
            </label>
            <label className="flex items-center gap-3 cursor-pointer group">
              <input
                type="checkbox"
                checked={showExplicit}
                onChange={(e) => setShowExplicit(e.target.checked)}
                className="w-4 h-4 border-border accent-primary"
              />
              <div className="flex items-center gap-2 text-caption text-muted-foreground group-hover:text-foreground transition-instant">
                <AlertTriangle className="w-4 h-4" />
                Explicit Content
              </div>
            </label>
          </div>
        </div>
      </div>

      {/* Clear filters button */}
      {activeFilterCount > 0 && (
        <div className="p-4 border-t border-border">
          <button
            onClick={clearFilters}
            className="w-full py-2 text-caption text-muted-foreground hover:text-foreground transition-instant border border-border hover:border-foreground"
          >
            Clear all filters
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-[100dvh] bg-background flex flex-col pb-20">
      {/* Header */}
      <header className="px-4 sm:px-8 py-4 sm:py-5 border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 sm:gap-6">
          <button
            onClick={() => navigate("/browse")}
            className="text-link flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-caption hidden sm:inline">Back</span>
          </button>
          <span className="font-label text-muted-foreground hidden sm:inline">All Rooms</span>
        </div>

        <div className="flex items-center gap-1 sm:gap-3">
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
              onViewRooms={() => navigate("/my-rooms")}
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

      {/* Main content with sidebar */}
      <div className="flex-1 flex">
        {/* Desktop Sidebar */}
        {!isMobile && (
          <aside className="w-64 border-r border-border flex-shrink-0">
            <div className="sticky top-0">
              <div className="px-5 py-4 border-b border-border">
                <h3 className="font-serif text-body text-foreground">Filters</h3>
              </div>
              {filterContent}
            </div>
          </aside>
        )}

        {/* Content area */}
        <main className="flex-1 overflow-y-auto">
          {/* Header with title and search */}
          <div className="px-4 sm:px-6 py-4 border-b border-border space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="font-serif text-heading text-foreground">Community Rooms</h1>
                <p className="text-caption text-muted-foreground mt-0.5">
                  {filteredRooms.length} room{filteredRooms.length !== 1 ? "s" : ""}
                  {activeFilterCount > 0 && ` · ${activeFilterCount} filter${activeFilterCount !== 1 ? "s" : ""} applied`}
                </p>
              </div>

              {/* Mobile filter trigger */}
              {isMobile && (
                <Sheet open={isFilterOpen} onOpenChange={setIsFilterOpen}>
                  <SheetTrigger asChild>
                    <button className="btn-outline text-xs px-3 relative">
                      <Filter className="w-4 h-4" />
                      Filter
                      {activeFilterCount > 0 && (
                        <span className="absolute -top-1 -right-1 w-4 h-4 bg-primary text-primary-foreground text-[10px] rounded-full flex items-center justify-center">
                          {activeFilterCount}
                        </span>
                      )}
                    </button>
                  </SheetTrigger>
                  <SheetContent side="bottom" className="h-[80dvh] max-h-[80dvh] p-0">
                    <SheetHeader className="px-5 py-4 border-b border-border space-y-0">
                      <SheetTitle className="font-serif text-heading text-left">
                        Filters
                      </SheetTitle>
                    </SheetHeader>
                    {filterContent}
                  </SheetContent>
                </Sheet>
              )}
            </div>

            {/* Search input */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search rooms by name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-background border-border"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Active filter badges */}
            {(selectedGenres.length > 0 || selectedMoods.length > 0) && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {selectedGenres.map((genre) => (
                  <button
                    key={`genre-${genre}`}
                    onClick={() => toggleGenre(genre)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 border border-primary/30 text-foreground text-caption capitalize"
                  >
                    <Music className="w-3 h-3" />
                    {genre}
                    <X className="w-3 h-3 text-muted-foreground hover:text-foreground" />
                  </button>
                ))}
                {selectedMoods.map((mood) => (
                  <button
                    key={`mood-${mood}`}
                    onClick={() => toggleMood(mood)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-secondary/50 border border-border text-foreground text-caption capitalize"
                  >
                    <Sparkles className="w-3 h-3" />
                    {mood}
                    <X className="w-3 h-3 text-muted-foreground hover:text-foreground" />
                  </button>
                ))}
                {(selectedGenres.length + selectedMoods.length) > 1 && (
                  <button
                    onClick={() => {
                      setSelectedGenres([]);
                      setSelectedMoods([]);
                    }}
                    className="text-caption text-muted-foreground hover:text-foreground transition-instant"
                  >
                    Clear all
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Room list */}
          <div className="p-4 sm:p-6">
            {isLoading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
              </div>
            ) : filteredRooms.length === 0 ? (
              <div className="text-center py-12 border border-border bg-card/50">
                <p className="text-caption text-muted-foreground mb-3">
                  {activeFilterCount > 0
                    ? "No rooms match your filters"
                    : "No community rooms yet"}
                </p>
                {activeFilterCount > 0 ? (
                  <button
                    onClick={clearFilters}
                    className="btn-outline text-xs"
                  >
                    <X className="w-3 h-3" />
                    <span>Clear Filters</span>
                  </button>
                ) : (
                  <button
                    onClick={() => setIsCreateModalOpen(true)}
                    className="btn-outline text-xs"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Create a Public Room</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-px bg-border">
                {filteredRooms.map((room, index) => (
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
      </div>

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
    </div>
  );
};

export default AllRooms;
