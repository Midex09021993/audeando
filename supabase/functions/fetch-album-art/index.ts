// Deno edge function for fetching album artwork from iTunes API
// with MusicBrainz + Cover Art Archive fallback

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// MusicBrainz requires a User-Agent with contact info
const MB_USER_AGENT = 'SoundIndex/1.0 (https://soundindex.lovable.app)';
const MB_API_BASE = 'https://musicbrainz.org/ws/2';
const CAA_API_BASE = 'https://coverartarchive.org';

interface MBReleaseResult {
  releases?: Array<{
    id: string;
    title: string;
    score: number;
  }>;
}

interface CAAResult {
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

// Search MusicBrainz for a release
async function searchMusicBrainzRelease(artist: string, album?: string, title?: string): Promise<string | null> {
  try {
    let query = `artist:${artist}`;
    if (album) {
      query += ` AND release:${album}`;
    } else if (title) {
      query += ` AND release:${title}`;
    }

    const encodedQuery = encodeURIComponent(query);
    const response = await fetch(
      `${MB_API_BASE}/release?query=${encodedQuery}&limit=3&fmt=json`,
      { headers: { 'User-Agent': MB_USER_AGENT } }
    );

    if (!response.ok) {
      console.log('MusicBrainz search failed:', response.status);
      return null;
    }

    const data: MBReleaseResult = await response.json();
    if (data.releases && data.releases.length > 0) {
      const bestRelease = data.releases.find(r => r.score > 70);
      return bestRelease?.id || data.releases[0].id;
    }
    return null;
  } catch (error) {
    console.error('MusicBrainz search error:', error);
    return null;
  }
}

// Get cover art from Cover Art Archive
async function getCoverArt(releaseId: string): Promise<string | null> {
  try {
    const response = await fetch(`${CAA_API_BASE}/release/${releaseId}`, {
      headers: { 'User-Agent': MB_USER_AGENT },
    });

    if (!response.ok) {
      if (response.status !== 404) {
        console.log('Cover Art Archive failed:', response.status);
      }
      return null;
    }

    const data: CAAResult = await response.json();
    if (data.images && data.images.length > 0) {
      const frontCover = data.images.find(img => img.front && img.approved);
      const cover = frontCover || data.images[0];
      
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

    // Build search query - prioritize album if available, otherwise use title
    const searchTerm = album 
      ? `${artist} ${album}`
      : `${artist} ${title || ''}`;

    console.log('Searching for album art:', searchTerm);

    // ===== Strategy 1: iTunes Search API =====
    const encodedSearch = encodeURIComponent(searchTerm.trim());
    const itunesResponse = await fetch(
      `https://itunes.apple.com/search?term=${encodedSearch}&media=music&entity=album&limit=5`
    );

    if (itunesResponse.ok) {
      const data = await itunesResponse.json();
      if (data.results && data.results.length > 0) {
        const artworkUrl = data.results[0].artworkUrl100?.replace('100x100bb', '600x600bb');
        if (artworkUrl) {
          console.log('Found iTunes artwork:', artworkUrl);
          return new Response(
            JSON.stringify({ 
              success: true, 
              artworkUrl,
              source: 'itunes',
              artistName: data.results[0].artistName,
              collectionName: data.results[0].collectionName,
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }

      // Try song search on iTunes
      const songResponse = await fetch(
        `https://itunes.apple.com/search?term=${encodedSearch}&media=music&entity=song&limit=5`
      );
      if (songResponse.ok) {
        const songData = await songResponse.json();
        if (songData.results && songData.results.length > 0) {
          const artworkUrl = songData.results[0].artworkUrl100?.replace('100x100bb', '600x600bb');
          if (artworkUrl) {
            console.log('Found iTunes song artwork:', artworkUrl);
            return new Response(
              JSON.stringify({ 
                success: true, 
                artworkUrl,
                source: 'itunes',
                artistName: songData.results[0].artistName,
                collectionName: songData.results[0].collectionName,
              }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
        }
      }
    }

    // ===== Strategy 2: MusicBrainz + Cover Art Archive =====
    console.log('iTunes failed, trying MusicBrainz...');
    
    const releaseId = await searchMusicBrainzRelease(artist, album, title);
    if (releaseId) {
      const artworkUrl = await getCoverArt(releaseId);
      if (artworkUrl) {
        console.log('Found MusicBrainz/CAA artwork:', artworkUrl);
        return new Response(
          JSON.stringify({ 
            success: true, 
            artworkUrl,
            source: 'musicbrainz',
            releaseId,
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    console.log('No artwork found for:', searchTerm);
    return new Response(
      JSON.stringify({ success: false, error: 'No artwork found' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Error fetching album art:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
