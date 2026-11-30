import { useState, useCallback, useRef, useEffect } from "react";
import { Track } from "@/types/room";
import { supabase } from "@/integrations/supabase/client";
// Helper to generate YouTube thumbnail URL
const getYouTubeThumbnail = (youtubeId: string) => 
  `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;

// Curated neo-soul/rnb/alt-rnb playlist
// Artists: Jill Scott, D'Angelo, Slum Village, Erykah Badu, Hiatus Kaiyote, Noya Rao, etc.
const CURATED_PLAYLIST: Track[] = [
  // Neo-Soul Classics
  {
    id: "1",
    title: "Golden",
    artist: "Jill Scott",
    album: "Beautifully Human: Words and Sounds Vol. 2",
    duration: 268,
    youtubeId: "jnuGv3FSzs4",
    thumbnailUrl: getYouTubeThumbnail("jnuGv3FSzs4"),
    year: 2004,
    genre: "Neo-Soul",
    mood: "Uplifting",
  },
  {
    id: "2",
    title: "Untitled (How Does It Feel)",
    artist: "D'Angelo",
    album: "Voodoo",
    duration: 279,
    youtubeId: "SxVNOnPyvIU",
    thumbnailUrl: getYouTubeThumbnail("SxVNOnPyvIU"),
    year: 2000,
    genre: "Neo-Soul",
    mood: "Intimate",
  },
  {
    id: "3",
    title: "Fall In Love",
    artist: "Slum Village",
    album: "Fantastic, Vol. 2",
    duration: 245,
    youtubeId: "s732BigTxZk",
    thumbnailUrl: getYouTubeThumbnail("s732BigTxZk"),
    year: 2000,
    genre: "Neo-Soul / Hip-Hop",
    mood: "Dreamy",
    isExplicit: true,
  },
  {
    id: "4",
    title: "On & On",
    artist: "Erykah Badu",
    album: "Baduizm",
    duration: 264,
    youtubeId: "aQRZj6zDfWQ",
    thumbnailUrl: getYouTubeThumbnail("aQRZj6zDfWQ"),
    year: 1997,
    genre: "Neo-Soul",
    mood: "Contemplative",
  },
  {
    id: "5",
    title: "The Light",
    artist: "Common",
    album: "Like Water for Chocolate",
    duration: 325,
    youtubeId: "O9gXqCqx4Ls",
    thumbnailUrl: getYouTubeThumbnail("O9gXqCqx4Ls"),
    year: 2000,
    genre: "Neo-Soul / Hip-Hop",
    mood: "Romantic",
    isExplicit: true,
  },
  {
    id: "6",
    title: "Brown Sugar",
    artist: "D'Angelo",
    album: "Brown Sugar",
    duration: 295,
    youtubeId: "pMIngDJfNM4",
    thumbnailUrl: getYouTubeThumbnail("pMIngDJfNM4"),
    year: 1995,
    genre: "Neo-Soul",
    mood: "Sensual",
  },
  {
    id: "7",
    title: "Lovely Day",
    artist: "Bill Withers",
    album: "Menagerie",
    duration: 256,
    youtubeId: "bEeaS6fuUoA",
    thumbnailUrl: getYouTubeThumbnail("bEeaS6fuUoA"),
    year: 1977,
    genre: "Soul",
    mood: "Uplifting",
  },
  {
    id: "8",
    title: "A Long Walk",
    artist: "Jill Scott",
    album: "Who Is Jill Scott?",
    duration: 329,
    youtubeId: "wMCY3KXz1r4",
    thumbnailUrl: getYouTubeThumbnail("wMCY3KXz1r4"),
    year: 2000,
    genre: "Neo-Soul",
    mood: "Romantic",
  },
  
  // Modern Alt R&B
  {
    id: "9",
    title: "Electric",
    artist: "Alina Baraz & Galimatias",
    album: "Urban Flora",
    duration: 246,
    youtubeId: "t7gcZcT6Wxw",
    thumbnailUrl: getYouTubeThumbnail("t7gcZcT6Wxw"),
    year: 2015,
    genre: "Alt R&B",
    mood: "Dreamy",
  },
  {
    id: "10",
    title: "Get You",
    artist: "Daniel Caesar ft. Kali Uchis",
    album: "Freudian",
    duration: 247,
    youtubeId: "uQFVqltOXRg",
    thumbnailUrl: getYouTubeThumbnail("uQFVqltOXRg"),
    year: 2017,
    genre: "Alt R&B",
    mood: "Intimate",
  },
  {
    id: "11",
    title: "Let Me Grow",
    artist: "threetwenty",
    album: "Let Me Grow",
    duration: 210,
    youtubeId: "eTknfFNdVCk",
    thumbnailUrl: getYouTubeThumbnail("eTknfFNdVCk"),
    year: 2023,
    genre: "Alt R&B",
    mood: "Chill",
  },
  {
    id: "12",
    title: "Thinkin Bout You",
    artist: "Frank Ocean",
    album: "Channel Orange",
    duration: 200,
    youtubeId: "6JHu3b-pbh8",
    thumbnailUrl: getYouTubeThumbnail("6JHu3b-pbh8"),
    year: 2012,
    genre: "Alt R&B",
    mood: "Melancholic",
    isExplicit: true,
  },

  // Hiatus Kaiyote
  {
    id: "13",
    title: "Breathing Underwater",
    artist: "Hiatus Kaiyote",
    album: "Choose Your Weapon",
    duration: 256,
    youtubeId: "tS6JDfpJgOQ",
    thumbnailUrl: getYouTubeThumbnail("tS6JDfpJgOQ"),
    year: 2015,
    genre: "Neo-Soul / Jazz",
    mood: "Ethereal",
  },
  {
    id: "14",
    title: "Nakamarra",
    artist: "Hiatus Kaiyote",
    album: "Tawk Tomahawk",
    duration: 262,
    youtubeId: "Ozr4KsZBTvQ",
    thumbnailUrl: getYouTubeThumbnail("Ozr4KsZBTvQ"),
    year: 2012,
    genre: "Neo-Soul / Jazz",
    mood: "Groovy",
  },
  {
    id: "15",
    title: "Get Sun",
    artist: "Hiatus Kaiyote",
    album: "Mood Valiant",
    duration: 228,
    youtubeId: "MWCLRKfYhPc",
    thumbnailUrl: getYouTubeThumbnail("MWCLRKfYhPc"),
    year: 2021,
    genre: "Neo-Soul / Jazz",
    mood: "Uplifting",
  },
  {
    id: "16",
    title: "Red Room",
    artist: "Hiatus Kaiyote",
    album: "Mood Valiant",
    duration: 268,
    youtubeId: "8zMEFYjkFHQ",
    thumbnailUrl: getYouTubeThumbnail("8zMEFYjkFHQ"),
    year: 2021,
    genre: "Neo-Soul / Jazz",
    mood: "Sultry",
  },

  // Noya Rao
  {
    id: "17",
    title: "Red",
    artist: "Noya Rao",
    album: "Single",
    duration: 272,
    youtubeId: "wXqQ7ZUVOmM",
    thumbnailUrl: getYouTubeThumbnail("wXqQ7ZUVOmM"),
    year: 2020,
    genre: "Neo-Soul / Electronica",
    mood: "Ethereal",
  },
  {
    id: "18",
    title: "Take It Slow",
    artist: "Noya Rao",
    album: "Take It Slow",
    duration: 245,
    youtubeId: "wDf3sKpB0zU",
    thumbnailUrl: getYouTubeThumbnail("wDf3sKpB0zU"),
    year: 2019,
    genre: "Neo-Soul / Electronica",
    mood: "Chill",
  },

  // Sabrina Claudio
  {
    id: "19",
    title: "Belong To You",
    artist: "Sabrina Claudio",
    album: "About Time",
    duration: 200,
    youtubeId: "D-DM3nzszSQ",
    thumbnailUrl: getYouTubeThumbnail("D-DM3nzszSQ"),
    year: 2017,
    genre: "Alt R&B",
    mood: "Intimate",
  },
  {
    id: "20",
    title: "Unravel Me",
    artist: "Sabrina Claudio",
    album: "About Time",
    duration: 224,
    youtubeId: "nN9RPjjM1w4",
    thumbnailUrl: getYouTubeThumbnail("nN9RPjjM1w4"),
    year: 2017,
    genre: "Alt R&B",
    mood: "Sensual",
  },
  {
    id: "21",
    title: "Don't Let Me Down",
    artist: "Sabrina Claudio",
    album: "Truth Is",
    duration: 198,
    youtubeId: "8dJsYCBd8y0",
    thumbnailUrl: getYouTubeThumbnail("8dJsYCBd8y0"),
    year: 2019,
    genre: "Alt R&B",
    mood: "Melancholic",
  },

  // Destin Conrad
  {
    id: "22",
    title: "FRAUD",
    artist: "Destin Conrad",
    album: "COLORWAY",
    duration: 178,
    youtubeId: "vfx0wF_D8AU",
    thumbnailUrl: getYouTubeThumbnail("vfx0wF_D8AU"),
    year: 2022,
    genre: "Alt R&B",
    mood: "Smooth",
    isExplicit: true,
  },
  {
    id: "23",
    title: "LIFE IN PLASTIC",
    artist: "Destin Conrad",
    album: "COLORWAY",
    duration: 195,
    youtubeId: "L2vO7bW9TZ8",
    thumbnailUrl: getYouTubeThumbnail("L2vO7bW9TZ8"),
    year: 2022,
    genre: "Alt R&B",
    mood: "Groovy",
    isExplicit: true,
  },

  // Sasha Keable
  {
    id: "24",
    title: "Why",
    artist: "Sasha Keable",
    album: "Why",
    duration: 195,
    youtubeId: "4WXvQXLcW5s",
    thumbnailUrl: getYouTubeThumbnail("4WXvQXLcW5s"),
    year: 2023,
    genre: "Alt R&B",
    mood: "Sultry",
  },
  {
    id: "25",
    title: "Don't Get Lost",
    artist: "Sasha Keable",
    album: "Don't Get Lost",
    duration: 200,
    youtubeId: "v_H-eJQHbRU",
    thumbnailUrl: getYouTubeThumbnail("v_H-eJQHbRU"),
    year: 2023,
    genre: "Alt R&B",
    mood: "Confident",
  },
  {
    id: "25b",
    title: "Take Your Time",
    artist: "Sasha Keable",
    album: "Take Your Time",
    duration: 188,
    youtubeId: "xILYKLqW0zA",
    thumbnailUrl: getYouTubeThumbnail("xILYKLqW0zA"),
    year: 2022,
    genre: "Alt R&B",
    mood: "Smooth",
  },

  // cortex (French Jazz-Funk)
  {
    id: "26",
    title: "December 10th",
    artist: "cortex",
    album: "Troupeau bleu",
    duration: 240,
    youtubeId: "h8QAVhPDt_Y",
    thumbnailUrl: getYouTubeThumbnail("h8QAVhPDt_Y"),
    year: 1975,
    genre: "Jazz-Funk",
    mood: "Dreamy",
  },

  // Take 6
  {
    id: "27",
    title: "Come Unto Me",
    artist: "Take 6",
    album: "So Much 2 Say",
    duration: 258,
    youtubeId: "YgfXnIeHjgU",
    thumbnailUrl: getYouTubeThumbnail("YgfXnIeHjgU"),
    year: 1990,
    genre: "Gospel / A Cappella",
    mood: "Uplifting",
  },

  // Addison Rae
  {
    id: "28",
    title: "Fame is a Gun",
    artist: "Addison Rae",
    album: "Addison",
    duration: 197,
    youtubeId: "YanJRtiqLuc",
    thumbnailUrl: getYouTubeThumbnail("YanJRtiqLuc"),
    year: 2025,
    genre: "Pop",
    mood: "Bold",
  },
  {
    id: "29",
    title: "New York",
    artist: "Addison Rae",
    album: "Addison",
    duration: 183,
    youtubeId: "tT9gPDv0jaQ",
    thumbnailUrl: getYouTubeThumbnail("tT9gPDv0jaQ"),
    year: 2025,
    genre: "Pop",
    mood: "Reflective",
  },
  {
    id: "29b",
    title: "In the Rain",
    artist: "Addison Rae",
    album: "Addison",
    duration: 195,
    youtubeId: "fZsRd6Gv6cE",
    thumbnailUrl: getYouTubeThumbnail("fZsRd6Gv6cE"),
    year: 2025,
    genre: "Pop",
    mood: "Melancholic",
  },

  // More Alt R&B / Neo-Soul
  {
    id: "30",
    title: "Cranes in the Sky",
    artist: "Solange",
    album: "A Seat at the Table",
    duration: 255,
    youtubeId: "S0qrinhNnOM",
    thumbnailUrl: getYouTubeThumbnail("S0qrinhNnOM"),
    year: 2016,
    genre: "Alt R&B",
    mood: "Reflective",
  },
  {
    id: "31",
    title: "Tyrant",
    artist: "Kali Uchis",
    album: "Isolation",
    duration: 215,
    youtubeId: "ZLyBnozWJIA",
    thumbnailUrl: getYouTubeThumbnail("ZLyBnozWJIA"),
    year: 2018,
    genre: "Alt R&B",
    mood: "Dreamy",
  },
  {
    id: "32",
    title: "Girl",
    artist: "The Internet",
    album: "Ego Death",
    duration: 262,
    youtubeId: "zmY8mG4_3j4",
    thumbnailUrl: getYouTubeThumbnail("zmY8mG4_3j4"),
    year: 2015,
    genre: "Alt R&B",
    mood: "Smooth",
    isExplicit: true,
  },
  {
    id: "33",
    title: "Say So",
    artist: "PJ Morton",
    album: "Gumbo",
    duration: 287,
    youtubeId: "WKjasXcHkLk",
    thumbnailUrl: getYouTubeThumbnail("WKjasXcHkLk"),
    year: 2017,
    genre: "Neo-Soul",
    mood: "Romantic",
  },
  {
    id: "34",
    title: "Streets",
    artist: "Doja Cat",
    album: "Hot Pink",
    duration: 227,
    youtubeId: "vHnZpDvGtl8",
    thumbnailUrl: getYouTubeThumbnail("vHnZpDvGtl8"),
    year: 2019,
    genre: "R&B / Pop",
    mood: "Sensual",
    isExplicit: true,
  },
  {
    id: "35",
    title: "Make Me Feel",
    artist: "Janelle Monáe",
    album: "Dirty Computer",
    duration: 193,
    youtubeId: "tGRzz0oqgUE",
    thumbnailUrl: getYouTubeThumbnail("tGRzz0oqgUE"),
    year: 2018,
    genre: "Funk / R&B",
    mood: "Energetic",
  },
  {
    id: "36",
    title: "New Sky",
    artist: "SiR",
    album: "Chasing Summer",
    duration: 243,
    youtubeId: "1TgkE-PPG-w",
    thumbnailUrl: getYouTubeThumbnail("1TgkE-PPG-w"),
    year: 2019,
    genre: "Alt R&B",
    mood: "Dreamy",
  },
  {
    id: "37",
    title: "Drew Barrymore",
    artist: "SZA",
    album: "Ctrl",
    duration: 196,
    youtubeId: "-jUBW93ADVI",
    thumbnailUrl: getYouTubeThumbnail("-jUBW93ADVI"),
    year: 2017,
    genre: "Alt R&B",
    mood: "Vulnerable",
    isExplicit: true,
  },
  {
    id: "38",
    title: "Come Over",
    artist: "Jorja Smith",
    album: "Lost & Found",
    duration: 212,
    youtubeId: "kXGMV-iwMhs",
    thumbnailUrl: getYouTubeThumbnail("kXGMV-iwMhs"),
    year: 2018,
    genre: "Alt R&B",
    mood: "Intimate",
  },
  {
    id: "39",
    title: "Motion Sickness",
    artist: "Phoebe Bridgers",
    album: "Stranger in the Alps",
    duration: 252,
    youtubeId: "9sfYpolGCu8",
    thumbnailUrl: getYouTubeThumbnail("9sfYpolGCu8"),
    year: 2017,
    genre: "Indie / Folk",
    mood: "Melancholic",
  },
  {
    id: "40",
    title: "Focus",
    artist: "H.E.R.",
    album: "H.E.R.",
    duration: 220,
    youtubeId: "hHqWVN9kCFk",
    thumbnailUrl: getYouTubeThumbnail("hHqWVN9kCFk"),
    year: 2016,
    genre: "Alt R&B",
    mood: "Sensual",
  },
  
  // More Soulful Tracks
  {
    id: "41",
    title: "Coffee",
    artist: "Miguel",
    album: "Wildheart",
    duration: 253,
    youtubeId: "4r-rDfE1NqE",
    thumbnailUrl: getYouTubeThumbnail("4r-rDfE1NqE"),
    year: 2015,
    genre: "R&B",
    mood: "Romantic",
    isExplicit: true,
  },
  {
    id: "42",
    title: "Slowly",
    artist: "Cachet",
    album: "Slowly",
    duration: 210,
    youtubeId: "L1r3tZLH0So",
    thumbnailUrl: getYouTubeThumbnail("L1r3tZLH0So"),
    year: 2023,
    genre: "Alt R&B",
    mood: "Chill",
  },
  {
    id: "43",
    title: "Blinding Lights",
    artist: "The Weeknd",
    album: "After Hours",
    duration: 200,
    youtubeId: "4NRXx6U8ABQ",
    thumbnailUrl: getYouTubeThumbnail("4NRXx6U8ABQ"),
    year: 2020,
    genre: "Synth-Pop / R&B",
    mood: "Energetic",
  },
  {
    id: "44",
    title: "Moonlight",
    artist: "Kali Uchis",
    album: "Isolation",
    duration: 238,
    youtubeId: "SXGaRxBJJao",
    thumbnailUrl: getYouTubeThumbnail("SXGaRxBJJao"),
    year: 2018,
    genre: "Alt R&B",
    mood: "Ethereal",
  },
  {
    id: "45",
    title: "Pink + White",
    artist: "Frank Ocean",
    album: "Blonde",
    duration: 183,
    youtubeId: "FX5HmpNxQzo",
    thumbnailUrl: getYouTubeThumbnail("FX5HmpNxQzo"),
    year: 2016,
    genre: "Alt R&B",
    mood: "Nostalgic",
  },
  {
    id: "46",
    title: "Solo",
    artist: "Frank Ocean",
    album: "Blonde",
    duration: 261,
    youtubeId: "j4kI2JHgPR8",
    thumbnailUrl: getYouTubeThumbnail("j4kI2JHgPR8"),
    year: 2016,
    genre: "Alt R&B",
    mood: "Introspective",
  },
  {
    id: "47",
    title: "Be With You",
    artist: "Akon",
    album: "Freedom",
    duration: 254,
    youtubeId: "ETUICeFnSzY",
    thumbnailUrl: getYouTubeThumbnail("ETUICeFnSzY"),
    year: 2008,
    genre: "R&B / Pop",
    mood: "Romantic",
  },
  {
    id: "48",
    title: "After The Storm",
    artist: "Kali Uchis ft. Tyler, The Creator & Bootsy Collins",
    album: "Isolation",
    duration: 243,
    youtubeId: "9f5zD7ZSNpQ",
    thumbnailUrl: getYouTubeThumbnail("9f5zD7ZSNpQ"),
    year: 2018,
    genre: "Alt R&B",
    mood: "Hopeful",
  },
  {
    id: "49",
    title: "Electric Feel",
    artist: "MGMT",
    album: "Oracular Spectacular",
    duration: 229,
    youtubeId: "MmZexg8sxyk",
    thumbnailUrl: getYouTubeThumbnail("MmZexg8sxyk"),
    year: 2007,
    genre: "Psychedelic Pop",
    mood: "Groovy",
  },
  {
    id: "50",
    title: "So Good",
    artist: "Destiny Rogers",
    album: "So Good",
    duration: 180,
    youtubeId: "Lm1kp4l0LdI",
    thumbnailUrl: getYouTubeThumbnail("Lm1kp4l0LdI"),
    year: 2021,
    genre: "R&B / Pop",
    mood: "Confident",
  },
  // Vince Staples
  {
    id: "51",
    title: "When Sparks Fly",
    artist: "Vince Staples",
    album: "Ramona Park Broke My Heart",
    duration: 178,
    youtubeId: "5fFV0dWpQPE",
    thumbnailUrl: getYouTubeThumbnail("5fFV0dWpQPE"),
    year: 2022,
    genre: "Hip-Hop",
    mood: "Reflective",
  },
  // Siala
  {
    id: "52",
    title: "BLACKOUT",
    artist: "Siala",
    album: "BLACKOUT",
    duration: 180,
    youtubeId: "pzGB5LYCSJU",
    thumbnailUrl: getYouTubeThumbnail("pzGB5LYCSJU"),
    year: 2023,
    genre: "Alt R&B",
    mood: "Intense",
  },
  
  // Tia Ray
  {
    id: "53",
    title: "Old Days",
    artist: "Tia Ray",
    album: "Old Days",
    duration: 240,
    youtubeId: "n0gVvzMcJk0",
    thumbnailUrl: getYouTubeThumbnail("n0gVvzMcJk0"),
    year: 2023,
    genre: "Neo-Soul",
    mood: "Nostalgic",
  },
  
  // More Neo-Soul / Alt R&B additions
  {
    id: "54",
    title: "Adorn",
    artist: "Miguel",
    album: "Kaleidoscope Dream",
    duration: 203,
    youtubeId: "8dM5QYdTo08",
    thumbnailUrl: getYouTubeThumbnail("8dM5QYdTo08"),
    year: 2012,
    genre: "R&B",
    mood: "Sensual",
  },
  {
    id: "55",
    title: "Insecure",
    artist: "Jazmine Sullivan",
    album: "Heaux Tales",
    duration: 195,
    youtubeId: "UQi1O-CDR9o",
    thumbnailUrl: getYouTubeThumbnail("UQi1O-CDR9o"),
    year: 2021,
    genre: "Neo-Soul",
    mood: "Vulnerable",
    isExplicit: true,
  },
  {
    id: "56",
    title: "Bag Lady",
    artist: "Erykah Badu",
    album: "Mama's Gun",
    duration: 337,
    youtubeId: "OxskJLxmIoY",
    thumbnailUrl: getYouTubeThumbnail("OxskJLxmIoY"),
    year: 2000,
    genre: "Neo-Soul",
    mood: "Reflective",
  },
  {
    id: "57",
    title: "Ex-Factor",
    artist: "Lauryn Hill",
    album: "The Miseducation of Lauryn Hill",
    duration: 330,
    youtubeId: "cE-bnWqLqxE",
    thumbnailUrl: getYouTubeThumbnail("cE-bnWqLqxE"),
    year: 1998,
    genre: "Neo-Soul",
    mood: "Heartbreak",
  },
  {
    id: "58",
    title: "Do I Do",
    artist: "Stevie Wonder",
    album: "Original Musiquarium I",
    duration: 307,
    youtubeId: "hYKYka-PNt0",
    thumbnailUrl: getYouTubeThumbnail("hYKYka-PNt0"),
    year: 1982,
    genre: "Soul / Funk",
    mood: "Groovy",
  },
  {
    id: "59",
    title: "Do For Love",
    artist: "2Pac",
    album: "R U Still Down?",
    duration: 340,
    youtubeId: "pfs5xKc3dBY",
    thumbnailUrl: getYouTubeThumbnail("pfs5xKc3dBY"),
    year: 1997,
    genre: "Hip-Hop / R&B",
    mood: "Romantic",
    isExplicit: true,
  },
  {
    id: "60",
    title: "Prototype",
    artist: "Outkast",
    album: "Speakerboxxx/The Love Below",
    duration: 330,
    youtubeId: "uqhJfjbNuIY",
    thumbnailUrl: getYouTubeThumbnail("uqhJfjbNuIY"),
    year: 2003,
    genre: "Neo-Soul / Hip-Hop",
    mood: "Dreamy",
  },
  {
    id: "61",
    title: "At Your Best (You Are Love)",
    artist: "Aaliyah",
    album: "Age Ain't Nothing but a Number",
    duration: 287,
    youtubeId: "RZuJ_OHBN78",
    thumbnailUrl: getYouTubeThumbnail("RZuJ_OHBN78"),
    year: 1994,
    genre: "R&B",
    mood: "Romantic",
  },
  {
    id: "62",
    title: "You",
    artist: "Lloyd ft. Lil Wayne",
    album: "Street Love",
    duration: 252,
    youtubeId: "0s9xYTdhXNU",
    thumbnailUrl: getYouTubeThumbnail("0s9xYTdhXNU"),
    year: 2007,
    genre: "R&B",
    mood: "Sensual",
    isExplicit: true,
  },
  {
    id: "63",
    title: "Dangerously in Love",
    artist: "Beyoncé",
    album: "Dangerously in Love",
    duration: 250,
    youtubeId: "atny7QmxCAU",
    thumbnailUrl: getYouTubeThumbnail("atny7QmxCAU"),
    year: 2003,
    genre: "R&B",
    mood: "Romantic",
  },
];

interface UseLandingPlayerReturn {
  currentTrack: Track | null;
  queue: Track[];
  isPlaying: boolean;
  progress: number;
  duration: number;
  seekToTime: number | null;
  playbackError: string | null;
  togglePlayPause: () => void;
  skipTrack: () => void;
  previousTrack: () => void;
  handleProgress: (currentTime: number, totalDuration: number) => void;
  handleEnded: () => void;
  seekTo: (percentage: number) => void;
  onSeekComplete: () => void;
  onPlaybackStart: () => void;
  onPlaybackError: (error: string) => void;
}

// Max duration for landing page tracks (6:30 = 390 seconds)
const MAX_LANDING_DURATION = 390;

export const useLandingPlayer = (): UseLandingPlayerReturn => {
  // Filter out tracks longer than 6:30 and shuffle
  const filteredPlaylist = CURATED_PLAYLIST.filter(t => t.duration <= MAX_LANDING_DURATION);
  // Keep the landing artwork and track consistent with the original experience.
  const landingTrack = filteredPlaylist.find(t => t.title === "On & On" && t.artist === "Erykah Badu") ?? filteredPlaylist[0];
  const shuffled = [landingTrack, ...filteredPlaylist.filter(t => t.id !== landingTrack.id).sort(() => Math.random() - 0.5)];
  
  const [queue, setQueue] = useState<Track[]>(shuffled.slice(1));
  const [currentTrack, setCurrentTrack] = useState<Track | null>(shuffled[0]);
  const [isPlaying, setIsPlaying] = useState(true); // Start playing immediately
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [seekToTime, setSeekToTime] = useState<number | null>(null);
  const [allTracks] = useState<Track[]>(shuffled);
  const [history, setHistory] = useState<Track[]>([]); // Track history for previous
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  
  // Timeout tracking for auto-skip
  const playbackTimeoutRef = useRef<number | null>(null);
  const hasPlaybackStartedRef = useRef(false);

  const togglePlayPause = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const skipTrack = useCallback(() => {
    // Clear any pending timeout
    if (playbackTimeoutRef.current) {
      clearTimeout(playbackTimeoutRef.current);
      playbackTimeoutRef.current = null;
    }
    hasPlaybackStartedRef.current = false;
    setPlaybackError(null);
    
    if (currentTrack) {
      setHistory((h) => [currentTrack, ...h]);
    }
    if (queue.length > 0) {
      setCurrentTrack(queue[0]);
      setQueue((q) => q.slice(1));
      setProgress(0);
      setDuration(0);
      setIsPlaying(true);
    } else {
      // Loop back to start
      const reshuffled = [...allTracks].sort(() => Math.random() - 0.5);
      setCurrentTrack(reshuffled[0]);
      setQueue(reshuffled.slice(1));
      setProgress(0);
      setDuration(0);
      setIsPlaying(true);
    }
  }, [queue, allTracks, currentTrack]);

  const previousTrack = useCallback(() => {
    // Clear any pending timeout
    if (playbackTimeoutRef.current) {
      clearTimeout(playbackTimeoutRef.current);
      playbackTimeoutRef.current = null;
    }
    hasPlaybackStartedRef.current = false;
    setPlaybackError(null);
    
    if (history.length > 0) {
      const prev = history[0];
      if (currentTrack) {
        setQueue((q) => [currentTrack, ...q]);
      }
      setCurrentTrack(prev);
      setHistory((h) => h.slice(1));
      setProgress(0);
      setDuration(0);
      setIsPlaying(true);
    }
  }, [history, currentTrack]);

  const handleProgress = useCallback((currentTime: number, totalDuration: number) => {
    setProgress((currentTime / totalDuration) * 100);
    setDuration(totalDuration);
  }, []);

  const handleEnded = useCallback(() => {
    skipTrack();
  }, [skipTrack]);

  const seekTo = useCallback((percentage: number) => {
    if (duration > 0) {
      const newTime = (percentage / 100) * duration;
      setSeekToTime(newTime);
    }
  }, [duration]);

  const onSeekComplete = useCallback(() => {
    setSeekToTime(null);
  }, []);

  // Called when playback actually starts
  const onPlaybackStart = useCallback(() => {
    hasPlaybackStartedRef.current = true;
    if (playbackTimeoutRef.current) {
      clearTimeout(playbackTimeoutRef.current);
      playbackTimeoutRef.current = null;
    }
    setPlaybackError(null);
  }, []);

  // Try to find an alternative track from official channels
  const findAlternativeTrack = useCallback(async (track: Track): Promise<string | null> => {
    try {
      const { data, error } = await supabase.functions.invoke('find-alternative-track', {
        body: {
          title: track.title,
          artist: track.artist,
          failedYoutubeId: track.youtubeId,
        },
      });
      
      if (error || !data?.alternative) {
        return null;
      }
      
      return data.alternative.videoId;
    } catch {
      return null;
    }
  }, []);

  // Called when there's a playback error - try to find alternative first
  const onPlaybackError = useCallback(async (error: string) => {
    if (playbackTimeoutRef.current) {
      clearTimeout(playbackTimeoutRef.current);
      playbackTimeoutRef.current = null;
    }
    
    // Try to find an alternative from official channels
    if (currentTrack) {
      setPlaybackError("Finding alternative...");
      const alternativeId = await findAlternativeTrack(currentTrack);
      
      if (alternativeId) {
        // Update the current track with the new YouTube ID
        setCurrentTrack({
          ...currentTrack,
          youtubeId: alternativeId,
        });
        setPlaybackError(null);
        hasPlaybackStartedRef.current = false;
        return;
      }
    }
    
    // No alternative found, skip
    setPlaybackError(`Skipping: ${error}`);
    setTimeout(() => {
      skipTrack();
    }, 1800);
  }, [skipTrack, currentTrack, findAlternativeTrack]);

  // Set up playback timeout when track changes
  useEffect(() => {
    if (!currentTrack || !isPlaying) return;
    
    hasPlaybackStartedRef.current = false;
    
    // Clear any existing timeout
    if (playbackTimeoutRef.current) {
      clearTimeout(playbackTimeoutRef.current);
    }
    
    // Set 5 second timeout for playback to start
    playbackTimeoutRef.current = window.setTimeout(async () => {
      if (!hasPlaybackStartedRef.current) {
        // Try to find an alternative first
        setPlaybackError("Finding alternative...");
        const alternativeId = await findAlternativeTrack(currentTrack);
        
        if (alternativeId) {
          setCurrentTrack({
            ...currentTrack,
            youtubeId: alternativeId,
          });
          setPlaybackError(null);
          hasPlaybackStartedRef.current = false;
          return;
        }
        
        // No alternative, skip
        setPlaybackError("Skipping: No audio available");
        setTimeout(() => {
          skipTrack();
        }, 1800);
      }
    }, 5000);
    
    return () => {
      if (playbackTimeoutRef.current) {
        clearTimeout(playbackTimeoutRef.current);
      }
    };
  }, [currentTrack?.id, isPlaying, skipTrack, findAlternativeTrack]);

  return {
    currentTrack,
    queue,
    isPlaying,
    progress,
    duration,
    seekToTime,
    playbackError,
    togglePlayPause,
    skipTrack,
    previousTrack,
    handleProgress,
    handleEnded,
    seekTo,
    onSeekComplete,
    onPlaybackStart,
    onPlaybackError,
  };
};
