import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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

interface EnrichedTrack {
  title: string;
  artist: string;
  album?: string;
  year?: number;
  genre?: string;
  mood?: string;
  linerNotes?: string;
}

// Expanded playlist configurations - 10+ artists per genre for 20+ tracks
const PLAYLIST_CONFIGS = {
  genres: [
    { 
      tag: "pop", 
      name: "Pop Hits", 
      description: "Chart-topping pop anthems", 
      artists: ["Dua Lipa", "Sabrina Carpenter", "Olivia Rodrigo", "Billie Eilish", "Taylor Swift", "Ariana Grande", "Harry Styles", "The Weeknd", "Lady Gaga", "Bruno Mars", "Doja Cat", "Miley Cyrus", "Justin Bieber", "Rihanna", "Ed Sheeran"] 
    },
    { 
      tag: "rock", 
      name: "Rock Revival", 
      description: "Guitar-driven energy", 
      artists: ["Foo Fighters", "Arctic Monkeys", "The Black Keys", "Royal Blood", "Queens of the Stone Age", "Muse", "The Killers", "Green Day", "Red Hot Chili Peppers", "Pearl Jam", "Nirvana", "The Strokes", "Kings of Leon", "Radiohead", "Jack White"] 
    },
    { 
      tag: "electronic", 
      name: "Electronic Pulse", 
      description: "Beats for the night", 
      artists: ["Disclosure", "Rufus Du Sol", "Kaytranada", "Fred Again", "Bonobo", "Caribou", "Four Tet", "Jamie xx", "ODESZA", "Flume", "Bicep", "Lane 8", "Moderat", "Jon Hopkins", "Tourist"] 
    },
    { 
      tag: "jazz", 
      name: "Jazz Lounge", 
      description: "Smooth and sophisticated", 
      artists: ["Norah Jones", "Kamasi Washington", "Robert Glasper", "Esperanza Spalding", "Gregory Porter", "Diana Krall", "Chet Baker", "John Coltrane", "Miles Davis", "Bill Evans", "Herbie Hancock", "Snarky Puppy", "Brad Mehldau", "Christian McBride", "Thundercat"] 
    },
    { 
      tag: "hiphop", 
      name: "Hip-Hop Flow", 
      description: "Fresh beats and bars", 
      artists: ["Kendrick Lamar", "J Cole", "Tyler the Creator", "JID", "Mac Miller", "Drake", "Travis Scott", "Denzel Curry", "Baby Keem", "Joey Badass", "Vince Staples", "Isaiah Rashad", "Pusha T", "Freddie Gibbs", "Anderson Paak"] 
    },
    { 
      tag: "rnb", 
      name: "R&B Essentials", 
      description: "Smooth grooves", 
      artists: ["SZA", "Daniel Caesar", "Frank Ocean", "Summer Walker", "Brent Faiyaz", "HER", "Jhene Aiko", "Kehlani", "Bryson Tiller", "Giveon", "Lucky Daye", "Steve Lacy", "Snoh Aalegra", "Victoria Monet", "Ravyn Lenae"] 
    },
    { 
      tag: "disco", 
      name: "Disco Fever", 
      description: "Dance floor classics", 
      artists: ["Daft Punk", "Purple Disco Machine", "Jessie Ware", "Roisin Murphy", "Nile Rodgers", "Bee Gees", "Donna Summer", "Chic", "Gloria Gaynor", "Kylie Minogue", "Earth Wind and Fire", "Diana Ross", "ABBA", "Sylvester", "Sister Sledge"] 
    },
  ],
  moods: [
    { 
      tag: "chill", 
      name: "Chill Vibes", 
      description: "Relax and unwind", 
      artists: ["Khruangbin", "Toro y Moi", "Mac DeMarco", "Men I Trust", "Clairo", "Boy Pablo", "Still Woozy", "Mild High Club", "Homeshake", "Unknown Mortal Orchestra", "Crumb", "Fazerdaze", "Gus Dapperton", "Tom Misch", "FKJ"] 
    },
    { 
      tag: "energetic", 
      name: "Energy Boost", 
      description: "Get pumped up", 
      artists: ["The Weeknd", "Doja Cat", "Dua Lipa", "Calvin Harris", "Lizzo", "Beyonce", "David Guetta", "Major Lazer", "Diplo", "DJ Snake", "Marshmello", "The Chainsmokers", "Zedd", "Tiesto", "Martin Garrix"] 
    },
    { 
      tag: "melancholic", 
      name: "Melancholic Moments", 
      description: "For quiet reflection", 
      artists: ["Bon Iver", "Phoebe Bridgers", "Sufjan Stevens", "Elliott Smith", "Iron and Wine", "Fleet Foxes", "The National", "Daughter", "Mazzy Star", "Beach House", "Big Thief", "Julien Baker", "Angel Olsen", "Sharon Van Etten", "Nick Drake"] 
    },
    { 
      tag: "romantic", 
      name: "Romantic Evening", 
      description: "Love in the air", 
      artists: ["John Legend", "Adele", "Sam Smith", "Daniel Caesar", "HER", "Alicia Keys", "Marvin Gaye", "Al Green", "Frank Sinatra", "Michael Buble", "Amy Winehouse", "Sade", "Maxwell", "Usher", "Lauryn Hill"] 
    },
  ],
  new_releases: [
    { 
      tag: "new-2026", 
      name: "New Releases", 
      description: "This month's hottest hits", 
      artists: ["Lady Gaga", "Beyonce", "Charli XCX", "Tate McRae", "Rosalia", "Kendrick Lamar", "SZA", "The Weeknd", "Doja Cat", "Post Malone", "Bad Bunny", "Dua Lipa", "Bruno Mars", "Ariana Grande", "Justin Bieber", "Tyler the Creator", "Travis Scott", "Frank Ocean", "Billie Eilish", "Harry Styles"] 
    },
    { 
      tag: "trending", 
      name: "Trending Now", 
      description: "Chart-topping hits right now", 
      artists: ["Chappell Roan", "Sabrina Carpenter", "Gracie Abrams", "Reneé Rapp", "Tyla", "Ice Spice", "NewJeans", "LE SSERAFIM", "Olivia Rodrigo", "Doja Cat", "Benson Boone", "Teddy Swims", "Hozier", "Shaboozey", "Megan Moroney", "Zach Bryan", "Morgan Wallen", "Noah Kahan", "Peso Pluma", "Karol G"] 
    },
  ],
};

