import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getCachedRoom, setCachedRoom, addRecentRoom } from "@/lib/storage";

interface RoomData {
  id: string;
  name: string;
  mood: string;
  description: string | null;
  gradient_from: string | null;
  gradient_to: string | null;
  created_at: string;
  allows_explicit?: boolean;
  allows_collaboration?: boolean;
  is_public?: boolean;
  share_code?: string;
  created_by?: string | null;
  creator_name?: string | null;
  auto_dj_enabled?: boolean;
  is_abandoned?: boolean;
  last_active_at?: string;
}

interface UseRoomDataReturn {
  room: RoomData | null;
  isLoading: boolean;
  error: string | null;
  updateRoomName: (newName: string) => Promise<boolean>;
  refreshRoom: () => Promise<void>;
}

export const useRoomData = (roomId: string): UseRoomDataReturn => {
  const [room, setRoom] = useState<RoomData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!roomId) {
      setError("No room ID provided");
      setIsLoading(false);
      return;
    }

    const loadRoom = async () => {
      setIsLoading(true);
      setError(null);

      // Try to load from cache first for instant display
      const cached = getCachedRoom(roomId);
      if (cached) {
        setRoom({
          id: cached.id,
          name: cached.name,
          mood: cached.mood,
          description: cached.description,
          gradient_from: cached.gradient_from,
          gradient_to: cached.gradient_to,
          created_at: "", // Not cached
        });
        setIsLoading(false);
      }

      try {
        // Fetch room data
        const { data, error: fetchError } = await supabase
          .from("rooms")
          .select("*")
          .eq("id", roomId)
          .maybeSingle();

        if (fetchError) throw fetchError;

        if (!data) {
          setError("Room not found");
          setRoom(null);
        } else {
          // Fetch creator's profile if created_by exists
          let creatorName: string | null = null;
          if (data.created_by) {
            const { data: profileData } = await supabase
              .from("profiles")
              .select("display_name")
              .eq("user_id", data.created_by)
              .maybeSingle();
            
            creatorName = profileData?.display_name || null;
          }

          const roomWithCreator = {
            ...data,
            creator_name: creatorName,
          };

          setRoom(roomWithCreator);
          
          // Add to recent rooms
          addRecentRoom({
            id: data.id,
            name: data.name,
            mood: data.mood,
            gradient_from: data.gradient_from,
            gradient_to: data.gradient_to,
          });
          
          // Update cache (tracks will be added by useRoomPlayer)
          setCachedRoom(data, []);
        }
      } catch (err) {
        console.error("Error loading room:", err);
        // If we have cached data, don't show error
        if (!cached) {
          setError("Failed to load room");
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadRoom();
  }, [roomId]);

  const refreshRoom = useCallback(async () => {
    if (!roomId) return;
    
    try {
      const { data, error: fetchError } = await supabase
        .from("rooms")
        .select("*")
        .eq("id", roomId)
        .maybeSingle();

      if (fetchError) throw fetchError;
      
      if (data) {
        let creatorName: string | null = null;
        if (data.created_by) {
          const { data: profileData } = await supabase
            .from("profiles")
            .select("display_name")
            .eq("user_id", data.created_by)
            .maybeSingle();
          
          creatorName = profileData?.display_name || null;
        }
        
        setRoom({
          ...data,
          creator_name: creatorName,
        });
      }
    } catch (err) {
      console.error("Error refreshing room:", err);
    }
  }, [roomId]);

  const updateRoomName = useCallback(async (newName: string): Promise<boolean> => {
    if (!room || !newName.trim()) return false;

    try {
      const { error: updateError } = await supabase
        .from("rooms")
        .update({ name: newName.trim() })
        .eq("id", room.id);

      if (updateError) throw updateError;

      setRoom(prev => prev ? { ...prev, name: newName.trim() } : null);
      return true;
    } catch (err) {
      console.error("Error updating room name:", err);
      return false;
    }
  }, [room]);

  return { room, isLoading, error, updateRoomName, refreshRoom };
};
