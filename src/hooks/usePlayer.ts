import { useState, useEffect, useCallback } from "react";
import { Track, mockTracks } from "@/types/room";

interface UsePlayerReturn {
  currentTrack: Track | null;
  queue: Track[];
  isPlaying: boolean;
  progress: number;
  togglePlayPause: () => void;
  skipTrack: () => void;
  addToQueue: (track: Track) => void;
}

export const usePlayer = (): UsePlayerReturn => {
  const [queue, setQueue] = useState<Track[]>(mockTracks.slice(1));
  const [currentTrack, setCurrentTrack] = useState<Track | null>(mockTracks[0]);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);

  // Simulate playback progress
  useEffect(() => {
    if (!isPlaying || !currentTrack) return;

    const interval = setInterval(() => {
      setProgress((prev) => {
        const newProgress = prev + (100 / currentTrack.duration);
        if (newProgress >= 100) {
          // Move to next track
          if (queue.length > 0) {
            setCurrentTrack(queue[0]);
            setQueue((q) => q.slice(1));
          }
          return 0;
        }
        return newProgress;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isPlaying, currentTrack, queue]);

  const togglePlayPause = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const skipTrack = useCallback(() => {
    if (queue.length > 0) {
      setCurrentTrack(queue[0]);
      setQueue((q) => q.slice(1));
      setProgress(0);
    }
  }, [queue]);

  const addToQueue = useCallback((track: Track) => {
    setQueue((q) => [...q, track]);
  }, []);

  return {
    currentTrack,
    queue,
    isPlaying,
    progress,
    togglePlayPause,
    skipTrack,
    addToQueue,
  };
};
