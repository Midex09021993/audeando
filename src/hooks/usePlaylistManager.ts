import { useState, useCallback, useEffect } from "react";
import { Track } from "@/types/room";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export interface UserPlaylist {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  cover_url: string | null;
  is_public: boolean;
  short_code: string | null;
  track_count: number;
  created_at: string;
  updated_at: string;
}

export interface PlaylistTrack {
  id: string;
  playlist_id: string;
  title: string;
  artist: string;
  album: string | null;
  duration: number;
  youtube_id: string | null;
  thumbnail_url: string | null;
  channel_title: string | null;
  position: number;
  added_at: string;
}

interface UsePlaylistManagerReturn {
  userPlaylists: UserPlaylist[];
  isLoading: boolean;
  createPlaylist: (name: string, tracks: Track[], description?: string) => Promise<UserPlaylist | null>;
  updatePlaylist: (id: string, updates: Partial<Pick<UserPlaylist, "name" | "description" | "is_public">>) => Promise<void>;
  deletePlaylist: (id: string) => Promise<void>;
  addTracksToPlaylist: (playlistId: string, tracks: Track[]) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  reorderPlaylistTracks: (playlistId: string, trackIds: string[]) => Promise<void>;
  getPlaylistTracks: (playlistId: string) => Promise<Track[]>;
  refreshPlaylists: () => Promise<void>;
}

