import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface DiscoverPlaylist {
  id: string;
  name: string;
  description: string | null;
  category: string;
  tag: string;
  cover_url: string | null;
  track_count: number;
  last_refreshed_at: string | null;
  room_id: string | null;
}

interface DiscoverTrack {
  id: string;
  playlist_id: string;
  title: string;
  artist: string;
  album: string | null;
  duration: number;
  youtube_id: string | null;
  thumbnail_url: string | null;
  channel_title: string | null;
  is_official: boolean | null;
  year: number | null;
  genre: string | null;
  mood: string | null;
  liner_notes: string | null;
  position: number;
}

export function useDiscoverPlaylists() {
  const [playlists, setPlaylists] = useState<DiscoverPlaylist[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadPlaylists = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("discover_playlists" as unknown as "rooms")
        .select("*")
        .order("category", { ascending: true });

      if (error) throw error;
      setPlaylists((data as unknown as DiscoverPlaylist[]) || []);
    } catch (error) {
      console.error("Error loading discover playlists:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlaylists();
  }, [loadPlaylists]);

  const refreshPlaylists = useCallback(async (category?: string, tag?: string) => {
    setIsRefreshing(true);
    try {
      const { data, error } = await supabase.functions.invoke("refresh-discover", {
        body: { category, tag },
      });

      if (error) throw error;

      toast.success(data?.message || "Playlists refreshed");
      await loadPlaylists();
    } catch (error) {
      console.error("Error refreshing playlists:", error);
      toast.error("Failed to refresh playlists");
    } finally {
      setIsRefreshing(false);
    }
  }, [loadPlaylists]);

  return {
    playlists,
    isLoading,
    isRefreshing,
    refreshPlaylists,
  };
}

export function useDiscoverPlaylistTracks(playlistId: string | null) {
  const [tracks, setTracks] = useState<DiscoverTrack[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!playlistId) {
      setTracks([]);
      return;
    }

    const loadTracks = async () => {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from("discover_playlist_tracks" as unknown as "room_tracks")
          .select("*")
          .eq("playlist_id" as "room_id", playlistId)
          .order("position", { ascending: true });

        if (error) throw error;
        setTracks((data as unknown as DiscoverTrack[]) || []);
      } catch (error) {
        console.error("Error loading playlist tracks:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadTracks();
  }, [playlistId]);

  return { tracks, isLoading };
}
