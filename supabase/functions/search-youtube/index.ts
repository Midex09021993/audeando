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

  const token = authHeader.replace("Bearer ", "");
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // Allow service role key for internal function-to-function calls
  if (token === serviceRoleKey) {
    return { userId: "service-role" };
  }
  
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data, error } = await supabase.auth.getClaims(token);
  
  if (error || !data?.claims?.sub) {
    return null;
  }

  return { userId: data.claims.sub as string };
}

interface YouTubeSearchResult {
  id: string;
  title: string;
  artist: string;
  channelTitle: string;
  thumbnailUrl: string;
  isOfficial: boolean;
  youtubeId: string;
  duration: number;
}

function parseTitle(rawTitle: string, channelName: string): { title: string; artist: string } {
  let artist = channelName.replace(/VEVO$/i, "").replace(/ - Topic$/i, "").replace(/Official$/i, "").trim();
  let title = rawTitle;
  
  const titleParts = rawTitle.split(" - ");
  if (titleParts.length >= 2) {
    artist = titleParts[0].trim();
    title = titleParts.slice(1).join(" - ").trim();
  }
  
  title = title
    .replace(/\s*[\(\[]\s*(official\s*)?(music\s*)?(video|audio|lyrics?|mv|hd|4k|visualizer|remaster(ed)?)\s*[\)\]]/gi, "")
    .replace(/\s*[\(\[]?ft\.?\s*[^\)\]]+[\)\]]/gi, "")
    .replace(/\s*[\(\[]?feat\.?\s*[^\)\]]+[\)\]]/gi, "")
    .trim();
  
  return { title, artist };
}

// Primary: Use YouTube's public search page with minimal parsing
async function searchYouTubePublic(query: string): Promise<YouTubeSearchResult[]> {
  // Use ytInitialData from YouTube's search page
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query + " official audio")}&sp=EgIQAQ%253D%253D`;
  
  const response = await fetch(searchUrl, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });
  
  if (!response.ok) {
    throw new Error(`YouTube returned ${response.status}`);
  }
  
  const html = await response.text();
  
  // Extract ytInitialData JSON
  const match = html.match(/var ytInitialData = ({.*?});<\/script>/s);
  if (!match) {
    throw new Error("Could not parse YouTube response");
  }
  
  const data = JSON.parse(match[1]);
  
  // Navigate to video results
  const contents = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents;
  if (!contents) {
    throw new Error("Invalid YouTube response structure");
  }
  
  const results: YouTubeSearchResult[] = [];
  
  for (const section of contents) {
    const items = section?.itemSectionRenderer?.contents;
    if (!items) continue;
    
    for (const item of items) {
      const videoRenderer = item?.videoRenderer;
      if (!videoRenderer) continue;
      
      const videoId = videoRenderer.videoId;
      const rawTitle = videoRenderer.title?.runs?.[0]?.text || "";
      const channelName = videoRenderer.ownerText?.runs?.[0]?.text || "";
      const thumbnailUrl = videoRenderer.thumbnail?.thumbnails?.pop()?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
      const lengthText = videoRenderer.lengthText?.simpleText || "4:00";
      
      // Parse duration from "3:45" format
      const durationParts = lengthText.split(":").map(Number);
      let duration = 240;
      if (durationParts.length === 2) {
        duration = durationParts[0] * 60 + durationParts[1];
      } else if (durationParts.length === 3) {
        duration = durationParts[0] * 3600 + durationParts[1] * 60 + durationParts[2];
      }
      
      // Check official status
      const isVerified = videoRenderer.ownerBadges?.some(
        (b: { metadataBadgeRenderer?: { style?: string } }) => 
          b?.metadataBadgeRenderer?.style === "BADGE_STYLE_TYPE_VERIFIED_ARTIST"
      );
      const isOfficial = 
        isVerified ||
        channelName.toLowerCase().includes("vevo") ||
        channelName.toLowerCase().includes("official") ||
        rawTitle.toLowerCase().includes("official");
      
      const { title, artist } = parseTitle(rawTitle, channelName);
      
      results.push({
        id: `yt-${videoId}`,
        title,
        artist,
        channelTitle: channelName,
        thumbnailUrl,
        isOfficial,
        youtubeId: videoId,
        duration,
      });
      
      if (results.length >= 12) break;
    }
    
    if (results.length >= 12) break;
  }
  
  return results;
}

// Fallback: Use Invidious instances
async function searchWithInvidious(query: string): Promise<YouTubeSearchResult[]> {
  const instances = [
    "https://yt.oelrichsgarcia.de",
    "https://yewtu.be",
    "https://iv.datura.network",
  ];
  
  for (const instance of instances) {
    try {
      const searchUrl = `${instance}/api/v1/search?q=${encodeURIComponent(query)}&type=video&sort=relevance`;
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch(searchUrl, {
        headers: { "Accept": "application/json" },
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) continue;
      
      const results = await response.json();
      if (!Array.isArray(results)) continue;
      
      return results
        .filter((item: { type: string }) => item.type === "video")
        .slice(0, 12)
        .map((item: {
          videoId: string;
          title: string;
          author: string;
          authorVerified?: boolean;
          videoThumbnails?: Array<{ url: string; quality: string }>;
          lengthSeconds: number;
        }) => {
          const channelName = item.author || "";
          const isOfficial = 
            item.authorVerified === true ||
            channelName.toLowerCase().includes("vevo") ||
            item.title.toLowerCase().includes("official");
          
          const { title, artist } = parseTitle(item.title, channelName);
          
          const thumbnails = item.videoThumbnails || [];
          const thumbnail = thumbnails.find((t: { quality: string }) => t.quality === "medium") || thumbnails[0];
          
          return {
            id: `yt-${item.videoId}`,
            title,
            artist,
            channelTitle: channelName,
            thumbnailUrl: thumbnail?.url || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
            isOfficial,
            youtubeId: item.videoId,
            duration: item.lengthSeconds || 240,
          };
        });
        
    } catch (error) {
      console.error(`Invidious ${instance} failed:`, error);
      continue;
    }
  }
  
  throw new Error("All search instances failed");
}

serve(async (req) => {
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

    const { query } = await req.json();
    
    if (!query || typeof query !== "string" || query.trim().length < 2) {
      return new Response(
        JSON.stringify({ error: "Search query must be at least 2 characters" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let results: YouTubeSearchResult[] = [];
    
    // Try YouTube directly first, then Invidious
    try {
      results = await searchYouTubePublic(query.trim());
    } catch (ytError) {
      console.log("YouTube direct failed, trying Invidious:", ytError);
      try {
        results = await searchWithInvidious(query.trim());
      } catch (invError) {
        console.log("Invidious also failed:", invError);
        // Return empty results instead of error
        results = [];
      }
    }
    
    // Sort: official channels first
    results.sort((a, b) => {
      if (a.isOfficial && !b.isOfficial) return -1;
      if (!a.isOfficial && b.isOfficial) return 1;
      return 0;
    });
    
    return new Response(
      JSON.stringify({ results }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
    
  } catch (error) {
    console.error("Search error:", error);
    return new Response(
      JSON.stringify({ error: "Search temporarily unavailable", results: [] }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