// Known cover/lyric channels to filter out
const EXCLUDED_CHANNELS = [
  "7clouds",
  "lyric videos",
  "lyrics",
  "chill nation",
  "trap nation",
  "bass nation",
  "music vibes",
  "audio library",
  "no copyright sounds",
  "ncs",
  "musique",
  "music audios",
  "audios",
  "snippetlyrics",
  "snippet",
  "amazing lyrics",
  "dan music",
  "music hysterics",
  "sound mason",
  "minimal sounds",
  "mellow muse",
  "darius d",
  "imy2",
  "tunecraft",
  "syrebralvibes",
  "audio king",
  "topic",
  "piano",
  "cover",
  "acoustic version",
  "karaoke",
  "instrumental",
];

// Filter out playlist/compilation results
function isLikelyPlaylist(title: string): boolean {
  const playlistIndicators = [
    /\bmix\b/i,
    /\bplaylist\b/i,
    /\bcompilation\b/i,
    /\b(top|best)\s+\d+/i,
    /\bhits\s+(of|from)\b/i,
    /\bhour(s)?\b/i,
    /\bnonstop\b/i,
    /\bcollection\b/i,
    /\bmedley\b/i,
    /\bmegamix\b/i,
    /\blyrics?\b/i,
    /\bcover\b/i,
    /\breaction\b/i,
    /\breview\b/i,
    /\btutorial\b/i,
    /\bkaraoke\b/i,
    /\binstrumental\b/i,
    /\bpiano\b/i,
    /\bacoustic\b/i,
    /\blive\s+at\b/i,
    /\bremix\b/i,
    /\bslowed\b/i,
    /\breverb\b/i,
    /\bsped\s+up\b/i,
    /\b8d\s+audio\b/i,
  ];
  return playlistIndicators.some(regex => regex.test(title));
}

