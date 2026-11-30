import { motion } from "framer-motion";
import { Pause, Play, SkipForward, Sparkles, AlertCircle, RotateCcw } from "lucide-react";
import { Track } from "@/types/room";

interface LinerNotesProps {
  track: Track;
  progress: number;
  isPlaying: boolean;
  isEnriching?: boolean;
  enrichmentError?: string | null;
  onRetryEnrichment?: () => void;
  onPlayPause: () => void;
  onSkip: () => void;
}

const SkeletonLine = ({ width = "w-20", delay = 0 }: { width?: string; delay?: number }) => (
  <motion.div
    className={`h-4 ${width} rounded bg-muted/30`}
    initial={{ opacity: 0.3 }}
    animate={{ opacity: [0.3, 0.6, 0.3] }}
    transition={{ duration: 1.5, repeat: Infinity, delay }}
  />
);

const LinerNotes = ({
  track,
  progress,
  isPlaying,
  isEnriching = false,
  enrichmentError = null,
  onRetryEnrichment,
  onPlayPause,
  onSkip,
}: LinerNotesProps) => {
  // Check if we have enriched data
  const hasEnrichedData = track.year || track.genre || track.mood || track.linerNotes;
  const showLoadingState = isEnriching && !enrichmentError;
  const showErrorState = !!enrichmentError;

  // Use enriched track info from AI, with fallbacks
  const trackMeta = {
    year: track.year?.toString() || "—",
    genre: track.genre || "Unknown",
    duration: `${Math.floor(track.duration / 60)}:${String(track.duration % 60).padStart(2, "0")}`,
    description: track.linerNotes || "A timeless piece that speaks to the soul, drifting through moments of quiet contemplation.",
    mood: track.mood || undefined,
  };

  return (
    <motion.aside
      className="fixed right-0 top-0 bottom-0 w-80 lg:w-96 z-20 pointer-events-none"
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
    >
      {/* Glass panel with fade gradient */}
      <div className="absolute inset-0 glass-frosted pointer-events-auto">
        {/* Fade gradient into room */}
        <div 
          className="absolute inset-0"
          style={{
            background: `
              linear-gradient(to right, 
                transparent 0%, 
                hsl(20 12% 8% / 0.4) 20%,
                hsl(20 12% 8% / 0.85) 100%
              )
            `,
          }}
        />
      </div>

      {/* Content */}
      <div className="relative h-full flex flex-col justify-center px-8 lg:px-10 py-12 pointer-events-auto">
        {/* Now playing indicator */}
        <motion.div 
          className="flex items-center gap-2 mb-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5, duration: 0.6 }}
        >
          <motion.div 
            className="w-2 h-2 rounded-full bg-primary"
            animate={{ 
              opacity: isPlaying ? [0.4, 1, 0.4] : 0.4,
              scale: isPlaying ? [1, 1.2, 1] : 1,
            }}
            transition={{ 
              duration: 2, 
              repeat: Infinity, 
              ease: "easeInOut" 
            }}
          />
          <span className="font-label text-muted-foreground">
            Now playing
          </span>
          
          {/* Enriching indicator or error state */}
          {showLoadingState && (
            <motion.div
              className="flex items-center gap-1.5 ml-2"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
            >
              <Sparkles className="w-3 h-3 text-primary animate-pulse" />
              <span className="text-xs text-primary/70">enriching...</span>
            </motion.div>
          )}
          
          {showErrorState && (
            <motion.div
              className="flex items-center gap-1.5 ml-2"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
            >
              <AlertCircle className="w-3 h-3 text-destructive/70" />
              <span className="text-xs text-destructive/70">enrichment failed</span>
            </motion.div>
          )}
        </motion.div>

        {/* Thumbnail */}
        {track.thumbnailUrl && (
          <motion.div 
            className="w-20 h-20 rounded-xl overflow-hidden bg-muted/20 mb-6 shadow-lg"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.55, duration: 0.5 }}
          >
            <img
              src={track.thumbnailUrl}
              alt={track.title}
              className="w-full h-full object-cover"
            />
          </motion.div>
        )}

        {/* Track title - editorial typography */}
        <motion.h2 
          className="font-serif text-3xl lg:text-4xl text-cream leading-tight mb-3"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          {track.title}
        </motion.h2>

        {/* Artist */}
        <motion.p 
          className="text-lg text-cream/70 mb-1"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          {track.artist}
        </motion.p>

        {/* Album */}
        {track.album && (
          <motion.p 
            className="text-sm text-muted-foreground italic mb-6"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.75, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            {track.album}
          </motion.p>
        )}

        {/* Divider */}
        <motion.div 
          className="w-12 h-px bg-cream/20 mb-6"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.8, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        />

        {/* Meta info */}
        <motion.div 
          className="space-y-2 mb-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9, duration: 0.6 }}
        >
          {/* Mood - with loading state */}
          <div className="flex items-center gap-4 text-sm">
            <span className="text-muted-foreground/60 w-16">Mood</span>
            {showLoadingState && !track.mood ? (
              <SkeletonLine width="w-16" delay={0} />
            ) : trackMeta.mood ? (
              <motion.span 
                className="text-primary/90 font-medium"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                {trackMeta.mood}
              </motion.span>
            ) : (
              <span className="text-cream/50">—</span>
            )}
          </div>
          
          {/* Year - with loading state */}
          <div className="flex items-center gap-4 text-sm">
            <span className="text-muted-foreground/60 w-16">Year</span>
            {showLoadingState && !track.year ? (
              <SkeletonLine width="w-12" delay={0.1} />
            ) : (
              <motion.span 
                className="text-cream/80"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                {trackMeta.year}
              </motion.span>
            )}
          </div>
          
          {/* Genre - with loading state */}
          <div className="flex items-center gap-4 text-sm">
            <span className="text-muted-foreground/60 w-16">Genre</span>
            {showLoadingState && !track.genre ? (
              <SkeletonLine width="w-20" delay={0.2} />
            ) : (
              <motion.span 
                className="text-cream/80"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                {trackMeta.genre}
              </motion.span>
            )}
          </div>
          
          {/* Duration - always available */}
          <div className="flex items-center gap-4 text-sm">
            <span className="text-muted-foreground/60 w-16">Length</span>
            <span className="text-cream/80">{trackMeta.duration}</span>
          </div>
        </motion.div>

        {/* Description - liner notes style or error state */}
        <motion.div 
          className="mb-10 max-w-[280px]"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          {showErrorState ? (
            <div className="space-y-3">
              <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                <AlertCircle className="w-4 h-4 text-destructive/70 flex-shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs text-destructive/80">
                    Couldn't enrich track metadata
                  </p>
                  <p className="text-[11px] text-muted-foreground/50">
                    {enrichmentError}
                  </p>
                </div>
              </div>
              {onRetryEnrichment && (
                <motion.button
                  onClick={onRetryEnrichment}
                  className="flex items-center gap-2 text-xs text-primary/70 hover:text-primary transition-colors"
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <RotateCcw className="w-3 h-3" />
                  Try again
                </motion.button>
              )}
            </div>
          ) : showLoadingState && !track.linerNotes ? (
            <div className="space-y-2">
              <SkeletonLine width="w-full" delay={0.3} />
              <SkeletonLine width="w-4/5" delay={0.4} />
            </div>
          ) : (
            <motion.p 
              className="text-sm text-muted-foreground/70 leading-relaxed"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              {trackMeta.description}
            </motion.p>
          )}
        </motion.div>

        {/* Progress indicator - minimal */}
        <motion.div 
          className="mb-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.1, duration: 0.5 }}
        >
          <div className="w-full h-[2px] bg-muted/30 rounded-full overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{
                background: "linear-gradient(90deg, hsl(38 75% 50% / 0.6), hsl(38 75% 50%))",
              }}
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.8, ease: "linear" }}
            />
          </div>
        </motion.div>

        {/* Controls - quiet and secondary */}
        <motion.div 
          className="flex items-center gap-4"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.2, duration: 0.5 }}
        >
          <motion.button
            onClick={onPlayPause}
            className="p-3 rounded-full glass-warm border border-cream/10 text-cream/60 hover:text-cream hover:border-cream/20 transition-all duration-300"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4 ml-0.5" />
            )}
          </motion.button>
          <motion.button
            onClick={onSkip}
            className="p-3 rounded-full glass-warm border border-cream/10 text-cream/40 hover:text-cream/70 hover:border-cream/15 transition-all duration-300"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <SkipForward className="w-4 h-4" />
          </motion.button>
        </motion.div>
      </div>
    </motion.aside>
  );
};

export default LinerNotes;
