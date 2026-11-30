import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, ListMusic, Lock, Play, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import AlbumArtImage from "@/components/AlbumArtImage";
import AuthModal from "@/components/AuthModal";
import UserMenu from "@/components/UserMenu";
import PlayInRoomModal from "@/components/PlayInRoomModal";
import { useAuth } from "@/hooks/useAuth";
import { Track } from "@/types/room";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";

interface PublicPlaylistData {
  id: string;
  name: string;
  description: string | null;
  cover_url: string | null;
  track_count: number;
  is_public: boolean;
}

const PublicPlaylist = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile, isLoading: isAuthLoading, signUp, signIn, signOut, updateProfile } = useAuth();

  const [playlist, setPlaylist] = useState<PublicPlaylistData | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [showPlayInRoom, setShowPlayInRoom] = useState(false);

  useEffect(() => {
    const fetchPlaylist = async () => {
      if (!id) return;

      setIsLoading(true);
      setError(null);

      try {
        // Fetch playlist
        const { data: playlistData, error: playlistError } = await supabase
          .from("user_playlists")
          .select("*")
          .eq("id", id)
          .single();

        if (playlistError) {
          if (playlistError.code === "PGRST116") {
            setError("Playlist not found");
          } else {
            setError("Failed to load playlist");
          }
          return;
        }

        if (!playlistData.is_public) {
          setError("This playlist is private");
          return;
        }

        setPlaylist(playlistData);

        // Fetch tracks
        const { data: tracksData, error: tracksError } = await supabase
          .from("user_playlist_tracks")
          .select("*")
          .eq("playlist_id", id)
          .order("position", { ascending: true });

        if (tracksError) {
          console.error("Error loading tracks:", tracksError);
        } else {
          setTracks(
            (tracksData || []).map((t) => ({
              id: t.id,
              title: t.title,
              artist: t.artist,
              album: t.album || undefined,
              duration: t.duration,
              youtubeId: t.youtube_id || undefined,
              thumbnailUrl: t.thumbnail_url || undefined,
              channelTitle: t.channel_title || undefined,
            }))
          );
        }
      } catch (err) {
        console.error("Error fetching playlist:", err);
        setError("Something went wrong");
      } finally {
        setIsLoading(false);
      }
    };

    fetchPlaylist();
  }, [id]);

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

  const handlePlayInRoom = () => {
    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }
    setShowPlayInRoom(true);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="flex-shrink-0 px-4 sm:px-8 py-4 sm:py-5 border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 sm:gap-6">
          <button
            onClick={() => navigate("/")}
            className="text-link flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-caption hidden sm:inline">Home</span>
          </button>
          <span className="font-label text-muted-foreground hidden sm:inline">Shared Playlist</span>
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

      {/* Content */}
      <main className="flex-1 overflow-y-auto">
        <div className="px-4 sm:px-8 py-6 sm:py-8 max-w-4xl mx-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-6 h-6 text-muted-foreground animate-spin" />
            </div>
          ) : error ? (
            <div className="text-center py-20 border border-border bg-card/50 rounded-lg">
              {error === "This playlist is private" ? (
                <Lock className="w-10 h-10 text-muted-foreground mx-auto mb-4" />
              ) : (
                <ListMusic className="w-10 h-10 text-muted-foreground mx-auto mb-4" />
              )}
              <p className="text-body text-foreground mb-2">{error}</p>
              <p className="text-caption text-muted-foreground">
                {error === "This playlist is private"
                  ? "The owner has made this playlist private"
                  : "The playlist you're looking for doesn't exist"}
              </p>
            </div>
          ) : playlist ? (
            <>
              {/* Playlist header */}
              <div className="flex flex-col sm:flex-row gap-6 mb-8">
                <div className="w-32 h-32 sm:w-40 sm:h-40 flex-shrink-0 mx-auto sm:mx-0">
                  {playlist.cover_url ? (
                    <img
                      src={playlist.cover_url}
                      alt={playlist.name}
                      className="w-full h-full object-cover rounded-lg shadow-lg"
                    />
                  ) : (
                    <div className="w-full h-full bg-muted rounded-lg flex items-center justify-center">
                      <ListMusic className="w-12 h-12 text-muted-foreground" />
                    </div>
                  )}
                </div>

                <div className="flex-1 text-center sm:text-left">
                  <p className="text-caption text-muted-foreground uppercase tracking-wider mb-1">
                    Shared Playlist
                  </p>
                  <h1 className="font-serif text-heading text-foreground mb-2">
                    {playlist.name}
                  </h1>
                  {playlist.description && (
                    <p className="text-body text-muted-foreground mb-3">
                      {playlist.description}
                    </p>
                  )}
                  <p className="text-caption text-muted-foreground mb-4">
                    {playlist.track_count} track{playlist.track_count !== 1 ? "s" : ""}
                    {tracks.length > 0 && ` · ${formatTotalDuration(tracks)}`}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    <Button onClick={handlePlayInRoom} className="gap-2">
                      <Play className="w-4 h-4" />
                      Play in Room
                    </Button>
                  </div>
                </div>
              </div>

              {/* Divider */}
              <hr className="rule mb-6" />

              {/* Track list */}
              {tracks.length === 0 ? (
                <div className="text-center py-12 text-caption text-muted-foreground">
                  This playlist has no tracks
                </div>
              ) : (
                <ScrollArea className="max-h-[500px]">
                  <div className="space-y-px bg-border rounded-lg overflow-hidden">
                    {tracks.map((track, index) => (
                      <div
                        key={track.id}
                        className="flex items-center gap-3 px-4 py-3 bg-card hover:bg-muted/30 transition-colors"
                      >
                        <span className="text-caption text-muted-foreground w-6 text-center tabular-nums">
                          {index + 1}
                        </span>
                        <AlbumArtImage
                          src={track.thumbnailUrl}
                          alt={track.title}
                          artist={track.artist}
                          title={track.title}
                          size="sm"
                          className="border border-border"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-body text-foreground truncate">{track.title}</p>
                          <p className="text-caption text-muted-foreground truncate">
                            {track.artist}
                          </p>
                        </div>
                        <span className="text-caption text-muted-foreground tabular-nums">
                          {formatDuration(track.duration)}
                        </span>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </>
          ) : null}
        </div>
      </main>

      {/* Auth Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSignUp={signUp}
        onSignIn={signIn}
      />

      {/* Play in Room Modal */}
      <PlayInRoomModal
        isOpen={showPlayInRoom}
        onClose={() => setShowPlayInRoom(false)}
        playlistName={playlist?.name || ""}
        tracks={tracks}
      />
    </div>
  );
};

export default PublicPlaylist;
