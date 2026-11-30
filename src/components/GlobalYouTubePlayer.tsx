import { useGlobalPlayer } from "@/contexts/GlobalPlayerContext";
import YouTubePlayer from "@/components/YouTubePlayer";

const GlobalYouTubePlayer = () => {
  const {
    currentTrack,
    isPlaying,
    isMuted,
    volume,
    seekToTime,
    handleProgress,
    handleEnded,
    onSeekComplete,
    onPlaybackStart,
    onPlaybackError,
    isInRoom,
  } = useGlobalPlayer();

  // Only render the player when we're in a room and have a valid track with youtubeId
  // This prevents conflicts with the landing page's local player
  if (!isInRoom || !currentTrack?.youtubeId) {
    return null;
  }

  return (
    <YouTubePlayer
      videoId={currentTrack.youtubeId}
      isPlaying={isPlaying}
      isMuted={isMuted}
      volume={volume}
      seekTo={seekToTime}
      onProgress={handleProgress}
      onEnded={handleEnded}
      onSeekComplete={onSeekComplete}
      onPlaybackStart={onPlaybackStart}
      onError={onPlaybackError}
    />
  );
};

export default GlobalYouTubePlayer;
