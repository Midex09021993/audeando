export interface TrackCredits {
  writers?: string[];
  producers?: string[];
  label?: string;
  featuredArtists?: string[];
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration: number; // in seconds
  albumArt?: string;
  youtubeId?: string; // YouTube video ID for playback
  thumbnailUrl?: string;
  channelTitle?: string;
  isOfficial?: boolean;
  isExplicit?: boolean; // Track contains explicit content
  year?: number;
  genre?: string;
  mood?: string;
  linerNotes?: string;
  credits?: TrackCredits;
}

export interface ChatMessage {
  id: string;
  text: string;
  timestamp: Date;
  userId?: string;
}

export interface Room {
  id: string;
  name: string;
  mood: string;
  description: string;
  currentTrack?: Track;
  queue: Track[];
  listeners: number;
  gradientFrom: string;
  gradientTo: string;
}

// Mock data for MVP
export const mockTracks: Track[] = [
  {
    id: "1",
    title: "Yumeji's Theme",
    artist: "Shigeru Umebayashi",
    album: "In the Mood for Love OST",
    duration: 234,
  },
  {
    id: "2",
    title: "Quizás, Quizás, Quizás",
    artist: "Nat King Cole",
    album: "Singles Collection",
    duration: 187,
  },
  {
    id: "3",
    title: "Aquellos Ojos Verdes",
    artist: "Nat King Cole",
    album: "Singles Collection",
    duration: 195,
  },
  {
    id: "4",
    title: "Te Quiero Dijiste",
    artist: "Nat King Cole",
    album: "Singles Collection",
    duration: 178,
  },
  {
    id: "5",
    title: "Angkor Wat Theme",
    artist: "Michael Galasso",
    album: "In the Mood for Love OST",
    duration: 312,
  },
];

export const mockMessages: ChatMessage[] = [
  {
    id: "1",
    text: "this track always gets me",
    timestamp: new Date(Date.now() - 120000),
  },
  {
    id: "2", 
    text: "feels like rain outside",
    timestamp: new Date(Date.now() - 60000),
  },
  {
    id: "3",
    text: "perfect for tonight",
    timestamp: new Date(),
  },
];

// Mock rooms data
export const mockRooms: Room[] = [
  {
    id: "1",
    name: "Alt R&B",
    mood: "Smooth",
    description: "Experimental soul and future R&B vibes",
    currentTrack: mockTracks[0],
    queue: mockTracks.slice(1),
    listeners: 12,
    gradientFrom: "hsl(280 40% 22%)",
    gradientTo: "hsl(320 35% 16%)",
  },
  {
    id: "2",
    name: "Golden Hour",
    mood: "Nostalgic",
    description: "Warm amber light through old windows",
    currentTrack: mockTracks[1],
    queue: mockTracks.slice(2),
    listeners: 8,
    gradientFrom: "hsl(35 85% 25%)",
    gradientTo: "hsl(25 60% 18%)",
  },
  {
    id: "3",
    name: "Quiet Streets",
    mood: "Contemplative",
    description: "Rain on empty sidewalks at 2am",
    currentTrack: mockTracks[2],
    queue: mockTracks.slice(3),
    listeners: 5,
    gradientFrom: "hsl(160 20% 18%)",
    gradientTo: "hsl(200 15% 12%)",
  },
  {
    id: "4",
    name: "Vinyl & Smoke",
    mood: "Intimate",
    description: "Jazz bars and whispered conversations",
    currentTrack: mockTracks[3],
    queue: [mockTracks[4]],
    listeners: 19,
    gradientFrom: "hsl(20 50% 22%)",
    gradientTo: "hsl(10 40% 15%)",
  },
  {
    id: "5",
    name: "Distant Memory",
    mood: "Wistful",
    description: "Letters never sent, songs half-remembered",
    currentTrack: mockTracks[4],
    queue: mockTracks.slice(0, 2),
    listeners: 3,
    gradientFrom: "hsl(280 20% 20%)",
    gradientTo: "hsl(320 15% 15%)",
  },
];
