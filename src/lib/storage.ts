import { Track } from "@/types/room";

// Keys
const RECENT_ROOMS_KEY = "listening-room:recent-rooms";
const ROOM_PREFERENCES_KEY = "listening-room:preferences";
const ROOM_CACHE_KEY = "listening-room:cache";
const CREATED_ROOMS_KEY = "listening-room:created-rooms";

// Types
interface RecentRoom {
  id: string;
  name: string;
  mood: string;
  gradientFrom: string | null;
  gradientTo: string | null;
  visitedAt: number;
}

interface RoomPreferences {
  volume: number;
  isMuted: boolean;
  lastPosition?: number;
}

interface CachedRoom {
  id: string;
  name: string;
  mood: string;
  description: string | null;
  gradient_from: string | null;
  gradient_to: string | null;
  tracks: Track[];
  cachedAt: number;
}

const MAX_RECENT_ROOMS = 10;
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes

// ===== Recently Visited Rooms =====

export const getRecentRooms = (): RecentRoom[] => {
  try {
    const stored = localStorage.getItem(RECENT_ROOMS_KEY);
    if (!stored) return [];
    return JSON.parse(stored);
  } catch {
    return [];
  }
};

export const addRecentRoom = (room: {
  id: string;
  name: string;
  mood: string;
  gradient_from?: string | null;
  gradient_to?: string | null;
}): void => {
  try {
    const recent = getRecentRooms();
    
    // Remove if already exists
    const filtered = recent.filter((r) => r.id !== room.id);
    
    // Add to front
    const newEntry: RecentRoom = {
      id: room.id,
      name: room.name,
      mood: room.mood,
      gradientFrom: room.gradient_from || null,
      gradientTo: room.gradient_to || null,
      visitedAt: Date.now(),
    };
    
    const updated = [newEntry, ...filtered].slice(0, MAX_RECENT_ROOMS);
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(updated));
  } catch (error) {
    console.error("Failed to save recent room:", error);
  }
};

export const clearRecentRooms = (): void => {
  localStorage.removeItem(RECENT_ROOMS_KEY);
};

// ===== Room Preferences =====

const getAllPreferences = (): Record<string, RoomPreferences> => {
  try {
    const stored = localStorage.getItem(ROOM_PREFERENCES_KEY);
    if (!stored) return {};
    return JSON.parse(stored);
  } catch {
    return {};
  }
};

export const getRoomPreferences = (roomId: string): RoomPreferences => {
  const all = getAllPreferences();
  return all[roomId] || { volume: 1, isMuted: false };
};

export const setRoomPreferences = (
  roomId: string,
  prefs: Partial<RoomPreferences>
): void => {
  try {
    const all = getAllPreferences();
    all[roomId] = { ...getRoomPreferences(roomId), ...prefs };
    localStorage.setItem(ROOM_PREFERENCES_KEY, JSON.stringify(all));
  } catch (error) {
    console.error("Failed to save room preferences:", error);
  }
};

// ===== Offline Cache =====

const getAllCachedRooms = (): Record<string, CachedRoom> => {
  try {
    const stored = localStorage.getItem(ROOM_CACHE_KEY);
    if (!stored) return {};
    return JSON.parse(stored);
  } catch {
    return {};
  }
};

export const getCachedRoom = (roomId: string): CachedRoom | null => {
  const all = getAllCachedRooms();
  const cached = all[roomId];
  
  if (!cached) return null;
  
  // Check if cache is stale
  if (Date.now() - cached.cachedAt > CACHE_TTL_MS) {
    // Remove stale cache
    delete all[roomId];
    localStorage.setItem(ROOM_CACHE_KEY, JSON.stringify(all));
    return null;
  }
  
  return cached;
};

export const setCachedRoom = (
  room: {
    id: string;
    name: string;
    mood: string;
    description: string | null;
    gradient_from: string | null;
    gradient_to: string | null;
  },
  tracks: Track[]
): void => {
  try {
    const all = getAllCachedRooms();
    
    all[room.id] = {
      id: room.id,
      name: room.name,
      mood: room.mood,
      description: room.description,
      gradient_from: room.gradient_from,
      gradient_to: room.gradient_to,
      tracks,
      cachedAt: Date.now(),
    };
    
    localStorage.setItem(ROOM_CACHE_KEY, JSON.stringify(all));
  } catch (error) {
    console.error("Failed to cache room:", error);
  }
};

export const clearRoomCache = (): void => {
  localStorage.removeItem(ROOM_CACHE_KEY);
};

// ===== Created Rooms (for edit/delete permissions) =====

export const getCreatedRoomIds = (): string[] => {
  try {
    const stored = localStorage.getItem(CREATED_ROOMS_KEY);
    if (!stored) return [];
    return JSON.parse(stored);
  } catch {
    return [];
  }
};

export const addCreatedRoomId = (roomId: string): void => {
  try {
    const ids = getCreatedRoomIds();
    if (!ids.includes(roomId)) {
      ids.push(roomId);
      localStorage.setItem(CREATED_ROOMS_KEY, JSON.stringify(ids));
    }
  } catch (error) {
    console.error("Failed to save created room ID:", error);
  }
};

export const removeCreatedRoomId = (roomId: string): void => {
  try {
    const ids = getCreatedRoomIds().filter((id) => id !== roomId);
    localStorage.setItem(CREATED_ROOMS_KEY, JSON.stringify(ids));
  } catch (error) {
    console.error("Failed to remove created room ID:", error);
  }
};

export const isRoomCreatedByUser = (roomId: string): boolean => {
  return getCreatedRoomIds().includes(roomId);
};

export const removeRecentRoom = (roomId: string): void => {
  try {
    const recent = getRecentRooms().filter((r) => r.id !== roomId);
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(recent));
  } catch (error) {
    console.error("Failed to remove recent room:", error);
  }
};
