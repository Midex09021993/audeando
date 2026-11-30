import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

// Cache to avoid repeated API calls
const artworkCache = new Map<string, string>();

export const useAlbumArt = (
  artist: string | undefined,
  album: string | undefined,
  title: string | undefined,
  fallbackUrl: string | undefined
) => {
  const [imageUrl, setImageUrl] = useState<string | undefined>(fallbackUrl);
  const [isLoading, setIsLoading] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  const cacheKey = `${artist}-${album || title}`;

  const fetchAlbumArt = useCallback(async () => {
    if (!artist) return;

    // Check cache first
    if (artworkCache.has(cacheKey)) {
      setImageUrl(artworkCache.get(cacheKey));
      return;
    }

    setIsLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('fetch-album-art', {
        body: { artist, album, title },
      });

      if (error) {
        console.error('Error fetching album art:', error);
        setHasFailed(true);
        return;
      }

      if (data?.success && data?.artworkUrl) {
        artworkCache.set(cacheKey, data.artworkUrl);
        setImageUrl(data.artworkUrl);
      } else {
        setHasFailed(true);
      }
    } catch (err) {
      console.error('Failed to fetch album art:', err);
      setHasFailed(true);
    } finally {
      setIsLoading(false);
    }
  }, [artist, album, title, cacheKey]);

  // Handle image load error - trigger fallback fetch
  const handleImageError = useCallback(() => {
    if (!hasFailed && !isLoading) {
      fetchAlbumArt();
    }
  }, [hasFailed, isLoading, fetchAlbumArt]);

  // Pre-fetch album art if no fallback provided
  useEffect(() => {
    if (!fallbackUrl && !hasFailed && !isLoading) {
      fetchAlbumArt();
    }
  }, [fallbackUrl, hasFailed, isLoading, fetchAlbumArt]);

  return {
    imageUrl: imageUrl || fallbackUrl,
    isLoading,
    handleImageError,
    fetchAlbumArt,
  };
};

// Standalone function to fetch album art (for use outside of hooks)
export const fetchAlbumArtwork = async (
  artist: string,
  album?: string,
  title?: string
): Promise<string | null> => {
  const cacheKey = `${artist}-${album || title}`;

  // Check cache first
  if (artworkCache.has(cacheKey)) {
    return artworkCache.get(cacheKey) || null;
  }

  try {
    const { data, error } = await supabase.functions.invoke('fetch-album-art', {
      body: { artist, album, title },
    });

    if (error || !data?.success) {
      return null;
    }

    if (data.artworkUrl) {
      artworkCache.set(cacheKey, data.artworkUrl);
      return data.artworkUrl;
    }

    return null;
  } catch {
    return null;
  }
};
