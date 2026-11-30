import { motion, AnimatePresence } from "framer-motion";
import { Pause, Play, SkipForward } from "lucide-react";
import AlbumArtImage from "./AlbumArtImage";

interface NowPlayingProps {
  title: string;
  artist: string;
  album?: string;
  thumbnailUrl?: string;
  progress: number;
  isPlaying: boolean;
  onPlayPause: () => void;
  onSkip: () => void;
}

const NowPlaying = ({
  title,
  artist,
  album,
  thumbnailUrl,
  progress,
  isPlaying,
  onPlayPause,
  onSkip,
}: NowPlayingProps) => {
  return (
    <motion.div
      className="text-center space-y-4"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
    >
      {/* Thumbnail with smooth loading */}
      <div className="w-24 h-24 mx-auto rounded-xl overflow-hidden shadow-2xl">
        <AlbumArtImage
          src={thumbnailUrl}
          alt={title}
          artist={artist}
          title={title}
          size="lg"
          className="w-full h-full rounded-xl"
        />
      </div>

      {/* Track info */}
      <div className="space-y-1">
        <h2 className="font-serif text-2xl md:text-3xl text-cream tracking-tight">
          {title}
        </h2>
        <p className="text-muted-foreground text-lg">
          {artist}
        </p>
        {album && (
          <p className="text-muted-foreground/60 text-sm italic">
            {album}
          </p>
        )}
      </div>

      {/* Progress bar */}
      <div className="w-full max-w-xs mx-auto h-0.5 bg-muted rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-gradient-to-r from-primary/60 to-primary"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.5, ease: "linear" }}
        />
      </div>

      {/* Controls - subtle and secondary */}
      <div className="flex items-center justify-center gap-6 pt-2">
        <motion.button
          onClick={onPlayPause}
          className="p-3 rounded-full glass-warm border-glow text-cream/80 hover:text-cream transition-colors"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          {isPlaying ? (
            <Pause className="w-5 h-5" />
          ) : (
            <Play className="w-5 h-5 ml-0.5" />
          )}
        </motion.button>
        <motion.button
          onClick={onSkip}
          className="p-3 rounded-full glass-warm border-glow text-cream/60 hover:text-cream/80 transition-colors"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <SkipForward className="w-5 h-5" />
        </motion.button>
      </div>
    </motion.div>
  );
};

export default NowPlaying;
