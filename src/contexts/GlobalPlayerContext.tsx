import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import { Track, TrackCredits } from "@/types/room";
import type { Database } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface RoomTrackDb {
  id: string;
  room_id: string;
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
  credits: unknown;
  position: number;
  is_current: boolean | null;
  added_at: string;
}

function mapDbTrackToTrack(dbTrack: RoomTrackDb): Track {
  return {
    id: dbTrack.id,
    title: dbTrack.title,
    artist: dbTrack.artist,
    album: dbTrack.album || undefined,
    duration: dbTrack.duration,
    youtubeId: dbTrack.youtube_id || undefined,
    thumbnailUrl: dbTrack.thumbnail_url || undefined,
    channelTitle: dbTrack.channel_title || undefined,
    isOfficial: dbTrack.is_official || undefined,
    year: dbTrack.year || undefined,
    genre: dbTrack.genre || undefined,
    mood: dbTrack.mood || undefined,
    linerNotes: dbTrack.liner_notes || undefined,
    credits: dbTrack.credits as TrackCredits | undefined,
  };
}

interface RoomInfo {
  id: string;
  name: string;
  mood: string;
}

export type RepeatMode = "off" | "all" | "one";

interface GlobalPlayerState {
  currentRoom: RoomInfo | null;
  currentTrack: Track | null;
  queue: Track[];
  playedTracks: Track[];
  isPlaying: boolean;
  progress: number;
  duration: number;
  isMuted: boolean;
  volume: number;
  seekToTime: number | null;
  repeatMode: RepeatMode;
  playbackError: string | null;
}

interface GlobalPlayerContextType extends GlobalPlayerState {
  enterRoom: (roomId: string) => Promise<void>;
  leaveRoom: () => void;
  setIsPlaying: (playing: boolean) => void;
  togglePlayPause: () => void;
  skipTrack: () => void;
  previousTrack: () => void;
  setIsMuted: (muted: boolean) => void;
  setVolume: (volume: number) => void;
  handleProgress: (currentTime: number, totalDuration: number) => void;
  handleEnded: () => void;
  seekTo: (percentage: number) => void;
  onSeekComplete: () => void;
  addToQueue: (track: Track) => Promise<void>;
  setRepeatMode: (mode: RepeatMode) => void;
  playFromQueue: (trackId: string) => Promise<void>;
  playFromHistory: (trackId: string) => Promise<void>;
  onPlaybackStart: () => void;
  onPlaybackError: (error: string) => void;
  isInRoom: boolean;
}

const GlobalPlayerContext = createContext<GlobalPlayerContextType | null>(null);

export const useGlobalPlayer = () => {
  const context = useContext(GlobalPlayerContext);
  if (!context) {
    throw new Error("useGlobalPlayer must be used within GlobalPlayerProvider");
  }
  return context;
};

