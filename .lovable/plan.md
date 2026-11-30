# Queue Improvements: Archive, Looping, and Playlist Management

## Status: ✅ IMPLEMENTED

All core features have been implemented:

1. ✅ **Archive played songs** - Tracks move to `playedTracks` when skipping forward
2. ✅ **Repeat/Loop behavior** - When queue empties with repeat "all" on, restarts from archived songs
3. ✅ **Save as Playlist** - Users can save current session as a reusable playlist
4. ✅ **Database tables** - `user_playlists` and `user_playlist_tracks` created with RLS

---

## Completed Changes

### Database
- Created `user_playlists` table with RLS policies
- Created `user_playlist_tracks` table with RLS policies
- Added indexes for performance

### GlobalPlayerContext.tsx
- Added `playedTracks` state (replaces `history`)
- Added `repeatMode` state
- Updated `skipTrack` to archive tracks and handle repeat all looping
- Updated `previousTrack` to restore from played tracks
- Added `playFromQueue` and `playFromHistory` functions
- Updated `handleEnded` to support repeat one mode

### useRoomPlayer.ts
- Updated history to append chronologically (not prepend)
- Fixed `skipTrack` to handle repeat all looping from history
- Fixed `previousTrack` to get last item from history
- Simplified `handleEnded` to delegate to `skipTrack`

### New Files
- `src/hooks/usePlaylistManager.ts` - CRUD operations for user playlists
- `src/components/SavePlaylistModal.tsx` - Modal for saving playlists

### Updated Components
- `QueuePanel.tsx` - Added save playlist button and props for playedTracks
- `FlipCard.tsx` - Added save playlist button

---

## How It Works

### Skip Forward Flow
```
[User skips] → currentTrack appends to playedTracks[] → next track becomes current
```

### Repeat All Loop
```
[Queue empties + repeat=all] → playedTracks restored to queue → playedTracks cleared → continue
```

### Save Playlist
```
[User clicks save] → Modal opens → Select tracks to include → Saves to user_playlists
```

---

## Future Enhancements
- Add "My Playlists" page to browse saved playlists
- Add "Play Playlist" to load saved playlists into room queue
- Add playlist editing (rename, reorder tracks, delete tracks)
- Add public playlist sharing
