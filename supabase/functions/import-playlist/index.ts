import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

async function verifyAuth(req: Request): Promise<{ userId: string } | null> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const token = authHeader.replace("Bearer ", "");
  const { data, error } = await supabase.auth.getClaims(token);
  
  if (error || !data?.claims?.sub) {
    return null;
  }

  return { userId: data.claims.sub as string };
}

// Extract playlist ID from YouTube playlist URLs
function extractPlaylistId(url: string): string | null {
  const patterns = [
    /[?&]list=([a-zA-Z0-9_-]+)/,
    /youtube\.com\/playlist\?list=([a-zA-Z0-9_-]+)/,
  ];
  
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

// Parse title to extract artist and song name
function parseTitle(title: string, channelName: string): { artist: string; title: string } {
  // Common format: "Artist - Song Title"
  const titleParts = title.split(" - ");
  let artist = channelName;
  let songTitle = title;
  
  if (titleParts.length >= 2) {
    artist = titleParts[0].trim();
    songTitle = titleParts.slice(1).join(" - ").trim();
  }
  
  // Remove common suffixes like (Official Video), [Official Audio], etc.
  songTitle = songTitle
    .replace(/\s*[(\[]\s*(official\s*)?(music\s*)?(video|audio|lyrics?|mv|hd|4k|visualizer|remaster(ed)?)\s*[)\]]/gi, "")
    .replace(/\s*[(\[]?feat\.?\s*[^)\]]+[)\]]/gi, "")
    .trim();
  
  return { artist, title: songTitle };
}

// Fetch playlist videos using YouTube's internal API (no API key required)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchPlaylistVideos(playlistId: string): Promise<{ videos: any[]; title: string }> {
  // Try fetching the playlist page to scrape video info
  const playlistUrl = `https://www.youtube.com/playlist?list=${playlistId}`;
  
  const response = await fetch(playlistUrl, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });
  
  if (!response.ok) {
    throw new Error("Failed to fetch playlist");
  }
  
  const html = await response.text();
  
  // Extract initial data JSON from the page
  const ytInitialDataMatch = html.match(/var ytInitialData = ({.+?});<\/script>/);
  if (!ytInitialDataMatch) {
    throw new Error("Could not parse playlist data");
  }
  
  const ytData = JSON.parse(ytInitialDataMatch[1]);
  
  // Navigate to playlist contents
  const playlistContents = ytData?.contents?.twoColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer?.contents?.[0]?.playlistVideoListRenderer?.contents;
  
  if (!playlistContents || !Array.isArray(playlistContents)) {
    throw new Error("Could not find playlist videos");
  }
  
  // Get playlist title
  const playlistTitle = ytData?.metadata?.playlistMetadataRenderer?.title || "Unknown Playlist";
  
  const videos = playlistContents
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .filter((item: any) => item.playlistVideoRenderer)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((item: any) => {
      const video = item.playlistVideoRenderer;
      const videoId = video.videoId;
      const fullTitle = video.title?.runs?.[0]?.text || "Unknown Title";
      const channelName = video.shortBylineText?.runs?.[0]?.text || "Unknown Artist";
      const durationText = video.lengthText?.simpleText || "0:00";
      const thumbnail = video.thumbnail?.thumbnails?.[video.thumbnail?.thumbnails?.length - 1]?.url;
      
      // Parse duration (format: "3:45" or "1:23:45")
      const durationParts = durationText.split(":").map(Number);
      let duration = 0;
      if (durationParts.length === 2) {
        duration = durationParts[0] * 60 + durationParts[1];
      } else if (durationParts.length === 3) {
        duration = durationParts[0] * 3600 + durationParts[1] * 60 + durationParts[2];
      }
      
      const { artist, title } = parseTitle(fullTitle, channelName);
      
      return {
        youtubeId: videoId,
        title,
        artist,
        duration,
        thumbnailUrl: thumbnail,
        channelTitle: channelName,
      };
    })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .filter((video: any) => video.youtubeId); // Filter out any failed parses
  
  return { videos, title: playlistTitle };
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify authentication
    const auth = await verifyAuth(req);
    if (!auth) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { url } = await req.json();
    
    if (!url || typeof url !== "string") {
      return new Response(
        JSON.stringify({ error: "URL is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const playlistId = extractPlaylistId(url);
    
    if (!playlistId) {
      return new Response(
        JSON.stringify({ error: "Invalid YouTube playlist URL" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    const { videos, title } = await fetchPlaylistVideos(playlistId);
    
    return new Response(
      JSON.stringify({ 
        playlistId, 
        title,
        videoCount: videos.length,
        videos 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
    
  } catch (error) {
    console.error("Error importing playlist:", error);
    const errorMessage = error instanceof Error ? error.message : "Failed to import playlist";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