export const GlobalPlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentRoom, setCurrentRoom] = useState<RoomInfo | null>(null);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [playedTracks, setPlayedTracks] = useState<Track[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  // Start muted to allow autoplay per browser policies
  const [isMuted, setIsMuted] = useState(true);
  const [volume, setVolume] = useState(1);
  const [seekToTime, setSeekToTime] = useState<number | null>(null);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>("off");
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const playbackTimeoutRef = useRef<number | null>(null);
  const hasPlaybackStartedRef = useRef(false);

  const loadRoomTracks = async (roomId: string) => {
    const { data, error } = await supabase
      .from("room_tracks")
      .select("*")
      .eq("room_id", roomId)
      .order("position", { ascending: true });

    if (error) {
      console.error("Error loading tracks:", error);
      return;
    }

    if (data && data.length > 0) {
      const tracks = (data as unknown as RoomTrackDb[]).map(mapDbTrackToTrack);
      const currentIndex = data.findIndex((t) => t.is_current);
      
      if (currentIndex >= 0) {
        setCurrentTrack(tracks[currentIndex]);
        setQueue(tracks.filter((_, i) => i > currentIndex));
      } else {
        setCurrentTrack(tracks[0]);
        setQueue(tracks.slice(1));
      }
    } else {
      setCurrentTrack(null);
      setQueue([]);
    }
  };

  const enterRoom = useCallback(async (roomId: string) => {
    // If already in this room, do nothing
    if (currentRoom?.id === roomId) return;

    // Clean up previous room subscription
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    // Load room info
    const { data: roomData, error: roomError } = await supabase
      .from("rooms")
      .select("id, name, mood")
      .eq("id", roomId)
      .single();

    if (roomError || !roomData) {
      console.error("Error loading room:", roomError);
      return;
    }

    setCurrentRoom({ id: roomData.id, name: roomData.name, mood: roomData.mood });
    setProgress(0);
    setDuration(0);
    setPlayedTracks([]);
    setRepeatMode("off");
    
    // Load tracks
    await loadRoomTracks(roomId);
    
    // Auto-start playback when entering room
    setIsPlaying(true);

    // Subscribe to realtime changes
    channelRef.current = supabase
      .channel(`global-room-tracks-${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "room_tracks",
          filter: `room_id=eq.${roomId}`,
        },
        async () => {
          await loadRoomTracks(roomId);
        }
      )
      .subscribe();
  }, [currentRoom?.id]);

  const leaveRoom = useCallback(() => {
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
    setCurrentRoom(null);
    setCurrentTrack(null);
    setQueue([]);
    setPlayedTracks([]);
    setIsPlaying(false);
    setProgress(0);
    setDuration(0);
    setRepeatMode("off");
  }, []);

  const togglePlayPause = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const skipTrack = useCallback(async () => {
    if (!currentRoom) return;
    
    // Archive current track to playedTracks
    if (currentTrack) {
      setPlayedTracks((prev) => [...prev, currentTrack]);
    }

    if (queue.length === 0) {
      // Queue is empty - check if we should loop
      if (repeatMode === "all" && playedTracks.length > 0) {
        // Restart from played tracks
        const allTracksToReplay = currentTrack 
          ? [...playedTracks, currentTrack] 
          : [...playedTracks];
        const firstTrack = allTracksToReplay[0];
        const restTracks = allTracksToReplay.slice(1);
        
        try {
          await supabase
            .from("room_tracks")
            .update({ is_current: false })
            .eq("room_id", currentRoom.id);

          await supabase
            .from("room_tracks")
            .update({ is_current: true })
            .eq("id", firstTrack.id);
        } catch (error) {
          console.error("Error looping track:", error);
          return;
        }
        
        setCurrentTrack(firstTrack);
        setQueue(restTracks);
        setPlayedTracks([]);
        setProgress(0);
        setDuration(0);
        return;
      }
      
      setCurrentTrack(null);
      setIsPlaying(false);
      setProgress(0);
      setDuration(0);
      return;
    }

    const nextTrack = queue[0];

    try {
      await supabase
        .from("room_tracks")
        .update({ is_current: false })
        .eq("room_id", currentRoom.id);

      await supabase
        .from("room_tracks")
        .update({ is_current: true })
        .eq("id", nextTrack.id);
    } catch (error) {
      console.error("Error skipping track:", error);
      return;
    }

    setCurrentTrack(nextTrack);
    setQueue((q) => q.slice(1));
    setProgress(0);
    setDuration(0);
  }, [queue, currentRoom, currentTrack, repeatMode, playedTracks]);

  const previousTrack = useCallback(async () => {
    if (!currentRoom || playedTracks.length === 0) return;

    const prev = playedTracks[playedTracks.length - 1];

    try {
      await supabase
        .from("room_tracks")
        .update({ is_current: false })
        .eq("room_id", currentRoom.id);

      await supabase
        .from("room_tracks")
        .update({ is_current: true })
        .eq("id", prev.id);
    } catch (error) {
      console.error("Error going to previous track:", error);
      return;
    }

    // Put current track at front of queue
    if (currentTrack) {
      setQueue((q) => [currentTrack, ...q]);
    }

    setCurrentTrack(prev);
    setPlayedTracks((h) => h.slice(0, -1));
    setProgress(0);
    setDuration(0);
  }, [playedTracks, currentTrack, currentRoom]);

  const playFromQueue = useCallback(async (trackId: string) => {
    if (!currentRoom) return;
    
    const selectedIndex = queue.findIndex((t) => t.id === trackId);
    if (selectedIndex < 0) return;

    const selectedTrack = queue[selectedIndex];
    // Tracks before the selected one go to playedTracks
    const tracksBeforeSelected = queue.slice(0, selectedIndex);
    const nextQueue = queue.slice(selectedIndex + 1);

    try {
      await supabase
        .from("room_tracks")
        .update({ is_current: false })
        .eq("room_id", currentRoom.id);

      await supabase
        .from("room_tracks")
        .update({ is_current: true })
        .eq("id", trackId);
    } catch (error) {
      console.error("Error selecting track:", error);
      return;
    }

    // Archive current and skipped tracks
    if (currentTrack) {
      setPlayedTracks((prev) => [...prev, currentTrack, ...tracksBeforeSelected]);
    } else {
      setPlayedTracks((prev) => [...prev, ...tracksBeforeSelected]);
    }

    setCurrentTrack(selectedTrack);
    setQueue(nextQueue);
    setProgress(0);
    setDuration(0);
    setIsPlaying(true);
  }, [queue, currentRoom, currentTrack]);

  const playFromHistory = useCallback(async (trackId: string) => {
    if (!currentRoom) return;
    
    const selectedIndex = playedTracks.findIndex((t) => t.id === trackId);
    if (selectedIndex < 0) return;

    const selectedTrack = playedTracks[selectedIndex];
    // Tracks after selected go back to front of queue (in order)
    const tracksAfterSelected = playedTracks.slice(selectedIndex + 1);

    try {
      await supabase
        .from("room_tracks")
        .update({ is_current: false })
        .eq("room_id", currentRoom.id);

      await supabase
        .from("room_tracks")
        .update({ is_current: true })
        .eq("id", trackId);
    } catch (error) {
      console.error("Error playing from history:", error);
      return;
    }

    // Put current track and tracks after selected at front of queue
    if (currentTrack) {
      setQueue((q) => [...tracksAfterSelected, currentTrack, ...q]);
    } else {
      setQueue((q) => [...tracksAfterSelected, ...q]);
    }

    setCurrentTrack(selectedTrack);
    setPlayedTracks((h) => h.slice(0, selectedIndex));
    setProgress(0);
    setDuration(0);
    setIsPlaying(true);
  }, [playedTracks, currentTrack, currentRoom]);

  const handleProgress = useCallback((currentTime: number, totalDuration: number) => {
    setProgress((currentTime / totalDuration) * 100);
    setDuration(totalDuration);
  }, []);

  const handleEnded = useCallback(() => {
    if (repeatMode === "one") {
      // Repeat current track
      setSeekToTime(0);
      setProgress(0);
      setIsPlaying(true);
    } else {
      skipTrack();
    }
  }, [repeatMode, skipTrack]);

  const seekTo = useCallback((percentage: number) => {
    if (duration > 0) {
      const timeInSeconds = (percentage / 100) * duration;
      setSeekToTime(timeInSeconds);
      setProgress(percentage);
    }
  }, [duration]);

  const onSeekComplete = useCallback(() => {
    setSeekToTime(null);
  }, []);

  // Find alternative track from official channels
  const findAlternativeTrack = useCallback(async (track: Track): Promise<string | null> => {
    try {
      const { data, error } = await supabase.functions.invoke('find-alternative-track', {
        body: {
          title: track.title,
          artist: track.artist,
          failedYoutubeId: track.youtubeId,
        },
      });
      
      if (error || !data?.alternative) {
        return null;
      }
      
      return data.alternative.videoId;
    } catch {
      return null;
    }
  }, []);

  // Called when playback actually starts
  const onPlaybackStart = useCallback(() => {
    hasPlaybackStartedRef.current = true;
    if (playbackTimeoutRef.current) {
      clearTimeout(playbackTimeoutRef.current);
      playbackTimeoutRef.current = null;
    }
    setPlaybackError(null);
  }, []);

  // Called when there's a playback error - try to find alternative first
  const onPlaybackError = useCallback(async (error: string) => {
    if (playbackTimeoutRef.current) {
      clearTimeout(playbackTimeoutRef.current);
      playbackTimeoutRef.current = null;
    }
    
    // Try to find an alternative from official channels
    if (currentTrack) {
      setPlaybackError("Finding alternative...");
      const alternativeId = await findAlternativeTrack(currentTrack);
      
      if (alternativeId) {
        // Update the current track with the new YouTube ID
        setCurrentTrack({
          ...currentTrack,
          youtubeId: alternativeId,
        });
        setPlaybackError(null);
        hasPlaybackStartedRef.current = false;
        
        // Also update in database if we're in a room
        if (currentRoom) {
          try {
            await supabase
              .from("room_tracks")
              .update({ youtube_id: alternativeId })
              .eq("id", currentTrack.id);
          } catch (e) {
            console.error("Failed to update track in database:", e);
          }
        }
        return;
      }
    }
    
    // No alternative found, skip to next track
    setPlaybackError(`Skipping: ${error}`);
    toast.error(`Track unavailable: ${currentTrack?.title || 'Unknown'}`);
    setTimeout(() => {
      skipTrack();
    }, 1500);
  }, [currentTrack, currentRoom, findAlternativeTrack, skipTrack]);

  // Set up playback timeout when track changes to auto-find alternatives
  useEffect(() => {
    if (!currentTrack || !isPlaying) return;
    
    hasPlaybackStartedRef.current = false;
    
    // Clear any existing timeout
    if (playbackTimeoutRef.current) {
      clearTimeout(playbackTimeoutRef.current);
    }
    
    // Set 5 second timeout for playback to start
    playbackTimeoutRef.current = window.setTimeout(async () => {
      if (!hasPlaybackStartedRef.current) {
        // Try to find an alternative first
        setPlaybackError("Finding alternative...");
        const alternativeId = await findAlternativeTrack(currentTrack);
        
        if (alternativeId) {
          setCurrentTrack({
            ...currentTrack,
            youtubeId: alternativeId,
          });
          setPlaybackError(null);
          hasPlaybackStartedRef.current = false;
          
          // Also update in database
          if (currentRoom) {
            try {
              await supabase
                .from("room_tracks")
                .update({ youtube_id: alternativeId })
                .eq("id", currentTrack.id);
            } catch (e) {
              console.error("Failed to update track in database:", e);
            }
          }
          return;
        }
        
        // No alternative, skip
        setPlaybackError("Skipping: No audio available");
        toast.error(`Track unavailable: ${currentTrack.title}`);
        setTimeout(() => {
          skipTrack();
        }, 1500);
      }
    }, 6000);
    
    return () => {
      if (playbackTimeoutRef.current) {
        clearTimeout(playbackTimeoutRef.current);
      }
    };
  }, [currentTrack?.id, isPlaying, skipTrack, findAlternativeTrack, currentRoom]);

  const addToQueue = useCallback(async (track: Track) => {
    if (!currentRoom) return;

    try {
      const { data: existing } = await supabase
        .from("room_tracks")
        .select("position")
        .eq("room_id", currentRoom.id)
        .order("position", { ascending: false })
        .limit(1);

      const nextPosition = existing && existing.length > 0 ? existing[0].position + 1 : 0;
      const isFirst = nextPosition === 0;

      const { data: inserted, error } = await supabase
        .from("room_tracks")
        .insert({
          room_id: currentRoom.id,
          title: track.title,
          artist: track.artist,
          album: track.album || null,
          duration: track.duration,
          youtube_id: track.youtubeId || null,
          thumbnail_url: track.thumbnailUrl || null,
          channel_title: track.channelTitle || null,
          is_official: track.isOfficial || false,
          year: track.year || null,
          genre: track.genre || null,
          mood: track.mood || null,
          liner_notes: track.linerNotes || null,
          credits: (track.credits || null) as unknown,
          position: nextPosition,
          is_current: isFirst,
        } as Database["public"]["Tables"]["room_tracks"]["Insert"])
        .select("*")
        .single();

      if (error) throw error;
      if (!inserted) throw new Error("Insert returned no row");

      const insertedTrack = mapDbTrackToTrack(inserted as unknown as RoomTrackDb);

      if (isFirst) {
        setCurrentTrack(insertedTrack);
        setIsPlaying(true);
      } else {
        setQueue((q) => [...q, insertedTrack]);
      }
    } catch (error) {
      console.error("Error adding track:", error);
    }
  }, [currentRoom]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, []);

  const value: GlobalPlayerContextType = {
    currentRoom,
    currentTrack,
    queue,
    playedTracks,
    isPlaying,
    progress,
    duration,
    isMuted,
    volume,
    seekToTime,
    repeatMode,
    playbackError,
    enterRoom,
    leaveRoom,
    setIsPlaying,
    togglePlayPause,
    skipTrack,
    previousTrack,
    setIsMuted,
    setVolume,
    handleProgress,
    handleEnded,
    seekTo,
    onSeekComplete,
    addToQueue,
    setRepeatMode,
    playFromQueue,
    playFromHistory,
    onPlaybackStart,
    onPlaybackError,
    isInRoom: currentRoom !== null,
  };

  return (
    <GlobalPlayerContext.Provider value={value}>
      {children}
    </GlobalPlayerContext.Provider>
  );
};
