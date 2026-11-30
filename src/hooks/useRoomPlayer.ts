import { useState, useEffect, useCallback } from "react";
import { Track, TrackCredits } from "@/types/room";
import type { Database } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { RepeatMode } from "@/contexts/GlobalPlayerContext";

// Re-export RepeatMode for backwards compatibility
export type { RepeatMode } from "@/contexts/GlobalPlayerContext";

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

interface UseRoomPlayerReturn {
  currentTrack: Track | null;
  queue: Track[];
  history: Track[];
  isPlaying: boolean;
  progress: number;
  duration: number;
  isLoading: boolean;
  autoPlay: boolean;
  seekToTime: number | null;
  repeatMode: RepeatMode;
  isShuffled: boolean;
  setAutoPlay: (value: boolean) => void;
  setRepeatMode: (mode: RepeatMode) => void;
  toggleShuffle: () => void;
  togglePlayPause: () => void;
  skipTrack: () => void;
  previousTrack: () => void;
  addToQueue: (track: Track) => Promise<void>;
  playFromQueue: (trackId: string) => Promise<void>;
  playFromHistory: (trackId: string) => Promise<void>;
  handleProgress: (currentTime: number, totalDuration: number) => void;
  handleEnded: () => void;
  seekTo: (percentage: number) => void;
  onSeekComplete: () => void;
}

