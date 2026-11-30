import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Music, Disc3 } from "lucide-react";
import VinylRecord from "@/components/VinylRecord";
import YouTubePlayer from "@/components/YouTubePlayer";
import ExplicitBadge from "@/components/ExplicitBadge";
import { useLandingPlayer } from "@/hooks/useLandingPlayer";
import { useAuth } from "@/hooks/useAuth";

const Landing = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  // Start muted to allow autoplay, show unmute prompt
  const [isMuted, setIsMuted] = useState(true);
  const [hasUserInteracted, setHasUserInteracted] = useState(false);
  
  const {
    currentTrack,
    isPlaying,
    progress,
    duration,
    seekToTime,
    playbackError,
    togglePlayPause,
    skipTrack,
    previousTrack,
    handleProgress,
    handleEnded,
    seekTo,
    onSeekComplete,
    onPlaybackStart,
    onPlaybackError,
  } = useLandingPlayer();

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const percent = ((e.clientX - rect.left) / rect.width) * 100;
    const clampedPercent = Math.max(0, Math.min(100, percent));
    seekTo(clampedPercent);
  };

  const handleEnter = () => {
    navigate("/browse");
  };

  const handleUnmute = () => {
    setIsMuted(false);
    setHasUserInteracted(true);
    // Ensure playback is active after user interaction
    if (!isPlaying) {
      togglePlayPause();
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const currentTime = duration > 0 ? (progress / 100) * duration : 0;

  // Show unmute prompt if playing but still muted
  const showUnmutePrompt = isPlaying && isMuted && !hasUserInteracted;

  return (
    <div className="h-screen md:max-h-screen md:overflow-hidden bg-background flex flex-col relative">
      {/* Hidden YouTube Player */}
      <YouTubePlayer
        videoId={currentTrack?.youtubeId || null}
        isPlaying={isPlaying}
        isMuted={isMuted}
        seekTo={seekToTime}
        onProgress={handleProgress}
        onEnded={handleEnded}
        onSeekComplete={onSeekComplete}
        onPlaybackStart={onPlaybackStart}
        onError={onPlaybackError}
      />

      {/* Subtle playback error notification */}
      {playbackError && (
        <div 
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 px-2.5 py-1 text-muted-foreground/60 text-[10px] tracking-wide"
          style={{
            animation: 'fadeInSlow 1.2s ease-out forwards, fadeOutQuick 0.3s ease-in 1.5s forwards',
          }}
        >
          {playbackError}
        </div>
      )}

      {/* Unmute prompt overlay */}
      {showUnmutePrompt && (
        <button
          onClick={handleUnmute}
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2.5 bg-foreground text-background rounded-full shadow-lg hover:bg-foreground/90 transition-all animate-pulse"
        >
          <VolumeX className="w-4 h-4" />
          <span className="text-sm font-medium">Toca para activar el sonido</span>
        </button>
      )}

      {/* Header */}
      <header className="px-4 sm:px-8 py-4 sm:py-6 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          <span className="font-label text-muted-foreground text-sm sm:text-base">AUDEANDO</span>
          <span className="hidden sm:inline text-xs sm:text-sm text-muted-foreground border border-border px-2 sm:px-3 py-2">Modo de prueba</span>
          <button onClick={() => navigate("/records")} className="flex items-center gap-2 rounded-lg border border-[#c6a15b]/35 bg-[#c6a15b]/[0.07] px-2.5 sm:px-3 py-2 text-[#9b783b] hover:bg-[#c6a15b]/[0.14] transition-colors" aria-label="Entrar a Delgado Records Audio Control Station">
            <Disc3 className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            <span className="text-[10px] sm:text-xs font-semibold tracking-[0.08em] whitespace-nowrap">DELGADO RECORDS</span>
            <span className="hidden lg:inline text-[9px] text-muted-foreground tracking-wider">AUDIO CONTROL STATION</span>
          </button>
        </div>
        
        {/* Mini player in header */}
        {currentTrack && (
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-caption text-foreground truncate max-w-[200px] flex items-center justify-end gap-1.5">
                {currentTrack.isExplicit && <ExplicitBadge />}
                <span>{currentTrack.title}</span>
              </p>
              <p className="text-caption text-muted-foreground truncate max-w-[200px]">
                {currentTrack.artist}
              </p>
            </div>
            <div className="flex items-center gap-0.5 sm:gap-1">
              <button
                onClick={previousTrack}
                className="p-1.5 sm:p-2 hover:bg-muted transition-instant"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                onClick={togglePlayPause}
                className="p-1.5 sm:p-2 hover:bg-muted transition-instant"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
              </button>
              <button
                onClick={skipTrack}
                className="p-1.5 sm:p-2 hover:bg-muted transition-instant"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  setIsMuted(!isMuted);
                  setHasUserInteracted(true);
                }}
                className="p-1.5 sm:p-2 hover:bg-muted transition-instant"
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main content - two column layout on md+ */}
      <main className="flex-1 flex flex-col md:flex-row min-h-0">
        {/* Left column - Vinyl */}
        <div className="flex-1 flex items-center justify-center p-4 sm:p-6 md:p-8 lg:p-12 xl:p-20 relative overflow-hidden min-h-[40vh] sm:min-h-[45vh] md:min-h-0">
          {/* Ambient glow background */}
          <div 
            className="absolute inset-0 opacity-30"
            style={{
              background: `radial-gradient(ellipse at center, hsl(var(--brass) / 0.15) 0%, transparent 60%)`,
            }}
          />
          
          {/* Vinyl with realistic styling */}
          <div className="relative">
            <VinylRecord 
              isPlaying={isPlaying} 
              size="hero" 
              showReflection
              albumArt={currentTrack?.thumbnailUrl}
              artist={currentTrack?.artist}
              album={currentTrack?.album}
              title={currentTrack?.title}
            />
            
            {/* Play button overlay when paused */}
            {!isPlaying && (
              <button
                onClick={togglePlayPause}
                className="absolute inset-0 flex items-center justify-center group"
              >
                <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-background/80 border border-border flex items-center justify-center group-hover:bg-muted transition-colors">
                  <Play className="w-5 h-5 sm:w-6 sm:h-6 text-foreground ml-0.5 sm:ml-1" />
                </div>
              </button>
            )}
          </div>
        </div>

        {/* Right column - Information */}
        <div className="w-full md:max-w-sm lg:max-w-md xl:max-w-lg border-t md:border-t-0 md:border-l border-border flex flex-col justify-center p-4 sm:p-6 md:p-8 lg:p-12">
          <div className="space-y-3 sm:space-y-4 md:space-y-5 lg:space-y-6">
            {/* Title - smaller on mobile when track is playing */}
            <div>
              <h1 className="font-serif text-2xl sm:text-3xl md:text-4xl lg:text-display text-foreground mb-2 sm:mb-3 md:mb-4">
                AUDEANDO
              </h1>
              <p className="text-body text-muted-foreground leading-relaxed text-xs sm:text-sm md:text-base hidden sm:block">
                Una plataforma para controlar consolas digitales de audio de forma intuitiva y profesional.
              </p>
            </div>

            {/* Reproduciendo - prominent on mobile */}
            {currentTrack && (
              <>
                <hr className="rule" />
                <div className="space-y-3">
                  <span className="text-[10px] sm:text-caption uppercase tracking-wider text-muted-foreground">
                    Now Playing
                  </span>
                  <div>
                    <p className="text-sm sm:text-body text-foreground font-medium flex items-center gap-1.5">
                      <span>{currentTrack.title}</span>
                      {currentTrack.isExplicit && <ExplicitBadge />}
                    </p>
                    <p className="text-xs sm:text-caption text-muted-foreground">
                      {currentTrack.artist}
                      {currentTrack.album && ` — ${currentTrack.album}`}
                    </p>
                  </div>
                  
                  {/* Progress bar - larger touch target on mobile */}
                  <div className="space-y-1.5">
                    <div 
                      className="h-2 sm:h-1 bg-muted rounded-full overflow-hidden cursor-pointer touch-none"
                      onClick={handleSeek}
                      onTouchStart={(e) => {
                        const touch = e.touches[0];
                        const rect = e.currentTarget.getBoundingClientRect();
                        const percent = ((touch.clientX - rect.left) / rect.width) * 100;
                        seekTo(Math.max(0, Math.min(100, percent)));
                      }}
                    >
                      <div 
                        className="h-full bg-foreground/60 transition-all duration-200"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] sm:text-[11px] text-muted-foreground">
                      <span>{formatTime(currentTime)}</span>
                      <span>{formatTime(duration)}</span>
                    </div>
                  </div>
                  
                  {/* Mobile playback controls - more prominent */}
                  <div className="flex items-center justify-center gap-4 pt-2 sm:hidden">
                    <button
                      onClick={previousTrack}
                      className="p-2 hover:bg-muted transition-instant rounded-full"
                    >
                      <SkipBack className="w-5 h-5" />
                    </button>
                    <button
                      onClick={togglePlayPause}
                      className="p-3 bg-foreground text-background rounded-full hover:bg-foreground/90 transition-instant"
                    >
                      {isPlaying ? (
                        <Pause className="w-5 h-5" />
                      ) : (
                        <Play className="w-5 h-5 ml-0.5" />
                      )}
                    </button>
                    <button
                      onClick={skipTrack}
                      className="p-2 hover:bg-muted transition-instant rounded-full"
                    >
                      <SkipForward className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => {
                        setIsMuted(!isMuted);
                        setHasUserInteracted(true);
                      }}
                      className="p-2 hover:bg-muted transition-instant rounded-full"
                    >
                      {isMuted ? (
                        <VolumeX className="w-5 h-5" />
                      ) : (
                        <Volume2 className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Divider */}
            <hr className="rule hidden sm:block" />

            {/* Metadata - hidden on mobile to save space */}
            <div className="space-y-0 hidden sm:block">
              <div className="metadata-row">
                <span className="metadata-label">Sistema</span>
                <span className="metadata-value">Audio profesional</span>
              </div>
              <div className="metadata-row">
                <span className="metadata-label">Acceso</span>
                <span className="metadata-value">Disponible</span>
              </div>
              <div className="metadata-row">
                <span className="metadata-label">Experiencia</span>
                <span className="metadata-value">Control de consolas</span>
              </div>
            </div>

            {/* Enter button */}
            <button
              onClick={handleEnter}
              className="btn-outline w-full justify-center"
            >
              Entrar a AUDEANDO
            </button>
            <button
              onClick={() => navigate("/records")}
              className="w-full flex items-center justify-center gap-2 rounded-md border border-[#c6a15b]/40 bg-[#c6a15b]/[0.08] px-4 py-3 text-sm font-medium tracking-wide text-[#9b783b] hover:bg-[#c6a15b]/[0.15] transition-colors"
            >
              <Disc3 className="w-4 h-4" />
              DELGADO RECORDS · AUDIO CONTROL STATION
            </button>
          </div>
        </div>
      </main>

      {/* Footer - stacks vertically on mobile */}
      <footer className="px-4 sm:px-8 py-2 sm:py-4 border-t border-border flex flex-col sm:flex-row items-center sm:justify-between gap-1 sm:gap-0">
        <span className="font-caption text-muted-foreground text-[10px] sm:text-sm text-center sm:text-left">
          Control de audio profesional | desarrollado por{" "}
          <a 
            href="https://keish.studio" 
            target="_blank" 
            rel="noopener noreferrer"
            className="hover:text-foreground transition-colors"
          >
            Delgado Records
          </a>
          {" "}⋆˚꩜｡
        </span>
        {currentTrack && (
          <span className="font-caption text-muted-foreground text-[10px] sm:text-sm">
            Reproduciendo: {currentTrack.genre}
          </span>
        )}
      </footer>
    </div>
  );
};

export default Landing;