export const usePlaylistManager = (): UsePlaylistManagerReturn => {
  const { user } = useAuth();
  const [userPlaylists, setUserPlaylists] = useState<UserPlaylist[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const refreshPlaylists = useCallback(async () => {
    if (!user) {
      setUserPlaylists([]);
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("user_playlists")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });

      if (error) throw error;
      setUserPlaylists((data as UserPlaylist[]) || []);
    } catch (error) {
      console.error("Error loading playlists:", error);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  // Load playlists on mount and when user changes
  useEffect(() => {
    refreshPlaylists();
  }, [refreshPlaylists]);

  const createPlaylist = useCallback(async (
    name: string, 
    tracks: Track[], 
    description?: string
  ): Promise<UserPlaylist | null> => {
    if (!user) {
      toast.error("Please sign in to save playlists");
      return null;
    }

    try {
      // Create the playlist
      const { data: playlist, error: playlistError } = await supabase
        .from("user_playlists")
        .insert({
          user_id: user.id,
          name,
          description: description || null,
          track_count: tracks.length,
          cover_url: tracks[0]?.thumbnailUrl || null,
        })
        .select()
        .single();

      if (playlistError) throw playlistError;

      // Insert all tracks
      if (tracks.length > 0) {
        const trackInserts = tracks.map((track, index) => ({
          playlist_id: playlist.id,
          title: track.title,
          artist: track.artist,
          album: track.album || null,
          duration: track.duration,
          youtube_id: track.youtubeId || null,
          thumbnail_url: track.thumbnailUrl || null,
          channel_title: track.channelTitle || null,
          position: index,
        }));

        const { error: tracksError } = await supabase
          .from("user_playlist_tracks")
          .insert(trackInserts);

        if (tracksError) throw tracksError;
      }

      toast.success(`Playlist "${name}" saved!`);
      await refreshPlaylists();
      return playlist as UserPlaylist;
    } catch (error) {
      console.error("Error creating playlist:", error);
      toast.error("Failed to save playlist");
      return null;
    }
  }, [user, refreshPlaylists]);

  const updatePlaylist = useCallback(async (
    id: string, 
    updates: Partial<Pick<UserPlaylist, "name" | "description" | "is_public">>
  ): Promise<void> => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from("user_playlists")
        .update(updates)
        .eq("id", id)
        .eq("user_id", user.id);

      if (error) throw error;
      await refreshPlaylists();
    } catch (error) {
      console.error("Error updating playlist:", error);
      toast.error("Failed to update playlist");
    }
  }, [user, refreshPlaylists]);

  const deletePlaylist = useCallback(async (id: string): Promise<void> => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from("user_playlists")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

      if (error) throw error;
      toast.success("Playlist deleted");
      await refreshPlaylists();
    } catch (error) {
      console.error("Error deleting playlist:", error);
      toast.error("Failed to delete playlist");
    }
  }, [user, refreshPlaylists]);

  const addTracksToPlaylist = useCallback(async (
    playlistId: string, 
    tracks: Track[]
  ): Promise<void> => {
    if (!user || tracks.length === 0) return;

    try {
      // Get current max position
      const { data: existing } = await supabase
        .from("user_playlist_tracks")
        .select("position")
        .eq("playlist_id", playlistId)
        .order("position", { ascending: false })
        .limit(1);

      const startPosition = existing && existing.length > 0 ? existing[0].position + 1 : 0;

      const trackInserts = tracks.map((track, index) => ({
        playlist_id: playlistId,
        title: track.title,
        artist: track.artist,
        album: track.album || null,
        duration: track.duration,
        youtube_id: track.youtubeId || null,
        thumbnail_url: track.thumbnailUrl || null,
        channel_title: track.channelTitle || null,
        position: startPosition + index,
      }));

      const { error: tracksError } = await supabase
        .from("user_playlist_tracks")
        .insert(trackInserts);

      if (tracksError) throw tracksError;

      // Update track count
      const { count } = await supabase
        .from("user_playlist_tracks")
        .select("*", { count: "exact", head: true })
        .eq("playlist_id", playlistId);

      await supabase
        .from("user_playlists")
        .update({ track_count: count || 0 })
        .eq("id", playlistId);

      toast.success(`Added ${tracks.length} track(s) to playlist`);
      await refreshPlaylists();
    } catch (error) {
      console.error("Error adding tracks:", error);
      toast.error("Failed to add tracks");
    }
  }, [user, refreshPlaylists]);

  const removeTrackFromPlaylist = useCallback(async (
    playlistId: string, 
    trackId: string
  ): Promise<void> => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from("user_playlist_tracks")
        .delete()
        .eq("id", trackId)
        .eq("playlist_id", playlistId);

      if (error) throw error;

      // Update track count
      const { count } = await supabase
        .from("user_playlist_tracks")
        .select("*", { count: "exact", head: true })
        .eq("playlist_id", playlistId);

      await supabase
        .from("user_playlists")
        .update({ track_count: count || 0 })
        .eq("id", playlistId);

      await refreshPlaylists();
    } catch (error) {
      console.error("Error removing track:", error);
      toast.error("Failed to remove track");
    }
  }, [user, refreshPlaylists]);

  const reorderPlaylistTracks = useCallback(async (
    playlistId: string,
    trackIds: string[]
  ): Promise<void> => {
    if (!user) return;

    try {
      // Update positions for all tracks in the new order
      const updates = trackIds.map((id, index) => 
        supabase
          .from("user_playlist_tracks")
          .update({ position: index })
          .eq("id", id)
          .eq("playlist_id", playlistId)
      );

      await Promise.all(updates);
    } catch (error) {
      console.error("Error reordering tracks:", error);
      toast.error("Failed to reorder tracks");
    }
  }, [user]);

  const getPlaylistTracks = useCallback(async (playlistId: string): Promise<Track[]> => {
    try {
      const { data, error } = await supabase
        .from("user_playlist_tracks")
        .select("*")
        .eq("playlist_id", playlistId)
        .order("position", { ascending: true });

      if (error) throw error;

      return (data || []).map((t: PlaylistTrack) => ({
        id: t.id,
        title: t.title,
        artist: t.artist,
        album: t.album || undefined,
        duration: t.duration,
        youtubeId: t.youtube_id || undefined,
        thumbnailUrl: t.thumbnail_url || undefined,
        channelTitle: t.channel_title || undefined,
      }));
    } catch (error) {
      console.error("Error loading playlist tracks:", error);
      return [];
    }
  }, []);

  return {
    userPlaylists,
    isLoading,
    createPlaylist,
    updatePlaylist,
    deletePlaylist,
    addTracksToPlaylist,
    removeTrackFromPlaylist,
    reorderPlaylistTracks,
    getPlaylistTracks,
    refreshPlaylists,
  };
};
