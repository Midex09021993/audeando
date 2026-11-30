// Edge function for fetching high-quality artist images via MusicBrainz + Cover Art Archive
// MusicBrainz is a free open music database, Cover Art Archive provides album artwork

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// MusicBrainz requires a User-Agent with contact info
const MB_USER_AGENT = 'SoundIndex/1.0 (https://soundindex.lovable.app)';
const MB_API_BASE = 'https://musicbrainz.org/ws/2';
const CAA_API_BASE = 'https://coverartarchive.org';

interface ArtistSearchResult {
  artists?: Array<{
    id: string;
    name: string;
    score: number;
    'life-span'?: { begin?: string; end?: string };
  }>;
}

interface ReleaseSearchResult {
  releases?: Array<{
    id: string;
    title: string;
    score: number;
    'artist-credit'?: Array<{ name: string }>;
  }>;
}

interface CoverArtResult {
  images?: Array<{
    image: string;
    thumbnails?: {
      small?: string;
      large?: string;
      '250'?: string;
      '500'?: string;
      '1200'?: string;
    };
    front?: boolean;
    approved?: boolean;
  }>;
}

// Rate limiting - MusicBrainz allows 1 request/second
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function searchMusicBrainzArtist(artist: string): Promise<string | null> {
  try {
    const encodedArtist = encodeURIComponent(artist);
    const response = await fetch(
      `${MB_API_BASE}/artist?query=artist:${encodedArtist}&limit=1&fmt=json`,
      {
        headers: { 'User-Agent': MB_USER_AGENT },
      }
    );

    if (!response.ok) {
      console.error('MusicBrainz artist search failed:', response.status);
      return null;
    }

    const data: ArtistSearchResult = await response.json();
    
    if (data.artists && data.artists.length > 0 && data.artists[0].score > 80) {
      return data.artists[0].id;
    }
    
    return null;
  } catch (error) {
    console.error('MusicBrainz artist search error:', error);
    return null;
  }
}

async function searchMusicBrainzRelease(artist: string, album?: string, title?: string): Promise<string | null> {
  try {
    // Build query - prioritize album, fallback to title (single)
    let query = `artist:${artist}`;
    if (album) {
      query += ` AND release:${album}`;
    } else if (title) {
      query += ` AND release:${title}`;
    }

    const encodedQuery = encodeURIComponent(query);
    const response = await fetch(
      `${MB_API_BASE}/release?query=${encodedQuery}&limit=5&fmt=json`,
      {
        headers: { 'User-Agent': MB_USER_AGENT },
      }
    );

    if (!response.ok) {
      console.error('MusicBrainz release search failed:', response.status);
      return null;
    }

    const data: ReleaseSearchResult = await response.json();
    
    if (data.releases && data.releases.length > 0) {
      // Return first release with decent score
      const bestRelease = data.releases.find(r => r.score > 70);
      return bestRelease?.id || data.releases[0].id;
    }
    
    return null;
  } catch (error) {
    console.error('MusicBrainz release search error:', error);
    return null;
  }
}

async function getCoverArt(releaseId: string): Promise<string | null> {
  try {
    const response = await fetch(`${CAA_API_BASE}/release/${releaseId}`, {
      headers: { 'User-Agent': MB_USER_AGENT },
    });

    if (!response.ok) {
      // 404 means no cover art available
      if (response.status !== 404) {
        console.error('Cover Art Archive failed:', response.status);
      }
      return null;
    }

    const data: CoverArtResult = await response.json();
    
    if (data.images && data.images.length > 0) {
      // Prefer front cover, approved images
      const frontCover = data.images.find(img => img.front && img.approved);
      const cover = frontCover || data.images[0];
      
      // Return highest quality thumbnail available
      if (cover.thumbnails) {
        return cover.thumbnails['1200'] || 
               cover.thumbnails['500'] || 
               cover.thumbnails.large || 
               cover.image;
      }
      
      return cover.image;
    }
    
    return null;
  } catch (error) {
    console.error('Cover Art Archive error:', error);
    return null;
  }
}

async function getArtistReleases(artistId: string): Promise<string[]> {
  try {
    const response = await fetch(
      `${MB_API_BASE}/release?artist=${artistId}&limit=10&fmt=json`,
      {
        headers: { 'User-Agent': MB_USER_AGENT },
      }
    );

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    return data.releases?.map((r: { id: string }) => r.id) || [];
  } catch {
    return [];
  }
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { artist, album, title } = await req.json();

    if (!artist) {
      return new Response(
        JSON.stringify({ error: 'Artist is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Fetching image for: ${artist} - ${album || title || 'unknown'}`);

    let imageUrl: string | null = null;

    // Strategy 1: Search for specific release (album or single)
    const releaseId = await searchMusicBrainzRelease(artist, album, title);
    
    if (releaseId) {
      await delay(1100); // Rate limit compliance
      imageUrl = await getCoverArt(releaseId);
      
      if (imageUrl) {
        console.log('Found cover art for release:', releaseId);
        return new Response(
          JSON.stringify({ 
            success: true, 
            imageUrl,
            source: 'cover-art-archive',
            releaseId,
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Strategy 2: Get artist's releases and find any with cover art
    await delay(1100);
    const artistId = await searchMusicBrainzArtist(artist);
    
    if (artistId) {
      await delay(1100);
      const releases = await getArtistReleases(artistId);
      
      // Try up to 3 releases to find cover art
      for (let i = 0; i < Math.min(releases.length, 3); i++) {
        await delay(1100);
        imageUrl = await getCoverArt(releases[i]);
        
        if (imageUrl) {
          console.log('Found cover art from artist catalog:', releases[i]);
          return new Response(
            JSON.stringify({ 
              success: true, 
              imageUrl,
              source: 'cover-art-archive',
              artistId,
              releaseId: releases[i],
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }
    }

    // No image found
    console.log('No cover art found for:', artist);
    return new Response(
      JSON.stringify({ success: false, error: 'No image found' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Error fetching artist image:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
