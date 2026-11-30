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

// Extract video ID from various YouTube URL formats
function extractVideoId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/, // Just the video ID
  ];
  
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

// Extract playlist ID from YouTube playlist URLs
function extractPlaylistId(url: string): string | null {
  const match = url.match(/[?&]list=([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

// Fetch video info using YouTube's oEmbed API (no API key required)
async function fetchVideoInfo(videoId: string) {
  const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
  
  const response = await fetch(oembedUrl);
  if (!response.ok) {
    throw new Error("Video not found or unavailable");
  }
  
  const data = await response.json();
  
  // Parse title to extract artist and song name (common format: "Artist - Song Title")
  const titleParts = data.title.split(" - ");
  let artist = data.author_name;
  let title = data.title;
  
  if (titleParts.length >= 2) {
    artist = titleParts[0].trim();
    title = titleParts.slice(1).join(" - ").trim();
  }
  
  // Remove common suffixes like (Official Video), [Official Audio], etc.
  title = title
    .replace(/\s*[\(\[]\s*(official\s*)?(music\s*)?(video|audio|lyrics?|mv|hd|4k|visualizer|remaster(ed)?)\s*[\)\]]/gi, "")
    .replace(/\s*[\(\[]?feat\.?\s*[^\)\]]+[\)\]]/gi, "")
    .trim();
  
  return {
    id: videoId,
    title,
    artist,
    album: undefined,
    duration: 240, // Default duration since oEmbed doesn't provide it
    youtubeId: videoId,
    thumbnailUrl: data.thumbnail_url,
  };
}

// Fetch playlist videos (limited info without API key)
async function fetchPlaylistInfo(playlistId: string) {
  // Without an API key, we can only get basic info
  // For now, return a placeholder indicating playlist support
  return {
    playlistId,
    message: "Playlist detected. Add individual video URLs for now.",
    videos: [],
  };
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

    const videoId = extractVideoId(url);
    const playlistId = extractPlaylistId(url);
    
    if (playlistId && !videoId) {
      const playlistInfo = await fetchPlaylistInfo(playlistId);
      return new Response(
        JSON.stringify({ type: "playlist", data: playlistInfo }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    if (videoId) {
      const videoInfo = await fetchVideoInfo(videoId);
      return new Response(
        JSON.stringify({ type: "video", data: videoInfo }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    return new Response(
      JSON.stringify({ error: "Invalid YouTube URL" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
    
  } catch (error) {
    console.error("Error parsing YouTube URL:", error);
    const errorMessage = error instanceof Error ? error.message : "Failed to parse YouTube URL";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
