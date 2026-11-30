import { useState, useCallback, useEffect } from "react";
import { Track } from "@/types/room";

interface UseYouTubePlayerReturn {
  currentTrack: Track | null;
  queue: Track[];
  isPlaying: boolean;
  progress: number;
  duration: number;
  togglePlayPause: () => void;
  skipTrack: () => void;
  addToQueue: (track: Track) => void;
  setQueue: React.Dispatch<React.SetStateAction<Track[]>>;
  handleProgress: (currentTime: number, totalDuration: number) => void;
  handleEnded: () => void;
}

export const useYouTubePlayer = (initialTracks: Track[] = []): UseYouTubePlayerReturn => {
  const [queue, setQueue] = useState<Track[]>(initialTracks.slice(1));
  const [currentTrack, setCurrentTrack] = useState<Track | null>(initialTracks[0] || null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  const togglePlayPause = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const skipTrack = useCallback(() => {
    if (queue.length > 0) {
      setCurrentTrack(queue[0]);
      setQueue((q) => q.slice(1));
      setProgress(0);
      setDuration(0);
    } else {
      setCurrentTrack(null);
      setIsPlaying(false);
    }
  }, [queue]);

  const addToQueue = useCallback((track: Track) => {
    setQueue((q) => [...q, track]);
    // If nothing is playing, start this track
    if (!currentTrack) {
      setCurrentTrack(track);
      setIsPlaying(true);
    }
  }, [currentTrack]);

  const handleProgress = useCallback((currentTime: number, totalDuration: number) => {
    setProgress((currentTime / totalDuration) * 100);
    setDuration(totalDuration);
  }, []);

  const handleEnded = useCallback(() => {
    skipTrack();
  }, [skipTrack]);

  return {
    currentTrack,
    queue,
    isPlaying,
    progress,
    duration,
    togglePlayPause,
    skipTrack,
    addToQueue,
    setQueue,
    handleProgress,
    handleEnded,
  };
};
