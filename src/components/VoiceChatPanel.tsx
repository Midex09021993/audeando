import { useState } from "react";
import { Mic, MicOff, PhoneOff, Phone, Volume2, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Slider } from "@/components/ui/slider";
import type { PresenceUser } from "@/hooks/useRoomPresence";

interface VoiceChatPanelProps {
  isEnabled: boolean;
  isConnected: boolean;
  isConnecting: boolean;
  isMicActive: boolean;
  peerDisplayName: string | null;
  listeners: PresenceUser[];
  currentUserId: string | null;
  musicVolume: number;
  onMusicVolumeChange: (volume: number) => void;
  onStartCall: (userId: string) => void;
  onEndCall: () => void;
  onToggleMic: () => void;
  isOwner: boolean;
  onToggleVoiceChat?: () => void;
}

const VoiceChatPanel = ({
  isEnabled,
  isConnected,
  isConnecting,
  isMicActive,
  peerDisplayName,
  listeners,
  currentUserId,
  musicVolume,
  onMusicVolumeChange,
  onStartCall,
  onEndCall,
  onToggleMic,
  isOwner,
  onToggleVoiceChat,
}: VoiceChatPanelProps) => {
  const [isExpanded, setIsExpanded] = useState(false);

  // Filter out current user from listeners
  const otherListeners = listeners.filter((l) => l.id !== currentUserId);

  if (!isEnabled && !isOwner) {
    return null;
  }

  return (
    <div className="border-t border-border">
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-4 py-3 flex items-center justify-between hover:bg-muted/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${isConnected ? "bg-green-500" : isEnabled ? "bg-amber-500" : "bg-muted-foreground/30"}`} />
          <span className="text-sm font-medium text-foreground">
            {isConnected ? `Voice: ${peerDisplayName}` : "Voice Chat"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {isConnected && (
            <div className="flex items-center gap-1">
              {isMicActive ? (
                <Mic className="w-3.5 h-3.5 text-green-500" />
              ) : (
                <MicOff className="w-3.5 h-3.5 text-destructive" />
              )}
            </div>
          )}
          <motion.div
            animate={{ rotate: isExpanded ? 180 : 0 }}
            transition={{ duration: 0.2 }}
          >
            <svg className="w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </motion.div>
        </div>
      </button>

      {/* Expanded content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-4">
              {/* Owner toggle */}
              {isOwner && (
                <div className="flex items-center justify-between py-2 border-b border-border">
                  <span className="text-xs text-muted-foreground">Voice chat {isEnabled ? "enabled" : "disabled"}</span>
                  <button
                    onClick={onToggleVoiceChat}
                    className={`px-3 py-1 text-xs rounded-full transition-colors ${
                      isEnabled
                        ? "bg-primary/20 text-primary"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {isEnabled ? "Disable" : "Enable"}
                  </button>
                </div>
              )}

              {isEnabled && (
                <>
                  {/* Connected state */}
                  {isConnected ? (
                    <div className="space-y-4">
                      {/* Call info */}
                      <div className="flex items-center justify-between bg-muted/30 rounded-lg p-3">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                            <Phone className="w-4 h-4 text-primary" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-foreground">{peerDisplayName}</p>
                            <p className="text-xs text-muted-foreground">Connected</p>
                          </div>
                        </div>
                      </div>

                      {/* Volume control */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                            <Volume2 className="w-3.5 h-3.5" />
                            Music volume
                          </span>
                          <span className="text-xs text-muted-foreground">{Math.round(musicVolume * 100)}%</span>
                        </div>
                        <Slider
                          value={[musicVolume * 100]}
                          onValueChange={([value]) => onMusicVolumeChange(value / 100)}
                          max={100}
                          step={5}
                          className="w-full"
                        />
                      </div>

                      {/* Controls */}
                      <div className="flex gap-2">
                        <button
                          onClick={onToggleMic}
                          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg transition-colors ${
                            isMicActive
                              ? "bg-muted hover:bg-muted/80 text-foreground"
                              : "bg-destructive/20 text-destructive"
                          }`}
                        >
                          {isMicActive ? (
                            <>
                              <Mic className="w-4 h-4" />
                              <span className="text-sm">Mute</span>
                            </>
                          ) : (
                            <>
                              <MicOff className="w-4 h-4" />
                              <span className="text-sm">Unmute</span>
                            </>
                          )}
                        </button>
                        <button
                          onClick={onEndCall}
                          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-destructive/20 text-destructive hover:bg-destructive/30 transition-colors"
                        >
                          <PhoneOff className="w-4 h-4" />
                          <span className="text-sm">End</span>
                        </button>
                      </div>
                    </div>
                  ) : isConnecting ? (
                    <div className="flex items-center justify-center gap-2 py-6 text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-sm">Connecting...</span>
                    </div>
                  ) : (
                    <>
                      {/* Available listeners to call */}
                      {otherListeners.length > 0 ? (
                        <div className="space-y-2">
                          <p className="text-xs text-muted-foreground">Listeners in room</p>
                          <div className="space-y-1">
                            {otherListeners.map((listener) => (
                              <button
                                key={listener.id}
                                onClick={() => onStartCall(listener.id)}
                                className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors group"
                              >
                                <div className="flex items-center gap-2">
                                  {listener.avatarUrl ? (
                                    <img
                                      src={listener.avatarUrl}
                                      alt={listener.displayName}
                                      className="w-7 h-7 rounded-full object-cover"
                                    />
                                  ) : (
                                    <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center">
                                      <span className="text-xs font-medium text-muted-foreground">
                                        {listener.displayName.slice(0, 2).toUpperCase()}
                                      </span>
                                    </div>
                                  )}
                                  <span className="text-sm text-foreground">{listener.displayName}</span>
                                </div>
                                <Phone className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="py-4 text-center">
                          <p className="text-xs text-muted-foreground">No other listeners in room</p>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default VoiceChatPanel;
