import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";

export interface PresenceUser {
  id: string;
  displayName: string;
  avatarUrl?: string;
}

interface UseRoomPresenceReturn {
  listenerCount: number;
  listeners: PresenceUser[];
  isConnected: boolean;
  hasNewJoin: boolean;
  latestJoin: PresenceUser | null;
}

/**
 * Track realtime presence for a specific room.
 * Uses Supabase Realtime Presence to count active listeners.
 */
export const useRoomPresence = (roomId: string): UseRoomPresenceReturn => {
  const [listenerCount, setListenerCount] = useState(0);
  const [listeners, setListeners] = useState<PresenceUser[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [hasNewJoin, setHasNewJoin] = useState(false);
  const [latestJoin, setLatestJoin] = useState<PresenceUser | null>(null);
  const isInitialSync = useRef(true);

  useEffect(() => {
    if (!roomId) return;

    let channel: RealtimeChannel;

    const setupPresence = async () => {
      // Get current user info for presence
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user?.id || `anon_${Math.random().toString(36).substring(2, 11)}`;
      
      // Try to get profile info
      let displayName = "Listener";
      let avatarUrl: string | undefined;
      
      if (session?.user?.id) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("display_name, avatar_url")
          .eq("user_id", session.user.id)
          .single();
        
        if (profile) {
          displayName = profile.display_name || session.user.email?.split("@")[0] || "Listener";
          avatarUrl = profile.avatar_url || undefined;
        }
      }

      channel = supabase.channel(`room-presence-${roomId}`, {
        config: {
          presence: {
            key: userId,
          },
        },
      });

      channel
        .on("presence", { event: "sync" }, () => {
          const presenceState = channel.presenceState();
          const users: PresenceUser[] = [];
          
          Object.entries(presenceState).forEach(([key, presences]) => {
            if (presences && presences.length > 0) {
              const presence = presences[0] as { display_name?: string; avatar_url?: string };
              users.push({
                id: key,
                displayName: presence.display_name || "Listener",
                avatarUrl: presence.avatar_url,
              });
            }
          });
          
          setListeners(users);
          setListenerCount(users.length);
          isInitialSync.current = false;
        })
        .on("presence", { event: "join" }, ({ newPresences }) => {
          console.log("User joined:", newPresences);
          if (!isInitialSync.current && newPresences.length > 0) {
            const joinedUser = newPresences[0] as { display_name?: string; avatar_url?: string };
            const user: PresenceUser = {
              id: Math.random().toString(),
              displayName: joinedUser.display_name || "Listener",
              avatarUrl: joinedUser.avatar_url,
            };
            setLatestJoin(user);
            setHasNewJoin(true);
            setTimeout(() => {
              setHasNewJoin(false);
              setLatestJoin(null);
            }, 3000);
          }
        })
        .on("presence", { event: "leave" }, ({ leftPresences }) => {
          console.log("User left:", leftPresences);
        })
        .subscribe(async (status) => {
          if (status === "SUBSCRIBED") {
            setIsConnected(true);
            await channel.track({
              joined_at: new Date().toISOString(),
              room_id: roomId,
              display_name: displayName,
              avatar_url: avatarUrl,
            });
          }
        });
    };

    setupPresence();

    return () => {
      if (channel) {
        channel.untrack();
        supabase.removeChannel(channel);
      }
      setIsConnected(false);
      isInitialSync.current = true;
    };
  }, [roomId]);

  return { listenerCount, listeners, isConnected, hasNewJoin, latestJoin };
};

/**
 * Get listener counts for multiple rooms (for Browse page).
 * Subscribes to presence channels for all provided room IDs.
 */
export const useMultiRoomPresence = (roomIds: string[]): Record<string, number> => {
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (roomIds.length === 0) return;

    const channels: RealtimeChannel[] = [];

    roomIds.forEach((roomId) => {
      const channel = supabase.channel(`room-presence-${roomId}`, {
        config: {
          presence: {
            key: `observer_${Math.random().toString(36).substring(2, 11)}`,
          },
        },
      });

      channel
        .on("presence", { event: "sync" }, () => {
          const presenceState = channel.presenceState();
          const count = Object.keys(presenceState).length;
          setCounts((prev) => ({ ...prev, [roomId]: count }));
        })
        .subscribe();

      channels.push(channel);
    });

    return () => {
      channels.forEach((channel) => {
        supabase.removeChannel(channel);
      });
    };
  }, [roomIds.join(",")]);

  return counts;
};
