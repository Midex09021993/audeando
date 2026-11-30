import { useState, useEffect, useRef, useCallback } from "react";
import { AlertTriangle, Mic } from "lucide-react";
import { ListMusic, LogOut, Volume2, VolumeX, MoreHorizontal, Loader2, Play, Pause, SkipForward, SkipBack, MessageCircle, Share2, Lock, Pencil, Check, X, Repeat, Repeat1, Shuffle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { useParams, useNavigate } from "react-router-dom";
import QueuePanel from "@/components/QueuePanel";
import ChatPanel from "@/components/ChatPanel";
import ChatColumn from "@/components/ChatColumn";
import FlipCard from "@/components/FlipCard";
import ShareRoomModal from "@/components/ShareRoomModal";
import ClaimRoomBanner from "@/components/ClaimRoomBanner";
import ExplicitBadge from "@/components/ExplicitBadge";
import AlbumArtImage from "@/components/AlbumArtImage";
import VoiceChatPanel from "@/components/VoiceChatPanel";
import { useRoomPlayer, RepeatMode } from "@/hooks/useRoomPlayer";
import { useRoomData } from "@/hooks/useRoomData";
import { useRoomPresence } from "@/hooks/useRoomPresence";
import { useVoiceChat } from "@/hooks/useVoiceChat";
import { useIsMobile } from "@/hooks/use-mobile";
import { getRoomPreferences, setRoomPreferences, isRoomCreatedByUser } from "@/lib/storage";
import { useGlobalPlayer } from "@/contexts/GlobalPlayerContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const Room = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { user } = useAuth();
  
  const effectiveRoomId = roomId || "11111111-1111-1111-1111-111111111111";
  
  // Global player context for persistent playback
  const globalPlayer = useGlobalPlayer();
  
  const { room, isLoading: isRoomLoading, error: roomError, updateRoomName, refreshRoom } = useRoomData(effectiveRoomId);
  const { listenerCount, listeners } = useRoomPresence(effectiveRoomId);
  
  // Voice chat volume control
  const [voiceMusicVolume, setVoiceMusicVolume] = useState(0.3); // Ducked volume during voice chat
  const [isVoiceDucked, setIsVoiceDucked] = useState(false);
  
  // Get user profile for voice chat
  const [userDisplayName, setUserDisplayName] = useState("Listener");
  useEffect(() => {
    if (user) {
      supabase
        .from("profiles")
        .select("display_name")
        .eq("user_id", user.id)
        .single()
        .then(({ data }) => {
          if (data?.display_name) setUserDisplayName(data.display_name);
        });
    }
  }, [user]);
  
  const handleMusicDuck = useCallback(() => {
    setIsVoiceDucked(true);
    globalPlayer.setVolume(voiceMusicVolume);
  }, [voiceMusicVolume, globalPlayer]);
  
  const handleMusicRestore = useCallback(() => {
    setIsVoiceDucked(false);
    globalPlayer.setVolume(1);
  }, [globalPlayer]);
  
  const voiceChat = useVoiceChat({
    roomId: effectiveRoomId,
    userId: user?.id || null,
    displayName: userDisplayName,
    onMusicDuck: handleMusicDuck,
    onMusicRestore: handleMusicRestore,
  });
  
  // Update music volume when slider changes during voice chat
  useEffect(() => {
    if (isVoiceDucked) {
      globalPlayer.setVolume(voiceMusicVolume);
    }
  }, [voiceMusicVolume, isVoiceDucked, globalPlayer]);
  
  // Check if current user is room owner
  const isRoomOwner = room && (
    (user && room.created_by === user.id) || 
    isRoomCreatedByUser(room.id)
  );
  
  const handleToggleVoiceChat = async () => {
    if (!room || !isRoomOwner) return;
    
    try {
      const { error } = await supabase
        .from("rooms")
        .update({ voice_chat_enabled: !voiceChat.isEnabled })
        .eq("id", room.id);
      
      if (error) throw error;
      toast.success(voiceChat.isEnabled ? "Voice chat disabled" : "Voice chat enabled");
    } catch (error) {
      console.error("Error toggling voice chat:", error);
      toast.error("Failed to update voice chat setting");
    }
  };
  
  // Use local room player for room-specific features (shuffle, repeat, etc.)
  const localPlayer = useRoomPlayer(effectiveRoomId);
  
  // Sync global player with this room on mount
  useEffect(() => {
    globalPlayer.enterRoom(effectiveRoomId);
  }, [effectiveRoomId]);
  
  // Use global player state for playback, but local for room-specific features
  const currentTrack = globalPlayer.currentTrack;
  const queue = localPlayer.queue;
  const history = localPlayer.history;
  const isPlaying = globalPlayer.isPlaying;
  const progress = globalPlayer.progress;
  const playbackDuration = globalPlayer.duration;
  const seekToTime = globalPlayer.seekToTime;
  
  // Local player features
  const { 
    isLoading: isTracksLoading,
    autoPlay,
    setAutoPlay,
    repeatMode,
    setRepeatMode,
    isShuffled,
    toggleShuffle,
    playFromQueue,
    playFromHistory,
  } = localPlayer;
  
  // Use global player for playback controls
  const togglePlayPause = globalPlayer.togglePlayPause;
  const skipTrack = globalPlayer.skipTrack;
  const previousTrack = globalPlayer.previousTrack;
  const addToQueue = globalPlayer.addToQueue;
  const seekTo = globalPlayer.seekTo;

  const cycleRepeatMode = () => {
    if (repeatMode === "off") setRepeatMode("all");
    else if (repeatMode === "all") setRepeatMode("one");
    else setRepeatMode("off");
  };

  const getRepeatIcon = () => {
    if (repeatMode === "one") return <Repeat1 className="w-4 h-4" />;
    return <Repeat className="w-4 h-4" />;
  };

  const getRepeatTitle = () => {
    if (repeatMode === "off") return "Repeat off";
    if (repeatMode === "all") return "Repeat all";
    return "Repeat one";
  };
  
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showRoomOptions, setShowRoomOptions] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [shareCode, setShareCode] = useState<string>("");

  const savedPrefs = getRoomPreferences(effectiveRoomId);
  // Start muted to allow autoplay, unless user previously unmuted in this room
  const [isMuted, setIsMutedLocal] = useState(savedPrefs.isMuted ?? true);
  const [hasUserInteracted, setHasUserInteracted] = useState(savedPrefs.isMuted === false);
  
  // Sync mute state with global player
  useEffect(() => {
    globalPlayer.setIsMuted(isMuted);
  }, [isMuted]);
  
  const setIsMuted = (muted: boolean) => {
    setIsMutedLocal(muted);
    setHasUserInteracted(true);
    globalPlayer.setIsMuted(muted);
  };
  
  // Inline editing state
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState("");
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Check if current user can edit room name
  const canEditName = room && (
    (user && room.created_by === user.id) || 
    isRoomCreatedByUser(room.id)
  );

  // Check if current user can add tracks (collaboration)
  const canAddTracks = room && (
    room.allows_collaboration !== false ||
    (user && room.created_by === user.id) || 
    isRoomCreatedByUser(room.id)
  );

  // Track if explicit disclaimer was acknowledged this session
  const [explicitAcknowledged, setExplicitAcknowledged] = useState(false);

  useEffect(() => {
    setRoomPreferences(effectiveRoomId, { isMuted });
  }, [isMuted, effectiveRoomId]);

  // Set share code when room loads
  useEffect(() => {
    if (room?.share_code) {
      setShareCode(room.share_code);
    }
  }, [room?.share_code]);

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  // Check if current user can share (creator of the room)
  const canShare = room && (isRoomCreatedByUser(room.id) || room.is_public === false);

  const handleLeaveRoom = () => {
    navigate("/browse");
  };

  const handleFlip = () => {
    setIsFlipped((prev) => !prev);
  };

  const handleStartEditName = () => {
    if (room) {
      setEditedName(room.name);
      setIsEditingName(true);
      setTimeout(() => nameInputRef.current?.focus(), 0);
    }
  };

  const handleSaveName = async () => {
    if (editedName.trim() && editedName !== room?.name) {
      const success = await updateRoomName(editedName);
      if (success) {
        setIsEditingName(false);
      }
    } else {
      setIsEditingName(false);
    }
  };

  const handleCancelEditName = () => {
    setIsEditingName(false);
    setEditedName("");
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Loading state
  if (isRoomLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
      </div>
    );
  }

  // Error state
  if (roomError || !room) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center max-w-md p-8">
          <h2 className="font-serif text-heading text-foreground mb-2">Room not found</h2>
          <p className="text-caption text-muted-foreground mb-6">This room doesn't exist or has been removed.</p>
          <button
            onClick={() => navigate("/browse")}
            className="btn-outline"
          >
            Browse Rooms
          </button>
        </div>
      </div>
    );
  }

  // Show explicit disclaimer modal if room allows explicit and not acknowledged
  if (room.allows_explicit && !explicitAcknowledged) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="max-w-md w-full border border-border bg-card p-8 text-center">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-primary" />
          </div>
          <h2 className="font-serif text-heading text-foreground mb-2">Explicit Content</h2>
          <p className="text-caption text-muted-foreground mb-6">
            This room may contain explicit lyrics, mature themes, or adult content. 
            You must be 18 years or older to continue.
          </p>
          <div className="flex flex-col gap-3">
            <button
              onClick={() => setExplicitAcknowledged(true)}
              className="btn-outline w-full justify-center"
            >
              I understand, continue
            </button>
            <button
              onClick={() => navigate("/browse")}
              className="text-link text-caption text-muted-foreground"
            >
              Go back
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Show unmute prompt if playing but still muted and no interaction yet
  const showUnmutePrompt = isPlaying && isMuted && !hasUserInteracted;

  return (
    <div className="h-[100dvh] bg-background flex flex-col overflow-hidden relative">
      {/* YouTube Player is now global - rendered in App.tsx */}
      
      {/* Unmute prompt overlay */}
      {showUnmutePrompt && (
        <button
          onClick={() => setIsMuted(false)}
          className="fixed bottom-20 lg:bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2.5 bg-foreground text-background rounded-full shadow-lg hover:bg-foreground/90 transition-all animate-pulse"
        >
          <VolumeX className="w-4 h-4" />
          <span className="text-sm font-medium">Tap to unmute</span>
        </button>
      )}

      {/* Header */}
      <header className="w-full px-5 py-5 border-b border-border flex items-start justify-between relative z-30">
        <div>
          <div className="flex items-center gap-3">
            {isEditingName ? (
              <div className="flex items-center gap-2">
                <Input
                  ref={nameInputRef}
                  value={editedName}
                  onChange={(e) => setEditedName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveName();
                    if (e.key === "Escape") handleCancelEditName();
                  }}
                  className="font-serif text-heading text-foreground h-auto py-1 px-2 w-64"
                  maxLength={40}
                />
                <button
                  onClick={handleSaveName}
                  className="p-1 hover:bg-muted transition-instant"
                >
                  <Check className="w-4 h-4 text-muted-foreground" />
                </button>
                <button
                  onClick={handleCancelEditName}
                  className="p-1 hover:bg-muted transition-instant"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
            ) : (
              <>
                <h1 className="font-serif text-heading text-foreground">{room.name}</h1>
                {canEditName && (
                  <button
                    onClick={handleStartEditName}
                    className="p-1 hover:bg-muted transition-instant opacity-50 hover:opacity-100"
                    title="Edit room name"
                  >
                    <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
                  </button>
                )}
              </>
            )}
            {room.is_public === false && (
              <span className="font-label text-muted-foreground flex items-center gap-1">
                <Lock className="w-3 h-3" />
                Private
              </span>
            )}
            {room.allows_explicit && (
              <span className="font-label text-primary">Explicit</span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-0.5">
            {room.creator_name ? (
              <span className="text-caption text-muted-foreground">
                On the Ones and Twos: <span className="text-foreground">{room.creator_name}</span>
              </span>
            ) : (
              <span className="text-caption text-muted-foreground">{room.mood}</span>
            )}
            <span className="text-muted-foreground/30">·</span>
            <span className="text-caption text-muted-foreground">{listenerCount} listening</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Share button - visible on desktop only */}
          {canShare && room.is_public === false && !isMobile && (
            <button
              onClick={() => setIsShareModalOpen(true)}
              className="p-2 hover:bg-muted transition-instant"
              title="Share room"
            >
              <Share2 className="w-4 h-4 text-muted-foreground" />
            </button>
          )}
          
          <div className="relative">
            <button
              onClick={() => setShowRoomOptions(!showRoomOptions)}
              className="p-2 hover:bg-muted transition-instant"
            >
              <MoreHorizontal className="w-4 h-4 text-muted-foreground" />
            </button>

            {showRoomOptions && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setShowRoomOptions(false)}
                />
                <div className="absolute right-0 top-full mt-1 bg-card border border-border z-30 min-w-[160px]">
                  {/* Share option - visible on mobile only */}
                  {canShare && room.is_public === false && isMobile && (
                    <>
                      <button
                        onClick={() => {
                          setShowRoomOptions(false);
                          setIsShareModalOpen(true);
                        }}
                        className="flex items-center gap-3 px-4 py-3 text-caption text-foreground hover:bg-muted w-full transition-instant"
                      >
                        <Share2 className="w-4 h-4" />
                        Share room
                      </button>
                      <hr className="rule" />
                    </>
                  )}
                  <button
                    onClick={toggleMute}
                    className="flex items-center gap-3 px-4 py-3 text-caption text-foreground hover:bg-muted w-full transition-instant"
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    {isMuted ? "Unmute" : "Mute"}
                  </button>
                  <hr className="rule" />
                  <button
                    onClick={handleLeaveRoom}
                    className="flex items-center gap-3 px-4 py-3 text-caption text-foreground hover:bg-muted w-full transition-instant"
                  >
                    <LogOut className="w-4 h-4" />
                    Leave room
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Claim room banner for abandoned rooms */}
      <ClaimRoomBanner 
        roomId={effectiveRoomId} 
        userId={user?.id} 
        onClaimed={refreshRoom} 
      />

      {/* Main content - scrollable on mobile, two column on lg+, three column on xl+ */}
      <main className="flex-1 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden pb-0">
        {/* Left column - Flippable Album/Queue */}
        <FlipCard
          isFlipped={isFlipped}
          onFlip={handleFlip}
          currentTrack={currentTrack}
          queue={queue}
          history={history}
          onAddTrack={addToQueue}
          onSelectTrack={playFromQueue}
          onSelectFromHistory={playFromHistory}
          isPlaying={isPlaying}
          isMuted={isMuted}
          autoPlay={autoPlay}
          onAutoPlayChange={setAutoPlay}
          canAddTracks={canAddTracks}
          repeatMode={repeatMode}
          onRepeatModeChange={setRepeatMode}
        />

        {/* Middle column - Information (Liner Notes) - shown on all breakpoints */}
        <div className="w-full lg:flex-1 lg:max-w-sm xl:max-w-md border-t lg:border-t-0 lg:border-l border-border flex flex-col">
          {currentTrack ? (
            <div className="p-5 lg:p-6 xl:p-8 lg:flex-1 lg:overflow-y-auto">
              {/* Track info placard */}
              <div className="space-y-3 lg:space-y-5">
                {/* Now Playing label */}
                <h4 className="hidden lg:block">Now Playing</h4>

                {/* Title */}
                <div>
                  <h2 className="font-serif text-heading lg:text-display text-foreground leading-tight flex items-center gap-2 flex-wrap">
                    <span>{currentTrack.title}</span>
                    {currentTrack.isExplicit && <ExplicitBadge className="w-5 h-5 text-[10px]" />}
                  </h2>
                  <p className="text-body text-muted-foreground mt-2">
                    {currentTrack.artist}
                  </p>
                </div>

                {/* Divider */}
                <hr className="rule-accent" />

                {/* Metadata */}
                <div className="space-y-0">
                  {currentTrack.album && (
                    <div className="metadata-row">
                      <span className="metadata-label">Album</span>
                      <span className="metadata-value">{currentTrack.album}</span>
                    </div>
                  )}
                  {currentTrack.year && (
                    <div className="metadata-row">
                      <span className="metadata-label">Year</span>
                      <span className="metadata-value">{currentTrack.year}</span>
                    </div>
                  )}
                  {currentTrack.genre && (
                    <div className="metadata-row">
                      <span className="metadata-label">Genre</span>
                      <span className="metadata-value">{currentTrack.genre}</span>
                    </div>
                  )}
                  {currentTrack.mood && (
                    <div className="metadata-row">
                      <span className="metadata-label">Mood</span>
                      <span className="metadata-value">{currentTrack.mood}</span>
                    </div>
                  )}
                  <div className="metadata-row">
                    <span className="metadata-label">Duration</span>
                    <span className="metadata-value">{formatTime(currentTrack.duration)}</span>
                  </div>
                </div>

                {/* Liner notes */}
                {currentTrack.linerNotes && (
                  <div>
                    <h4 className="mb-3">Notes</h4>
                    <p className="text-caption text-muted-foreground leading-relaxed">
                      {currentTrack.linerNotes}
                    </p>
                  </div>
                )}

                {/* Credits */}
                {currentTrack.credits && (
                  <div className="metadata-grid">
                    {currentTrack.credits.writers && currentTrack.credits.writers.length > 0 && (
                      <div className="metadata-row">
                        <span className="metadata-label">Writers</span>
                        <span className="metadata-value">
                          {currentTrack.credits.writers.join(", ")}
                        </span>
                      </div>
                    )}
                    {currentTrack.credits.producers && currentTrack.credits.producers.length > 0 && (
                      <div className="metadata-row">
                        <span className="metadata-label">Producers</span>
                        <span className="metadata-value">
                          {currentTrack.credits.producers.join(", ")}
                        </span>
                      </div>
                    )}
                    {currentTrack.credits.featuredArtists && currentTrack.credits.featuredArtists.length > 0 && (
                      <div className="metadata-row">
                        <span className="metadata-label">Featuring</span>
                        <span className="metadata-value">
                          {currentTrack.credits.featuredArtists.join(", ")}
                        </span>
                      </div>
                    )}
                    {currentTrack.credits.label && (
                      <div className="metadata-row">
                        <span className="metadata-label">Label</span>
                        <span className="metadata-value">
                          {currentTrack.credits.label}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="hidden xl:flex flex-1 items-center justify-center p-8">
              <div className="text-center">
                <p className="text-muted-foreground mb-2">
                  {isTracksLoading ? "Loading..." : "No tracks"}
                </p>
                <p className="text-caption text-muted-foreground">
                  Click the album to open queue
                </p>
              </div>
            </div>
          )}

          {/* Playback controls - desktop only */}
          {currentTrack && (
            <div className="hidden xl:block border-t border-border p-5">
              {/* Progress bar - clickable to seek */}
              <div className="mb-4">
                <div 
                  className="h-2 bg-border relative cursor-pointer group"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const percentage = ((e.clientX - rect.left) / rect.width) * 100;
                    seekTo(Math.max(0, Math.min(100, percentage)));
                  }}
                >
                  <div 
                    className="absolute top-0 left-0 h-full bg-foreground transition-all"
                    style={{ width: `${progress}%` }}
                  />
                  {/* Hover indicator */}
                  <div className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-foreground rounded-full opacity-0 group-hover:opacity-100 transition-opacity" 
                    style={{ left: `${progress}%`, transform: `translate(-50%, -50%)` }}
                  />
                </div>
                <div className="flex justify-between mt-2">
                  <span className="text-caption text-muted-foreground">
                    {formatTime((progress / 100) * (playbackDuration || currentTrack.duration))}
                  </span>
                  <span className="text-caption text-muted-foreground">
                    {formatTime(playbackDuration || currentTrack.duration)}
                  </span>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={previousTrack}
                  className="p-2 hover:bg-muted transition-instant"
                  title="Previous track"
                >
                  <SkipBack className="w-4 h-4 text-muted-foreground" />
                </button>
                <button
                  onClick={togglePlayPause}
                  className="btn-outline px-5"
                >
                  {isPlaying ? (
                    <><Pause className="w-4 h-4" /> Pause</>
                  ) : (
                    <><Play className="w-4 h-4" /> Play</>
                  )}
                </button>
                <button
                  onClick={skipTrack}
                  className="p-2 hover:bg-muted transition-instant"
                  title="Next track"
                >
                  <SkipForward className="w-4 h-4 text-muted-foreground" />
                </button>
                <button
                  onClick={toggleShuffle}
                  className={`p-2 hover:bg-muted transition-instant ${isShuffled ? "text-foreground" : "text-muted-foreground"}`}
                  title={isShuffled ? "Shuffle on" : "Shuffle off"}
                >
                  <Shuffle className="w-4 h-4" />
                </button>
                <button
                  onClick={cycleRepeatMode}
                  className={`p-2 hover:bg-muted transition-instant ${repeatMode !== "off" ? "text-foreground" : "text-muted-foreground"}`}
                  title={getRepeatTitle()}
                >
                  {getRepeatIcon()}
                </button>
                <button
                  onClick={handleFlip}
                  className="p-2 hover:bg-muted transition-instant"
                  title="View queue"
                >
                  <ListMusic className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right column - Chat + Voice Chat (xl desktop only) */}
        <div className="hidden xl:flex h-full flex-col border-l border-border">
          <div className="flex-1 min-h-0">
            <ChatColumn onNewMessage={() => {}} />
          </div>
          
          {/* Voice Chat Panel */}
          <VoiceChatPanel
            isEnabled={voiceChat.isEnabled}
            isConnected={voiceChat.isConnected}
            isConnecting={voiceChat.isConnecting}
            isMicActive={voiceChat.isMicActive}
            peerDisplayName={voiceChat.peerDisplayName}
            listeners={listeners}
            currentUserId={user?.id || null}
            musicVolume={voiceMusicVolume}
            onMusicVolumeChange={setVoiceMusicVolume}
            onStartCall={voiceChat.startCall}
            onEndCall={voiceChat.disconnect}
            onToggleMic={voiceChat.toggleMic}
            isOwner={isRoomOwner || false}
            onToggleVoiceChat={handleToggleVoiceChat}
          />
        </div>
      </main>

      {/* Mobile/tablet player bar */}
      {currentTrack && (
        <div className="xl:hidden shrink-0 w-full border-t border-border bg-card">
          {/* Progress bar at top */}
          <div className="h-0.5 bg-muted">
            <div 
              className="h-full bg-primary transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          
          {/* Single row: album art + track info + controls */}
          <div className="flex items-center gap-3 px-4 py-3">
            <AlbumArtImage
              src={currentTrack.thumbnailUrl}
              alt={currentTrack.title}
              artist={currentTrack.artist}
              title={currentTrack.title}
              size="sm"
              className="border border-border shrink-0"
            />
            
            <div className="flex-1 min-w-0">
              <p className="text-body text-foreground truncate flex items-center gap-1.5">
                <span>{currentTrack.title}</span>
                {currentTrack.isExplicit && <ExplicitBadge />}
              </p>
              <p className="text-caption text-muted-foreground truncate">{currentTrack.artist}</p>
            </div>
            
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                onClick={previousTrack}
                className="p-2 hover:bg-muted transition-instant"
                title="Previous"
              >
                <SkipBack className="w-4 h-4 text-muted-foreground" />
              </button>
              <button
                onClick={togglePlayPause}
                className="p-2.5 bg-foreground text-background hover:bg-foreground/90 transition-instant rounded-full"
                title={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
              <button
                onClick={skipTrack}
                className="p-2 hover:bg-muted transition-instant"
                title="Next"
              >
                <SkipForward className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile/tablet bottom navigation */}
      <nav className="xl:hidden shrink-0 w-full border-t border-border bg-background px-8 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-center gap-6">
            <button
              onClick={() => setIsQueueOpen(true)}
              className="flex items-center gap-2 text-caption text-muted-foreground hover:text-foreground transition-instant"
            >
              <ListMusic className="w-4 h-4" />
              <span>Queue</span>
            </button>
            <span className="text-border">|</span>
            {voiceChat.isEnabled && (
              <>
                <button
                  onClick={() => {
                    if (voiceChat.isConnected) {
                      voiceChat.toggleMic();
                    }
                  }}
                  className={`flex items-center gap-2 text-caption transition-instant ${
                    voiceChat.isConnected 
                      ? voiceChat.isMicActive ? "text-primary" : "text-destructive"
                      : "text-muted-foreground/50"
                  }`}
                  disabled={!voiceChat.isConnected}
                >
                  <Mic className="w-4 h-4" />
                  <span>Voice</span>
                </button>
                <span className="text-border">|</span>
              </>
            )}
            <button
              onClick={() => setIsChatOpen(true)}
              className="flex items-center gap-2 text-caption text-muted-foreground hover:text-foreground transition-instant"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Chat</span>
            </button>
        </div>
      </nav>

      {/* Mobile/Tablet Panels - shown for all non-xl screens */}
      <QueuePanel
        isOpen={isQueueOpen}
        onClose={() => setIsQueueOpen(false)}
        queue={queue}
        onAddTrack={addToQueue}
        onSelectTrack={playFromQueue}
        autoPlay={autoPlay}
        onAutoPlayChange={setAutoPlay}
      />
      <ChatPanel
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        roomId={roomId || ""}
        onNewMessage={() => {}}
      />

      {/* Share Room Modal */}
      {room && shareCode && (
        <ShareRoomModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          roomId={room.id}
          roomName={room.name}
          shareCode={shareCode}
          onCodeRefresh={setShareCode}
        />
      )}
    </div>
  );
};

export default Room;
