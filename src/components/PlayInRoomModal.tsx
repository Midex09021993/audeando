import { useState, useEffect } from "react";
import { X, Plus, Loader2, Radio, Music } from "lucide-react";
import { Track } from "@/types/room";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { addCreatedRoomId } from "@/lib/storage";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePageScrollLock } from "@/hooks/usePageScrollLock";
import { useAuth } from "@/hooks/useAuth";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerClose,
} from "@/components/ui/drawer";

interface UserRoom {
  id: string;
  name: string;
  mood: string;
  gradient_from: string | null;
  gradient_to: string | null;
}

interface PlayInRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  playlistName: string;
  tracks: Track[];
}

const PlayInRoomModal = ({ isOpen, onClose, playlistName, tracks }: PlayInRoomModalProps) => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { user } = useAuth();
  
  const [userRooms, setUserRooms] = useState<UserRoom[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isAdding, setIsAdding] = useState<string | null>(null);

  usePageScrollLock(isOpen);

  // Load user's rooms
  useEffect(() => {
    if (!isOpen || !user) return;

    const loadRooms = async () => {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from("rooms")
          .select("id, name, mood, gradient_from, gradient_to")
          .eq("created_by", user.id)
          .order("created_at", { ascending: false });

        if (error) throw error;
        setUserRooms(data || []);
      } catch (error) {
        console.error("Error loading rooms:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadRooms();
  }, [isOpen, user]);

  const handleCreateNewRoom = async () => {
    if (!user) {
      toast.error("Please sign in to create a room");
      return;
    }

    setIsCreating(true);
    try {
      // Create the room
      const { data: room, error: roomError } = await supabase
        .from("rooms")
        .insert({
          name: playlistName,
          mood: "Contemplative",
          description: `Created from playlist: ${playlistName}`,
          created_by: user.id,
          allows_explicit: true,
          allows_collaboration: true,
          is_public: true,
        })
        .select()
        .single();

      if (roomError) throw roomError;

      // Add all tracks to the room
      if (tracks.length > 0) {
        const trackInserts = tracks.map((track, index) => ({
          room_id: room.id,
          title: track.title,
          artist: track.artist,
          album: track.album || null,
          duration: track.duration,
          youtube_id: track.youtubeId || null,
          thumbnail_url: track.thumbnailUrl || null,
          channel_title: track.channelTitle || null,
          position: index,
          is_current: index === 0,
        }));

        const { error: tracksError } = await supabase
          .from("room_tracks")
          .insert(trackInserts);

        if (tracksError) throw tracksError;
      }

      addCreatedRoomId(room.id);
      toast.success("Room created with playlist tracks");
      onClose();
      navigate(`/room/${room.id}`);
    } catch (error) {
      console.error("Error creating room:", error);
      toast.error("Failed to create room");
    } finally {
      setIsCreating(false);
    }
  };

  const handleAddToRoom = async (roomId: string) => {
    setIsAdding(roomId);
    try {
      // Get current max position in the room
      const { data: existing } = await supabase
        .from("room_tracks")
        .select("position")
        .eq("room_id", roomId)
        .order("position", { ascending: false })
        .limit(1);

      const startPosition = existing && existing.length > 0 ? existing[0].position + 1 : 0;
      const isFirst = startPosition === 0;

      // Add all tracks
      const trackInserts = tracks.map((track, index) => ({
        room_id: roomId,
        title: track.title,
        artist: track.artist,
        album: track.album || null,
        duration: track.duration,
        youtube_id: track.youtubeId || null,
        thumbnail_url: track.thumbnailUrl || null,
        channel_title: track.channelTitle || null,
        position: startPosition + index,
        is_current: isFirst && index === 0,
      }));

      const { error } = await supabase.from("room_tracks").insert(trackInserts);

      if (error) throw error;

      toast.success(`Added ${tracks.length} tracks to room`);
      onClose();
      navigate(`/room/${roomId}`);
    } catch (error) {
      console.error("Error adding tracks:", error);
      toast.error("Failed to add tracks to room");
    } finally {
      setIsAdding(null);
    }
  };

  const content = (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto overscroll-contain">
        {/* Create new room option */}
        <button
          onClick={handleCreateNewRoom}
          disabled={isCreating || !!isAdding}
          className="w-full flex items-center gap-4 px-6 py-4 border-b border-border hover:bg-muted/50 transition-colors disabled:opacity-50"
        >
          <div className="w-12 h-12 bg-primary/10 rounded flex items-center justify-center">
            <Plus className="w-5 h-5 text-primary" />
          </div>
          <div className="flex-1 text-left">
            <p className="text-body text-foreground font-medium">Create new room</p>
            <p className="text-caption text-muted-foreground">
              Start a new room with "{playlistName}"
            </p>
          </div>
          {isCreating && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
        </button>

        {/* Divider */}
        {userRooms.length > 0 && (
          <div className="px-6 py-3 bg-muted/30 border-b border-border">
            <p className="text-caption text-muted-foreground">Or add to existing room</p>
          </div>
        )}

        {/* User's rooms */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
          </div>
        ) : userRooms.length === 0 ? (
          <div className="text-center py-12 px-6">
            <Music className="w-8 h-8 text-muted-foreground/50 mx-auto mb-3" />
            <p className="text-caption text-muted-foreground">
              You don't have any rooms yet
            </p>
          </div>
        ) : (
          <ScrollArea className="max-h-[300px]">
            <div>
              {userRooms.map((room) => (
                <button
                  key={room.id}
                  onClick={() => handleAddToRoom(room.id)}
                  disabled={isCreating || !!isAdding}
                  className="w-full flex items-center gap-4 px-6 py-4 border-b border-border hover:bg-muted/50 transition-colors disabled:opacity-50"
                >
                  <div
                    className="w-12 h-12 rounded flex items-center justify-center"
                    style={{
                      background: `linear-gradient(135deg, ${room.gradient_from || "hsl(var(--muted))"}, ${room.gradient_to || "hsl(var(--muted))"})`,
                    }}
                  >
                    <Radio className="w-5 h-5 text-white/80" />
                  </div>
                  <div className="flex-1 text-left min-w-0">
                    <p className="text-body text-foreground font-medium truncate">{room.name}</p>
                    <p className="text-caption text-muted-foreground">{room.mood}</p>
                  </div>
                  {isAdding === room.id && (
                    <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                  )}
                </button>
              ))}
            </div>
          </ScrollArea>
        )}
      </div>

      {/* Footer info */}
      <div className="flex-shrink-0 px-6 py-4 border-t border-border bg-muted/30">
        <p className="text-caption text-muted-foreground text-center">
          {tracks.length} track{tracks.length !== 1 ? "s" : ""} will be added
        </p>
      </div>
    </div>
  );

  if (!isOpen) return null;

  // Mobile: Drawer
  if (isMobile) {
    return (
      <Drawer open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DrawerContent className="max-h-[85dvh]">
          <DrawerHeader className="border-b border-border">
            <div className="flex items-center justify-between">
              <DrawerTitle className="font-serif text-heading">Play in Room</DrawerTitle>
              <DrawerClose asChild>
                <button className="p-2 hover:bg-muted transition-instant">
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </DrawerClose>
            </div>
          </DrawerHeader>
          {content}
        </DrawerContent>
      </Drawer>
    );
  }

  // Desktop: Sidebar
  return (
    <>
      <div
        className="fixed inset-0 bg-background/80 z-50 animate-fade-in"
        onClick={onClose}
      />
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-card border-l border-border animate-slide-in-right flex flex-col">
        <div className="flex-shrink-0 flex items-center justify-between px-6 py-5 border-b border-border">
          <h3 className="font-serif text-heading text-foreground">Play in Room</h3>
          <button onClick={onClose} className="p-2 hover:bg-muted transition-instant">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
        {content}
      </div>
    </>
  );
};

export default PlayInRoomModal;
