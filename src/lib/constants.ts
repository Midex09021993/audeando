// Application constants
export const APP_BASE_URL = "https://soundindex.lovable.app";

// Share URL patterns
export const SHARE_URLS = {
  room: (code: string) => `${APP_BASE_URL}/r/${code}`,
  playlist: (code: string) => `${APP_BASE_URL}/p/${code}`,
  profile: (userId: string) => `${APP_BASE_URL}/profile/${userId}`,
} as const;
