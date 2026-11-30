import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface YouTubeSearchResult {
  videoId: string;
  title: string;
  channelTitle: string;
  isOfficial: boolean;
  duration: number;
}

// Search YouTube for official versions of a track
async function searchYouTubeForTrack(title: string, artist: string): Promise<YouTubeSearchResult[]> {
  // Prioritize official audio/video
  const query = `${artist} ${title} official audio`;
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAQ%253D%253D`;
  
  try {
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
        const lengthText = videoRenderer.lengthText?.simpleText || "4:00";
        
        // Parse duration from "3:45" format
        const durationParts = lengthText.split(":").map(Number);
        let duration = 240;
        if (durationParts.length === 2) {
          duration = durationParts[0] * 60 + durationParts[1];
        } else if (durationParts.length === 3) {
          duration = durationParts[0] * 3600 + durationParts[1] * 60 + durationParts[2];
        }
        
        // Check if this is from an official source
        const isVerified = videoRenderer.ownerBadges?.some(
          (b: { metadataBadgeRenderer?: { style?: string } }) => 
            b?.metadataBadgeRenderer?.style === "BADGE_STYLE_TYPE_VERIFIED_ARTIST"
        );
        const isOfficial = 
          isVerified ||
          channelName.toLowerCase().includes("vevo") ||
          channelName.toLowerCase().includes("official") ||
          channelName.toLowerCase().includes(artist.toLowerCase()) ||
          rawTitle.toLowerCase().includes("official");
        
        results.push({
          videoId,
          title: rawTitle,
          channelTitle: channelName,
          isOfficial,
          duration,
        });
        
        if (results.length >= 5) break;
      }
      
      if (results.length >= 5) break;
    }
    
    return results;
  } catch (error) {
    console.error("YouTube search failed:", error);
    return [];
  }
}

// Fallback to Invidious
async function searchWithInvidious(title: string, artist: string): Promise<YouTubeSearchResult[]> {
  const instances = [
    "https://yt.oelrichsgarcia.de",
    "https://yewtu.be",
    "https://iv.datura.network",
  ];
  
  const query = `${artist} ${title} official`;
  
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
        .slice(0, 5)
        .map((item: {
          videoId: string;
          title: string;
          author: string;
          authorVerified?: boolean;
          lengthSeconds: number;
        }) => {
          const channelName = item.author || "";
          const isOfficial = 
            item.authorVerified === true ||
            channelName.toLowerCase().includes("vevo") ||
            channelName.toLowerCase().includes(artist.toLowerCase()) ||
            item.title.toLowerCase().includes("official");
          
          return {
            videoId: item.videoId,
            title: item.title,
            channelTitle: channelName,
            isOfficial,
            duration: item.lengthSeconds || 240,
          };
        });
        
    } catch (error) {
      console.error(`Invidious ${instance} failed:`, error);
      continue;
    }
  }
  
  return [];
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { title, artist, failedYoutubeId } = await req.json();
    
    if (!title || !artist) {
      return new Response(
        JSON.stringify({ error: "Title and artist are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Finding alternative for "${title}" by ${artist} (failed: ${failedYoutubeId})`);

    // Try YouTube first, then Invidious
    let results = await searchYouTubeForTrack(title, artist);
    
    if (results.length === 0) {
      results = await searchWithInvidious(title, artist);
    }
    
    // Filter out the failed video ID
    if (failedYoutubeId) {
      results = results.filter(r => r.videoId !== failedYoutubeId);
    }
    
    // Sort by official status, prefer official channels
    results.sort((a, b) => {
      if (a.isOfficial && !b.isOfficial) return -1;
      if (!a.isOfficial && b.isOfficial) return 1;
      return 0;
    });
    
    // Return the best alternative
    const alternative = results.length > 0 ? results[0] : null;
    
    return new Response(
      JSON.stringify({ 
        alternative,
        allResults: results,
        message: alternative 
          ? `Found alternative: ${alternative.channelTitle}` 
          : "No alternative found"
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
    
  } catch (error) {
    console.error("Find alternative error:", error);
    return new Response(
      JSON.stringify({ error: "Failed to find alternative", alternative: null }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});