// Check if channel is a known cover/lyric channel
function isExcludedChannel(channelName: string): boolean {
  const lowerChannel = channelName.toLowerCase();
  return EXCLUDED_CHANNELS.some(excluded => lowerChannel.includes(excluded));
}

// Check if this is truly an official source
function isOfficialSource(channelTitle: string, isOfficial: boolean): boolean {
  const channelLower = channelTitle.toLowerCase();
  
  // Must be VEVO, official artist channel, or major record label
  const officialIndicators = [
    "vevo",
    "official",
    "records",
    "music",
    "entertainment",
    "atlantic",
    "columbia",
    "interscope",
    "republic",
    "rca",
    "def jam",
    "universal",
    "sony",
    "warner",
    "capitol",
    "island",
    "elektra",
  ];
  
  return isOfficial || officialIndicators.some(ind => channelLower.includes(ind));
}

async function searchYouTube(query: string, supabaseUrl: string, serviceRoleKey: string): Promise<YouTubeSearchResult[]> {
  const response = await fetch(`${supabaseUrl}/functions/v1/search-youtube`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${serviceRoleKey}`,
      "apikey": serviceRoleKey,
    },
    body: JSON.stringify({ query, maxResults: 15 }),
  });

  if (!response.ok) {
    console.error("YouTube search failed:", response.status);
    return [];
  }

  const data = await response.json();
  return data.results || [];
}

async function enrichTrack(title: string, channelName: string, supabaseUrl: string, serviceRoleKey: string): Promise<EnrichedTrack | null> {
  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/enrich-track`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${serviceRoleKey}`,
        "apikey": serviceRoleKey,
      },
      body: JSON.stringify({ title, channelName }),
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    return data.data || null;
  } catch {
    return null;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function refreshPlaylist(
  config: { tag: string; name: string; description: string; artists: string[] },
  category: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  supabaseUrl: string,
  serviceRoleKey: string,
  maxTracks: number = 20
) {
  console.log(`Starting refresh for: ${config.name} (target: ${maxTracks} tracks)`);
  
  // Check if playlist exists
  const { data: existingPlaylist } = await supabase
    .from("discover_playlists")
    .select("id")
    .eq("tag", config.tag)
    .eq("category", category)
    .maybeSingle();

  let playlistId: string;

  if (existingPlaylist) {
    playlistId = existingPlaylist.id;
    // Clear existing tracks
    await supabase.from("discover_playlist_tracks").delete().eq("playlist_id", playlistId);
  } else {
    // Create new playlist
    const { data: newPlaylist, error } = await supabase
      .from("discover_playlists")
      .insert({
        name: config.name,
        description: config.description,
        category,
        tag: config.tag,
      })
      .select("id")
      .single();

    if (error || !newPlaylist) {
      console.error("Failed to create playlist:", error);
      return;
    }
    playlistId = newPlaylist.id;
  }

  // Search YouTube for tracks from multiple artists
  const allResults: YouTubeSearchResult[] = [];
  const seenYoutubeIds = new Set<string>();
  const seenTitleArtist = new Set<string>(); // Track by title+artist to avoid true duplicates
  
  // Search for each artist
  for (const artist of config.artists) {
    if (allResults.length >= maxTracks + 10) break;
    
    const results = await searchYouTube(`${artist} official audio`, supabaseUrl, serviceRoleKey);
    
    let artistTrackCount = 0;
    for (const result of results) {
      // Skip if we've seen this YouTube ID
      if (seenYoutubeIds.has(result.youtubeId)) continue;
      
      // Skip excluded channels
      if (isExcludedChannel(result.channelTitle)) continue;
      
      // Skip playlists, covers, remixes, etc.
      if (isLikelyPlaylist(result.title)) continue;
      
      // Must be from official source
      if (!isOfficialSource(result.channelTitle, result.isOfficial)) continue;
      
      // Create a normalized key for deduplication
      const normalizedTitle = result.title.toLowerCase().replace(/[^a-z0-9]/g, '');
      const normalizedArtist = result.artist.toLowerCase().replace(/[^a-z0-9]/g, '');
      const trackKey = `${normalizedTitle}-${normalizedArtist}`;
      
      if (seenTitleArtist.has(trackKey)) continue;
      
      seenYoutubeIds.add(result.youtubeId);
      seenTitleArtist.add(trackKey);
      allResults.push(result);
      artistTrackCount++;
      
      // Take max 2 per artist for variety
      if (artistTrackCount >= 2) break;
    }
  }

  if (allResults.length === 0) {
    console.log(`No results for playlist: ${config.name}`);
    return;
  }

  console.log(`Found ${allResults.length} official tracks for ${config.name}`);

  // Enrich and insert tracks
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tracksToInsert: any[] = [];
  const coverUrl = allResults[0]?.thumbnailUrl;

  for (let i = 0; i < Math.min(allResults.length, maxTracks); i++) {
    const result = allResults[i];
    const enriched = await enrichTrack(result.title, result.channelTitle, supabaseUrl, serviceRoleKey);

    tracksToInsert.push({
      playlist_id: playlistId,
      title: enriched?.title || result.title,
      artist: enriched?.artist || result.artist,
      album: enriched?.album || null,
      duration: result.duration,
      youtube_id: result.youtubeId,
      thumbnail_url: result.thumbnailUrl,
      channel_title: result.channelTitle,
      is_official: result.isOfficial,
      year: enriched?.year || null,
      genre: enriched?.genre || null,
      mood: enriched?.mood || null,
      liner_notes: enriched?.linerNotes || null,
      position: i,
    });
  }

  // Insert tracks
  const { error: insertError } = await supabase.from("discover_playlist_tracks").insert(tracksToInsert);

  if (insertError) {
    console.error("Failed to insert tracks:", insertError);
    return;
  }

  // Update playlist metadata
  await supabase
    .from("discover_playlists")
    .update({
      cover_url: coverUrl,
      track_count: tracksToInsert.length,
      last_refreshed_at: new Date().toISOString(),
    })
    .eq("id", playlistId);

  console.log(`Refreshed playlist: ${config.name} with ${tracksToInsert.length} tracks`);
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { category, tag, maxTracks } = await req.json();

    // Find the config for the requested playlist
    let config: { tag: string; name: string; description: string; artists: string[] } | undefined;
    // Map plural category names to singular for database consistency
    const categoryMap: Record<string, string> = {
      genres: "genre",
      moods: "mood",
      new_releases: "new_releases",
    };
    let categoryType = category;

    if (category && tag) {
      const configs = PLAYLIST_CONFIGS[category as keyof typeof PLAYLIST_CONFIGS];
      config = configs?.find((c) => c.tag === tag);
      categoryType = categoryMap[category] || category;
    } else {
      // Refresh all playlists with 20 tracks minimum
      const allConfigs = [
        ...PLAYLIST_CONFIGS.genres.map((c) => ({ ...c, category: "genre" })),
        ...PLAYLIST_CONFIGS.moods.map((c) => ({ ...c, category: "mood" })),
        ...PLAYLIST_CONFIGS.new_releases.map((c) => ({ ...c, category: "new_releases" })),
      ];

      for (const cfg of allConfigs) {
        await refreshPlaylist(cfg, cfg.category, supabase, supabaseUrl, supabaseServiceKey, maxTracks || 20);
      }

      return new Response(
        JSON.stringify({ success: true, message: "All playlists refreshed with 20+ tracks" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!config) {
      return new Response(
        JSON.stringify({ error: "Invalid category or tag" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    await refreshPlaylist(config, categoryType, supabase, supabaseUrl, supabaseServiceKey, maxTracks || 20);

    return new Response(
      JSON.stringify({ success: true, message: `Playlist "${config.name}" refreshed` }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Refresh error:", error);
    const errorMessage = error instanceof Error ? error.message : "Failed to refresh playlists";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
