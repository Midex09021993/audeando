import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface UseRoomClaimReturn {
  canClaim: boolean;
  isClaiming: boolean;
  claimRoom: () => Promise<boolean>;
  checkClaimEligibility: () => Promise<void>;
}

export const useRoomClaim = (roomId: string, userId: string | undefined): UseRoomClaimReturn => {
  const [canClaim, setCanClaim] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);

  const checkClaimEligibility = useCallback(async () => {
    if (!roomId || !userId) {
      setCanClaim(false);
      return;
    }

    try {
      // Check if room is abandoned and user has contributed
      const { data: room } = await supabase
        .from("rooms")
        .select("is_abandoned, last_active_at, created_by")
        .eq("id", roomId)
        .single();

      if (!room) {
        setCanClaim(false);
        return;
      }

      // Don't allow claiming your own room
      if (room.created_by === userId) {
        setCanClaim(false);
        return;
      }

      // Check if abandoned (is_abandoned flag OR inactive for 24h)
      const isAbandoned = room.is_abandoned || 
        (room.last_active_at && new Date(room.last_active_at) < new Date(Date.now() - 24 * 60 * 60 * 1000));

      if (!isAbandoned) {
        setCanClaim(false);
        return;
      }

      // Check if user has contributed tracks
      const { count } = await supabase
        .from("room_tracks")
        .select("*", { count: "exact", head: true })
        .eq("room_id", roomId)
        .eq("added_by", userId);

      setCanClaim((count ?? 0) > 0);
    } catch (err) {
      console.error("Error checking claim eligibility:", err);
      setCanClaim(false);
    }
  }, [roomId, userId]);

  const claimRoom = useCallback(async (): Promise<boolean> => {
    if (!roomId || !userId) {
      toast.error("You must be signed in to claim a room");
      return false;
    }

    setIsClaiming(true);

    try {
      const { data, error } = await supabase.rpc("claim_abandoned_room", {
        room_uuid: roomId,
      });

      if (error) throw error;

      if (data === true) {
        toast.success("You are now the owner of this room!");
        setCanClaim(false);
        return true;
      } else {
        toast.error("Unable to claim this room. It may no longer be abandoned.");
        return false;
      }
    } catch (err) {
      console.error("Error claiming room:", err);
      toast.error("Failed to claim room");
      return false;
    } finally {
      setIsClaiming(false);
    }
  }, [roomId, userId]);

  return {
    canClaim,
    isClaiming,
    claimRoom,
    checkClaimEligibility,
  };
};