export const useRoomPlayer = (roomId: string): UseRoomPlayerReturn => {
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [autoPlay, setAutoPlay] = useState(true);
  const [seekToTime, setSeekToTime] = useState<number | null>(null);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>("off");
  const [isShuffled, setIsShuffled] = useState(false);
  const [allTracks, setAllTracks] = useState<Track[]>([]); // Keep full list for repeat all
  const [originalQueue, setOriginalQueue] = useState<Track[]>([]); // Keep original order for unshuffle
  const [history, setHistory] = useState<Track[]>([]); // Track history for previous button

  // Load tracks from database
  useEffect(() => {
    if (!roomId) return;

    const loadTracks = async () => {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from("room_tracks")
          .select("*")
          .eq("room_id", roomId)
          .order("position", { ascending: true });

        if (error) throw error;

        if (data && data.length > 0) {
          const tracks = (data as unknown as RoomTrackDb[]).map(mapDbTrackToTrack);
          setAllTracks(tracks); // Store all tracks for repeat all
          const currentIndex = data.findIndex((t) => t.is_current);
          
          if (currentIndex >= 0) {
            setCurrentTrack(tracks[currentIndex]);
            setQueue(tracks.filter((_, i) => i > currentIndex));
          } else {
            setCurrentTrack(tracks[0]);
            setQueue(tracks.slice(1));
          }
        }
      } catch (error) {
        console.error("Error loading tracks:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadTracks();

    // Subscribe to realtime changes
    const channel = supabase
      .channel(`room-tracks-${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "room_tracks",
          filter: `room_id=eq.${roomId}`,
        },
        async () => {
          // Reload tracks on any change
          const { data } = await supabase
            .from("room_tracks")
            .select("*")
            .eq("room_id", roomId)
            .order("position", { ascending: true });

          if (data) {
            const tracks = (data as unknown as RoomTrackDb[]).map(mapDbTrackToTrack);
            const currentIndex = data.findIndex((t) => t.is_current);
            
            if (currentIndex >= 0) {
              setCurrentTrack(tracks[currentIndex]);
              setQueue(tracks.filter((_, i) => i > currentIndex));
            } else if (tracks.length > 0) {
              setCurrentTrack(tracks[0]);
              setQueue(tracks.slice(1));
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId]);

  const togglePlayPause = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const playFromQueue = useCallback(async (trackId: string) => {
    const selectedIndex = queue.findIndex((t) => t.id === trackId);
    if (selectedIndex < 0) return;

    const selectedTrack = queue[selectedIndex];
    const nextQueue = queue.slice(selectedIndex + 1);

    try {
      // Ensure only one current track for the room.
      await supabase
        .from("room_tracks")
        .update({ is_current: false })
        .eq("room_id", roomId);

      await supabase
        .from("room_tracks")
        .update({ is_current: true })
        .eq("id", trackId);
    } catch (error) {
      console.error("Error selecting track:", error);
      toast.error("Failed to play selected track");
      return;
    }

    setCurrentTrack(selectedTrack);
    setQueue(nextQueue);
    setProgress(0);
    setDuration(0);
    setIsPlaying(true);
  }, [queue, roomId]);

  const skipTrack = useCallback(async () => {
    // Archive current track to history (append at end for chronological order)
    if (currentTrack) {
      setHistory((h) => [...h, currentTrack]);
    }

    if (queue.length === 0) {
      // Queue is empty - check if we should loop
      if (repeatMode === "all" && history.length > 0) {
        // Restart from played tracks (history)
        const allTracksToReplay = currentTrack 
          ? [...history, currentTrack] 
          : [...history];
        const firstTrack = allTracksToReplay[0];
        const restTracks = allTracksToReplay.slice(1);
        
        try {
          await supabase
            .from("room_tracks")
            .update({ is_current: false })
            .eq("room_id", roomId);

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
        setHistory([]);
        setProgress(0);
        setDuration(0);
        setIsPlaying(true);
        return;
      }
      
      setCurrentTrack(null);
      setIsPlaying(false);
      setProgress(0);
      setDuration(0);
      return;
    }

    const nextTrack = queue[0];
    const wasPlaying = isPlaying;

    try {
      // Ensure only one current track for the room.
      await supabase
        .from("room_tracks")
        .update({ is_current: false })
        .eq("room_id", roomId);

      await supabase
        .from("room_tracks")
        .update({ is_current: true })
        .eq("id", nextTrack.id);
    } catch (error) {
      console.error("Error skipping track:", error);
      toast.error("Failed to skip track");
      return;
    }

    setCurrentTrack(nextTrack);
    setQueue((q) => q.slice(1));
    setProgress(0);
    setDuration(0);

    // Continue playing if we were playing before, or start if no track was playing
    if (wasPlaying || !currentTrack) {
      setIsPlaying(true);
    }
  }, [queue, roomId, currentTrack, isPlaying, repeatMode, history]);

  const previousTrack = useCallback(async () => {
    if (history.length === 0) return;

    // Get the last track from history (most recently played)
    const prev = history[history.length - 1];
    const wasPlaying = isPlaying;

    try {
      await supabase
        .from("room_tracks")
        .update({ is_current: false })
        .eq("room_id", roomId);

      await supabase
        .from("room_tracks")
        .update({ is_current: true })
        .eq("id", prev.id);
    } catch (error) {
      console.error("Error going to previous track:", error);
      toast.error("Failed to go to previous track");
      return;
    }

    // Put current track back at front of queue
    if (currentTrack) {
      setQueue((q) => [currentTrack, ...q]);
    }

    setCurrentTrack(prev);
    setHistory((h) => h.slice(0, -1)); // Remove last item
    setProgress(0);
    setDuration(0);

    if (wasPlaying) {
      setIsPlaying(true);
    }
  }, [history, currentTrack, isPlaying, roomId]);

  const playFromHistory = useCallback(async (trackId: string) => {
    const selectedIndex = history.findIndex((t) => t.id === trackId);
    if (selectedIndex < 0) return;

    const selectedTrack = history[selectedIndex];
    const wasPlaying = isPlaying;

    try {
      await supabase
        .from("room_tracks")
        .update({ is_current: false })
        .eq("room_id", roomId);

      await supabase
        .from("room_tracks")
        .update({ is_current: true })
        .eq("id", trackId);
    } catch (error) {
      console.error("Error playing from history:", error);
      toast.error("Failed to play track");
      return;
    }

    // Put current track back at front of queue
    if (currentTrack) {
      setQueue((q) => [currentTrack, ...q]);
    }

    // Move played track from history, keep tracks before it in history
    setHistory((h) => h.filter((_, i) => i !== selectedIndex));
    setCurrentTrack(selectedTrack);
    setProgress(0);
    setDuration(0);

    if (wasPlaying) {
      setIsPlaying(true);
    }
  }, [history, currentTrack, isPlaying, roomId]);

  // Fisher-Yates shuffle algorithm
  const shuffleArray = <T,>(array: T[]): T[] => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };

  const toggleShuffle = useCallback(() => {
    setIsShuffled(prev => {
      if (!prev) {
        // Turning shuffle ON - save original queue and shuffle
        setOriginalQueue(queue);
        setQueue(shuffleArray(queue));
        return true;
      } else {
        // Turning shuffle OFF - restore original order
        setQueue(originalQueue);
        return false;
      }
    });
  }, [queue, originalQueue]);

  const addToQueue = useCallback(async (track: Track) => {
    try {
      // Get next position
      const { data: existing } = await supabase
        .from("room_tracks")
        .select("position")
        .eq("room_id", roomId)
        .order("position", { ascending: false })
        .limit(1);

      const nextPosition = existing && existing.length > 0 ? existing[0].position + 1 : 0;
      const isFirst = nextPosition === 0;
      // Auto-play if enabled and nothing is currently playing
      const shouldAutoPlay = autoPlay && !currentTrack;

      const { data: inserted, error } = await supabase
        .from("room_tracks")
        .insert({
          room_id: roomId,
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
        if (shouldAutoPlay) {
          setIsPlaying(true);
        }
      } else {
        setQueue((q) => [...q, insertedTrack]);
      }
    } catch (error) {
      console.error("Error adding track:", error);
      toast.error("Failed to add track to queue");
    }
  }, [roomId, autoPlay, currentTrack]);

  const handleProgress = useCallback((currentTime: number, totalDuration: number) => {
    setProgress((currentTime / totalDuration) * 100);
    setDuration(totalDuration);
  }, []);

  const handleEnded = useCallback(() => {
    if (repeatMode === "one") {
      // Repeat the current track by seeking to start
      setSeekToTime(0);
      setProgress(0);
      setIsPlaying(true);
    } else {
      // skipTrack handles repeat all logic internally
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

  return {
    currentTrack,
    queue,
    history,
    isPlaying,
    progress,
    duration,
    isLoading,
    autoPlay,
    seekToTime,
    repeatMode,
    isShuffled,
    setAutoPlay,
    setRepeatMode,
    toggleShuffle,
    togglePlayPause,
    skipTrack,
    previousTrack,
    addToQueue,
    playFromQueue,
    playFromHistory,
    handleProgress,
    handleEnded,
    seekTo,
    onSeekComplete,
  };
};
