import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

// Cache to avoid repeated API calls (MusicBrainz has rate limits)
const artistImageCache = new Map<string, string | null>();

export const useArtistImage = (
  artist: string | undefined,
  album: string | undefined,
  title: string | undefined,
  fallbackUrl: string | undefined
) => {
  const [imageUrl, setImageUrl] = useState<string | undefined>(fallbackUrl);
  const [isLoading, setIsLoading] = useState(false);
  const [source, setSource] = useState<string | null>(null);

  const cacheKey = `${artist}-${album || title}`;

  const fetchArtistImage = useCallback(async () => {
    if (!artist) return;

    // Check cache first
    if (artistImageCache.has(cacheKey)) {
      const cached = artistImageCache.get(cacheKey);
      if (cached) {
        setImageUrl(cached);
        setSource('cache');
      }
      return;
    }

    setIsLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('fetch-artist-image', {
        body: { artist, album, title },
      });

      if (error) {
        console.error('Error fetching artist image:', error);
        artistImageCache.set(cacheKey, null);
        return;
      }

      if (data?.success && data?.imageUrl) {
        artistImageCache.set(cacheKey, data.imageUrl);
        setImageUrl(data.imageUrl);
        setSource(data.source || 'musicbrainz');
      } else {
        artistImageCache.set(cacheKey, null);
      }
    } catch (err) {
      console.error('Failed to fetch artist image:', err);
      artistImageCache.set(cacheKey, null);
    } finally {
      setIsLoading(false);
    }
  }, [artist, album, title, cacheKey]);

  // Handle image load error - trigger fallback fetch
  const handleImageError = useCallback(() => {
    if (!isLoading && !artistImageCache.has(cacheKey)) {
      fetchArtistImage();
    }
  }, [isLoading, cacheKey, fetchArtistImage]);

  // Pre-fetch artist image if fallback is a YouTube thumbnail
  useEffect(() => {
    const isYouTubeThumbnail = fallbackUrl?.includes('ytimg.com') || 
                               fallbackUrl?.includes('youtube.com');
    
    if (isYouTubeThumbnail && !artistImageCache.has(cacheKey) && !isLoading) {
      fetchArtistImage();
    }
  }, [fallbackUrl, cacheKey, isLoading, fetchArtistImage]);

  return {
    imageUrl: imageUrl || fallbackUrl,
    isLoading,
    source,
    handleImageError,
    fetchArtistImage,
  };
};

// Standalone function to fetch artist image (for use outside of hooks)
export const fetchArtistImageUrl = async (
  artist: string,
  album?: string,
  title?: string
): Promise<string | null> => {
  const cacheKey = `${artist}-${album || title}`;

  // Check cache first
  if (artistImageCache.has(cacheKey)) {
    return artistImageCache.get(cacheKey) || null;
  }

  try {
    const { data, error } = await supabase.functions.invoke('fetch-artist-image', {
      body: { artist, album, title },
    });

    if (error || !data?.success) {
      artistImageCache.set(cacheKey, null);
      return null;
    }

    if (data.imageUrl) {
      artistImageCache.set(cacheKey, data.imageUrl);
      return data.imageUrl;
    }

    artistImageCache.set(cacheKey, null);
    return null;
  } catch {
    artistImageCache.set(cacheKey, null);
    return null;
  }
};

// Clear cache for a specific artist (useful after refresh)
export const clearArtistImageCache = (artist?: string) => {
  if (artist) {
    // Clear entries containing this artist
    for (const key of artistImageCache.keys()) {
      if (key.startsWith(artist)) {
        artistImageCache.delete(key);
      }
    }
  } else {
    artistImageCache.clear();
  }
};
