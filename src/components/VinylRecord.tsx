import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';

interface VinylRecordProps {
  isPlaying?: boolean;
  size?: "sm" | "md" | "lg" | "xl" | "hero" | "player";
  albumArt?: string;
  showReflection?: boolean;
  artist?: string;
  album?: string;
  title?: string;
}

const sizeConfig = {
  sm: { container: "w-28 h-28" },
  md: { container: "w-44 h-44" },
  lg: { container: "w-72 h-72" },
  xl: { container: "w-80 h-80 md:w-[22rem] md:h-[22rem] lg:w-[26rem] lg:h-[26rem]" },
  hero: { container: "w-64 h-64 md:w-80 md:h-80 lg:w-96 lg:h-96" },\n  player: { container: "w-56 h-56 md:w-64 md:h-64" },
};

// Cache for album artwork to avoid repeated API calls
const artworkCache = new Map<string, string>();

const VinylRecord = ({ 
  isPlaying = false, 
  size = "lg", 
  albumArt, 
  showReflection = false,
  artist,
  album,
  title,
}: VinylRecordProps) => {
  const config = sizeConfig[size];
  const [imageUrl, setImageUrl] = useState<string | undefined>(albumArt);
  const [hasImageError, setHasImageError] = useState(false);
  const [isFetchingFallback, setIsFetchingFallback] = useState(false);
  const [isImageLoading, setIsImageLoading] = useState(!!albumArt);

  // Generate a warm fallback color based on artist
  const fallbackColor = (() => {
    const str = artist || title || 'default';
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const hueBase = Math.abs(hash % 100);
    const hue = hueBase < 70 ? (hueBase * 0.85) : (330 + (hueBase - 70) * 1);
    const saturation = 25 + (Math.abs(hash >> 8) % 20);
    const lightness = 18 + (Math.abs(hash >> 16) % 12);
    return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
  })();

  const cacheKey = artist ? `${artist}-${album || title}` : '';

  // Check if URL is a YouTube thumbnail (not proper album art)
  const isYouTubeThumbnail = (url?: string) => {
    if (!url) return false;
    return url.includes('ytimg.com') || url.includes('youtube.com');
  };

  // Fetch album art from iTunes API as fallback
  const fetchAlbumArt = useCallback(async () => {
    if (!artist || isFetchingFallback) return;

    // Check cache first
    if (cacheKey && artworkCache.has(cacheKey)) {
      const cachedUrl = artworkCache.get(cacheKey);
      if (cachedUrl) {
        setImageUrl(cachedUrl);
      }
      return;
    }

    setIsFetchingFallback(true);

    try {
      const { data, error } = await supabase.functions.invoke('fetch-album-art', {
        body: { artist, album, title },
      });

      if (!error && data?.success && data?.artworkUrl) {
        artworkCache.set(cacheKey, data.artworkUrl);
        setImageUrl(data.artworkUrl);
      } else {
        // Cache failure too to avoid repeated requests
        artworkCache.set(cacheKey, albumArt || '');
      }
    } catch (err) {
      console.error('Failed to fetch album art:', err);
    } finally {
      setIsFetchingFallback(false);
    }
  }, [artist, album, title, cacheKey, isFetchingFallback, albumArt]);

  // Reset state and proactively fetch better art when albumArt changes
  useEffect(() => {
    // Check cache first
    if (cacheKey && artworkCache.has(cacheKey)) {
      const cachedUrl = artworkCache.get(cacheKey);
      if (cachedUrl) {
        setImageUrl(cachedUrl);
        return;
      }
    }

    setImageUrl(albumArt);
    setHasImageError(false);
    setIsImageLoading(!!albumArt);

    // Proactively fetch album art if:
    // 1. No image provided, OR
    // 2. Image is a YouTube thumbnail (not proper album art)
    if (artist && (!albumArt || isYouTubeThumbnail(albumArt))) {
      fetchAlbumArt();
    }
  }, [albumArt, artist, cacheKey, fetchAlbumArt]);

  // Handle image load success
  const handleImageLoad = useCallback(() => {
    setIsImageLoading(false);
  }, []);

  // Handle image load error - trigger fallback fetch
  const handleImageError = useCallback(() => {
    if (!hasImageError) {
      setHasImageError(true);
      setImageUrl(undefined);
      fetchAlbumArt();
    }
  }, [hasImageError, fetchAlbumArt]);

  return (
    <div className={`relative ${config.container}`}>
      {/* Subtle glow when playing */}
      {isPlaying && (
        <div 
          className="absolute inset-0 rounded-full opacity-30 blur-xl"
          style={{
            background: 'radial-gradient(circle, hsl(var(--brass) / 0.4) 0%, transparent 70%)',
          }}
        />
      )}
      
      {/* Vinyl body */}
      <div 
        className={`relative w-full h-full rounded-full ${isPlaying ? 'animate-vinyl-slow' : ''}`}
        style={{
          background: `
            radial-gradient(circle at 30% 30%, hsl(0 0% 15%) 0%, hsl(0 0% 8%) 50%, hsl(0 0% 5%) 100%)
          `,
          boxShadow: `
            inset 0 2px 4px rgba(255,255,255,0.1),
            inset 0 -2px 4px rgba(0,0,0,0.3),
            0 8px 32px rgba(0,0,0,0.5),
            0 2px 8px rgba(0,0,0,0.3)
          `,
        }}
      >
        {/* Outer edge highlight */}
        <div 
          className="absolute inset-0 rounded-full"
          style={{
            background: 'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, transparent 50%, rgba(0,0,0,0.2) 100%)',
          }}
        />
        
        {/* Grooves - realistic concentric rings */}
        {[...Array(12)].map((_, i) => {
          const inset = 8 + i * 5.5;
          const opacity = 0.03 + (i % 3) * 0.02;
          return (
            <div
              key={i}
              className="absolute rounded-full"
              style={{ 
                inset: `${inset}%`,
                background: `linear-gradient(135deg, 
                  rgba(255,255,255,${opacity}) 0%, 
                  transparent 25%, 
                  transparent 75%, 
                  rgba(0,0,0,${opacity * 2}) 100%
                )`,
                border: `0.5px solid rgba(255,255,255,${opacity * 0.5})`,
              }}
            />
          );
        })}

        {/* Light reflection streak */}
        <div 
          className="absolute rounded-full pointer-events-none"
          style={{
            inset: '10%',
            background: 'linear-gradient(120deg, transparent 40%, rgba(255,255,255,0.03) 50%, transparent 60%)',
          }}
        />

        {/* Center label area */}
        <div 
          className="absolute rounded-full overflow-hidden"
          style={{ 
            inset: '32%',
            background: 'linear-gradient(145deg, hsl(var(--brass) / 0.3) 0%, hsl(var(--brass) / 0.15) 100%)',
            boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.3), 0 1px 2px rgba(255,255,255,0.1)',
          }}
        >
          <AnimatePresence mode="wait">
            {/* Loading state with warm solid color */}
            {isImageLoading && imageUrl && (
              <motion.div
                key="loading"
                className="absolute inset-0 rounded-full"
                style={{ backgroundColor: fallbackColor }}
                initial={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4 }}
              />
            )}
          </AnimatePresence>

          {/* Album art image */}
          {imageUrl ? (
            <motion.img 
              src={imageUrl} 
              alt="Album art" 
              className="absolute inset-0 w-full h-full object-cover rounded-full"
              onLoad={handleImageLoad}
              onError={handleImageError}
              initial={{ opacity: 0 }}
              animate={{ opacity: isImageLoading ? 0 : 1 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            />
          ) : (
            /* Solid color fallback when no art available */
            <div 
              className="absolute inset-0 rounded-full"
              style={{ backgroundColor: fallbackColor }}
            />
          )}
        </div>

        {/* Center spindle hole */}
        <div 
          className="absolute rounded-full"
          style={{ 
            inset: '47%',
            background: 'linear-gradient(145deg, hsl(0 0% 3%) 0%, hsl(0 0% 8%) 100%)',
            boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.8), 0 1px 1px rgba(255,255,255,0.1)',
          }}
        />
      </div>

      {/* Reflection on surface (optional) */}
      {showReflection && (
        <div 
          className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-3/4 h-8 rounded-full blur-md opacity-20"
          style={{
            background: 'linear-gradient(to bottom, hsl(var(--brass) / 0.3), transparent)',
          }}
        />
      )}
    </div>
  );
};

export default VinylRecord;
