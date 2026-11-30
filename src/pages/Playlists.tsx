import { useState, useCallback, lazy, Suspense } from "react";
import { ArrowLeft, Loader2, User, ListMusic, Link, Trash2, Play, MoreVertical, Pencil, Share2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import AuthModal from "@/components/AuthModal";
import UserMenu from "@/components/UserMenu";
import PlayInRoomModal from "@/components/PlayInRoomModal";
import EditPlaylistModal from "@/components/EditPlaylistModal";
import SharePlaylistModal from "@/components/SharePlaylistModal";
import FooterCredit from "@/components/FooterCredit";
import { useAuth } from "@/hooks/useAuth";
import { usePlaylistManager, UserPlaylist } from "@/hooks/usePlaylistManager";
import { Track } from "@/types/room";
import { toast } from "sonner";

const SortableTrackList = lazy(() => import("@/components/SortableTrackList"));
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

const Playlists = () => {
  const navigate = useNavigate();
  const { user, profile, isLoading: isAuthLoading, signUp, signIn, signOut, updateProfile } = useAuth();
  const { userPlaylists, isLoading, deletePlaylist, getPlaylistTracks, updatePlaylist, reorderPlaylistTracks, removeTrackFromPlaylist } = usePlaylistManager();
  
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [expandedPlaylistId, setExpandedPlaylistId] = useState<string | null>(null);
  const [playlistTracks, setPlaylistTracks] = useState<Record<string, Track[]>>({});
  const [loadingTracks, setLoadingTracks] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [playInRoomPlaylist, setPlayInRoomPlaylist] = useState<{ name: string; tracks: Track[] } | null>(null);
  const [editingPlaylist, setEditingPlaylist] = useState<UserPlaylist | null>(null);
  const [sharingPlaylist, setSharingPlaylist] = useState<UserPlaylist | null>(null);

  const handleExpandPlaylist = useCallback(async (playlistId: string) => {
    if (expandedPlaylistId === playlistId) {
      setExpandedPlaylistId(null);
      return;
    }

    setExpandedPlaylistId(playlistId);
    
    if (!playlistTracks[playlistId]) {
      setLoadingTracks(playlistId);
      const tracks = await getPlaylistTracks(playlistId);
      setPlaylistTracks((prev) => ({ ...prev, [playlistId]: tracks }));
      setLoadingTracks(null);
    }
  }, [expandedPlaylistId, playlistTracks, getPlaylistTracks]);

  const handleCopyYouTubeUrls = useCallback((tracks: Track[]) => {
    const urls = tracks
      .filter((track) => track.youtubeId)
      .map((track) => `https://youtube.com/watch?v=${track.youtubeId}`);

    if (urls.length === 0) {
      toast.error("No YouTube URLs to copy");
      return;
    }

    navigator.clipboard.writeText(urls.join("\n")).then(
      () => toast.success(`Copied ${urls.length} YouTube URL${urls.length !== 1 ? "s" : ""}`),
      () => toast.error("Failed to copy URLs")
    );
  }, []);

  const handleDeletePlaylist = useCallback(async () => {
    if (!deleteConfirmId) return;
    await deletePlaylist(deleteConfirmId);
    setDeleteConfirmId(null);
    if (expandedPlaylistId === deleteConfirmId) {
      setExpandedPlaylistId(null);
    }
  }, [deleteConfirmId, deletePlaylist, expandedPlaylistId]);

  const handlePlayInRoom = useCallback(async (playlist: UserPlaylist) => {
    // Ensure tracks are loaded
    let tracks = playlistTracks[playlist.id];
    if (!tracks) {
      tracks = await getPlaylistTracks(playlist.id);
      setPlaylistTracks((prev) => ({ ...prev, [playlist.id]: tracks }));
    }
    
    if (tracks.length === 0) {
      toast.error("Playlist has no tracks");
      return;
    }
    
    setPlayInRoomPlaylist({ name: playlist.name, tracks });
  }, [playlistTracks, getPlaylistTracks]);

  const handleEditPlaylist = useCallback(async (id: string, updates: { name?: string; description?: string }) => {
    await updatePlaylist(id, updates);
    toast.success("Playlist updated");
  }, [updatePlaylist]);

  const handleReorderTracks = useCallback((playlistId: string, newTracks: Track[]) => {
    // Update local state immediately for responsive UI
    setPlaylistTracks((prev) => ({ ...prev, [playlistId]: newTracks }));
    // Persist to database
    reorderPlaylistTracks(playlistId, newTracks.map((t) => t.id));
  }, [reorderPlaylistTracks]);

  const handleTogglePublic = useCallback(async (playlistId: string, isPublic: boolean) => {
    await updatePlaylist(playlistId, { is_public: isPublic });
    // Update the sharing playlist state if it's currently open
    if (sharingPlaylist?.id === playlistId) {
      setSharingPlaylist((prev) => prev ? { ...prev, is_public: isPublic } : null);
    }
  }, [updatePlaylist, sharingPlaylist]);

  const restoreTrackToPlaylist = useCallback(async (playlistId: string, track: Track, position: number) => {
    const { supabase } = await import("@/integrations/supabase/client");
    const currentTracks = playlistTracks[playlistId] || [];
    
    // Insert track back at original position
    await supabase
      .from("user_playlist_tracks")
      .insert({
        id: track.id,
        playlist_id: playlistId,
        title: track.title,
        artist: track.artist,
        album: track.album || null,
        duration: track.duration,
        youtube_id: track.youtubeId || null,
        thumbnail_url: track.thumbnailUrl || null,
        channel_title: track.channelTitle || null,
        position: position,
      });

    // Update positions for all tracks at or after the restored position
    const tracksToUpdate = currentTracks.filter((_, idx) => idx >= position);
    for (let i = 0; i < tracksToUpdate.length; i++) {
      await supabase
        .from("user_playlist_tracks")
        .update({ position: position + 1 + i })
        .eq("id", tracksToUpdate[i].id);
    }

    // Update track count
    await supabase
      .from("user_playlists")
      .update({ track_count: currentTracks.length + 1 })
      .eq("id", playlistId);
  }, [playlistTracks]);

  const handleRemoveTrack = useCallback(async (playlistId: string, trackId: string) => {
    const currentTracks = playlistTracks[playlistId] || [];
    const trackIndex = currentTracks.findIndex((t) => t.id === trackId);
    const removedTrack = currentTracks[trackIndex];
    
    if (!removedTrack) return;

    // Update local state immediately
    setPlaylistTracks((prev) => ({
      ...prev,
      [playlistId]: (prev[playlistId] || []).filter((t) => t.id !== trackId),
    }));
    
    // Persist to database
    await removeTrackFromPlaylist(playlistId, trackId);

    // Show toast with undo option
    toast("Track removed", {
      description: `"${removedTrack.title}" was removed`,
      action: {
        label: "Undo",
        onClick: async () => {
          // Restore to local state at original position
          setPlaylistTracks((prev) => {
            const tracks = [...(prev[playlistId] || [])];
            tracks.splice(trackIndex, 0, removedTrack);
            return { ...prev, [playlistId]: tracks };
          });
          // Re-add to database
          await restoreTrackToPlaylist(playlistId, removedTrack, trackIndex);
          toast.success("Track restored");
        },
      },
      duration: 5000,
    });
  }, [playlistTracks, removeTrackFromPlaylist, restoreTrackToPlaylist]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const formatTotalDuration = (tracks: Track[]) => {
    const totalSeconds = tracks.reduce((sum, t) => sum + t.duration, 0);
    const hours = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins} min`;
  };

  return (
    <div className="h-[100dvh] bg-background flex flex-col overflow-hidden">
      {/* Header */}
      <header className="flex-shrink-0 px-4 sm:px-8 py-4 sm:py-5 border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 sm:gap-6">
          <button
            onClick={() => navigate("/my-rooms")}
            className="text-link flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-caption hidden sm:inline">My Rooms</span>
          </button>
          <span className="font-label text-muted-foreground hidden sm:inline">Playlists</span>
        </div>

        <div className="flex items-center gap-1 sm:gap-3">
          {isAuthLoading ? (
            <div className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center">
              <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />
            </div>
          ) : user ? (
            <UserMenu
              profile={profile}
              email={user.email}
              userId={user.id}
              onSignOut={signOut}
              onViewRooms={() => navigate("/my-rooms")}
              onProfileUpdate={updateProfile}
            />
          ) : (
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="btn-outline text-xs sm:text-sm px-2 sm:px-3"
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}
        </div>
      </header>

      {/* Content - scrollable area */}
      <main className="flex-1 overflow-y-auto">
        <div className="px-4 sm:px-8 py-6 sm:py-8">
          {/* Page title */}
          <div className="mb-6 sm:mb-8">
            <h1 className="font-serif text-heading text-foreground mb-1">My Playlists</h1>
            <p className="text-caption text-muted-foreground">
              Saved playlists from your listening sessions
            </p>
          </div>

          {/* Divider */}
          <hr className="rule mb-6 sm:mb-8" />

          {/* Not signed in state */}
          {!isAuthLoading && !user ? (
            <div className="text-center py-12 sm:py-20 border border-border bg-card/50">
              <User className="w-8 h-8 text-muted-foreground mx-auto mb-4" />
              <p className="text-caption text-muted-foreground mb-3">Sign in to see your playlists</p>
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="btn-outline text-xs"
              >
                Sign In
              </button>
            </div>
          ) : isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
            </div>
          ) : userPlaylists.length === 0 ? (
            <div className="text-center py-12 sm:py-20 border border-border bg-card/50">
              <ListMusic className="w-8 h-8 text-muted-foreground mx-auto mb-4" />
              <p className="text-caption text-muted-foreground mb-3">No playlists saved yet</p>
              <p className="text-caption text-muted-foreground/70">
                Save a playlist from the queue panel while listening to a room
              </p>
            </div>
          ) : (
            /* Playlist list */
            <div className="space-y-px bg-border">
              {userPlaylists.map((playlist) => (
                <PlaylistItem
                  key={playlist.id}
                  playlist={playlist}
                  isExpanded={expandedPlaylistId === playlist.id}
                  tracks={playlistTracks[playlist.id] || []}
                  isLoadingTracks={loadingTracks === playlist.id}
                  onToggleExpand={() => handleExpandPlaylist(playlist.id)}
                  onPlayInRoom={() => handlePlayInRoom(playlist)}
                  onCopyUrls={() => handleCopyYouTubeUrls(playlistTracks[playlist.id] || [])}
                  onEdit={() => setEditingPlaylist(playlist)}
                  onShare={() => setSharingPlaylist(playlist)}
                  onDelete={() => setDeleteConfirmId(playlist.id)}
                  onReorderTracks={(newTracks) => handleReorderTracks(playlist.id, newTracks)}
                  onRemoveTrack={(trackId) => handleRemoveTrack(playlist.id, trackId)}
                  formatDuration={formatDuration}
                  formatTotalDuration={formatTotalDuration}
                />
              ))}
            </div>
          )}

          {/* Footer Credit */}
          <FooterCredit />
        </div>
      </main>

      {/* Auth Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSignUp={signUp}
        onSignIn={signIn}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteConfirmId} onOpenChange={() => setDeleteConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete playlist?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The playlist and all its tracks will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeletePlaylist} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Edit Playlist Modal */}
      <EditPlaylistModal
        isOpen={!!editingPlaylist}
        onClose={() => setEditingPlaylist(null)}
        playlistId={editingPlaylist?.id || ""}
        initialName={editingPlaylist?.name || ""}
        initialDescription={editingPlaylist?.description || null}
        onSave={handleEditPlaylist}
      />

      {/* Share Playlist Modal */}
      <SharePlaylistModal
        isOpen={!!sharingPlaylist}
        onClose={() => setSharingPlaylist(null)}
        playlistId={sharingPlaylist?.id || ""}
        playlistName={sharingPlaylist?.name || ""}
        shortCode={sharingPlaylist?.short_code || null}
        isPublic={sharingPlaylist?.is_public || false}
        onTogglePublic={(isPublic) => handleTogglePublic(sharingPlaylist?.id || "", isPublic)}
      />

      {/* Play in Room Modal */}
      <PlayInRoomModal
        isOpen={!!playInRoomPlaylist}
        onClose={() => setPlayInRoomPlaylist(null)}
        playlistName={playInRoomPlaylist?.name || ""}
        tracks={playInRoomPlaylist?.tracks || []}
      />
    </div>
  );
};

interface PlaylistItemProps {
  playlist: UserPlaylist;
  isExpanded: boolean;
  tracks: Track[];
  isLoadingTracks: boolean;
  onToggleExpand: () => void;
  onPlayInRoom: () => void;
  onCopyUrls: () => void;
  onEdit: () => void;
  onShare: () => void;
  onDelete: () => void;
  onReorderTracks: (newTracks: Track[]) => void;
  onRemoveTrack: (trackId: string) => void;
  formatDuration: (seconds: number) => string;
  formatTotalDuration: (tracks: Track[]) => string;
}

const PlaylistItem = ({
  playlist,
  isExpanded,
  tracks,
  isLoadingTracks,
  onToggleExpand,
  onPlayInRoom,
  onCopyUrls,
  onEdit,
  onShare,
  onDelete,
  onReorderTracks,
  onRemoveTrack,
  formatDuration,
  formatTotalDuration,
}: PlaylistItemProps) => {
  return (
    <div className="bg-card">
      {/* Playlist header */}
      <div
        className="flex items-center gap-4 px-4 sm:px-6 py-4 cursor-pointer hover:bg-muted/50 transition-colors"
        onClick={onToggleExpand}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggleExpand();
          }
        }}
      >
        {/* Cover */}
        <div className="w-12 h-12 sm:w-14 sm:h-14 flex-shrink-0">
          {playlist.cover_url ? (
            <img
              src={playlist.cover_url}
              alt={playlist.name}
              className="w-full h-full object-cover rounded"
            />
          ) : (
            <div className="w-full h-full bg-muted rounded flex items-center justify-center">
              <ListMusic className="w-5 h-5 text-muted-foreground" />
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <p className="text-body text-foreground font-medium truncate">{playlist.name}</p>
          <p className="text-caption text-muted-foreground">
            {playlist.track_count} track{playlist.track_count !== 1 ? "s" : ""}
            {isExpanded && tracks.length > 0 && ` · ${formatTotalDuration(tracks)}`}
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-2 hover:bg-muted rounded transition-colors">
                <MoreVertical className="w-4 h-4 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onPlayInRoom}>
                <Play className="w-4 h-4 mr-2" />
                Play in room
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onCopyUrls} disabled={!isExpanded || tracks.length === 0}>
                <Link className="w-4 h-4 mr-2" />
                Copy YouTube URLs
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onEdit}>
                <Pencil className="w-4 h-4 mr-2" />
                Edit playlist
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onShare}>
                <Share2 className="w-4 h-4 mr-2" />
                Share playlist
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onDelete} className="text-destructive focus:text-destructive">
                <Trash2 className="w-4 h-4 mr-2" />
                Delete playlist
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Expanded tracks */}
      {isExpanded && (
        <div className="border-t border-border">
          {isLoadingTracks ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />
            </div>
          ) : tracks.length === 0 ? (
            <div className="text-center py-8 text-caption text-muted-foreground">
              No tracks in this playlist
            </div>
          ) : (
            <ScrollArea className="max-h-[300px]">
              <Suspense fallback={<div className="flex items-center justify-center py-8"><Loader2 className="w-4 h-4 text-muted-foreground animate-spin" /></div>}>
                <SortableTrackList
                  tracks={tracks}
                  onReorder={onReorderTracks}
                  onRemoveTrack={onRemoveTrack}
                  formatDuration={formatDuration}
                />
              </Suspense>
            </ScrollArea>
          )}
        </div>
      )}
    </div>
  );
};

export default Playlists;
