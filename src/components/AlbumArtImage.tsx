import { useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

interface AlbumArtImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  artist?: string;
  title?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

// Generate a consistent warm color based on artist/title string
const generateColorFromString = (str: string): string => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  // Generate warm hues (reds, oranges, browns, golds) - range 0-60 and 330-360
  const hueBase = Math.abs(hash % 100);
  const hue = hueBase < 70 ? (hueBase * 0.85) : (330 + (hueBase - 70) * 1); // 0-60 or 330-360
  const saturation = 25 + (Math.abs(hash >> 8) % 20); // 25-45%
  const lightness = 18 + (Math.abs(hash >> 16) % 12); // 18-30%
  
  return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
};

const sizeConfig = {
  xs: 'w-8 h-8',
  sm: 'w-10 h-10',
  md: 'w-12 h-12',
  lg: 'w-24 h-24',
};

const AlbumArtImage = ({
  src,
  alt,
  className,
  artist,
  title,
  size = 'md',
}: AlbumArtImageProps) => {
  const [isLoading, setIsLoading] = useState(!!src);
  const [hasError, setHasError] = useState(false);

  // Generate fallback color based on artist/title
  const fallbackColor = useMemo(() => {
    const seed = artist || title || alt || 'default';
    return generateColorFromString(seed);
  }, [artist, title, alt]);

  const handleLoad = useCallback(() => {
    setIsLoading(false);
  }, []);

  const handleError = useCallback(() => {
    setIsLoading(false);
    setHasError(true);
  }, []);

  const showImage = src && !hasError;
  const sizeClass = sizeConfig[size];

  return (
    <div 
      className={cn(
        'relative overflow-hidden',
        sizeClass,
        className
      )}
      style={{ backgroundColor: fallbackColor }}
    >
      <AnimatePresence mode="wait">
        {/* Loading shimmer overlay */}
        {isLoading && showImage && (
          <motion.div
            key="loading"
            className="absolute inset-0 z-10"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div 
              className="absolute inset-0 animate-pulse"
              style={{ 
                background: `linear-gradient(135deg, ${fallbackColor} 0%, hsl(var(--muted) / 0.3) 50%, ${fallbackColor} 100%)`,
              }}
            />
          </motion.div>
        )}

        {/* Image */}
        {showImage && (
          <motion.img
            key={src}
            src={src}
            alt={alt}
            className="absolute inset-0 w-full h-full object-cover"
            onLoad={handleLoad}
            onError={handleError}
            initial={{ opacity: 0 }}
            animate={{ opacity: isLoading ? 0 : 1 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          />
        )}

        {/* Solid color fallback for no image or error */}
        {(!src || hasError) && (
          <motion.div
            key="fallback"
            className="absolute inset-0"
            style={{ backgroundColor: fallbackColor }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default AlbumArtImage;
