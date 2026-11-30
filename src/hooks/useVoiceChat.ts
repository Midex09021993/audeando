import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

interface VoiceChatState {
  isEnabled: boolean;
  isConnected: boolean;
  isConnecting: boolean;
  isMicActive: boolean;
  peerId: string | null;
  peerDisplayName: string | null;
}

type VoiceSignalBase = { id: string; from_user_id: string; room_id: string };
type IncomingVoiceSignal =
  | (VoiceSignalBase & { signal_type: "offer" | "answer"; signal_data: RTCSessionDescriptionInit })
  | (VoiceSignalBase & { signal_type: "ice-candidate"; signal_data: RTCIceCandidateInit | null })
  | (VoiceSignalBase & { signal_type: "hangup"; signal_data: null });

interface UseVoiceChatOptions {
  roomId: string;
  userId: string | null;
  displayName: string;
  onMusicDuck?: () => void;
  onMusicRestore?: () => void;
}

export const useVoiceChat = ({
  roomId,
  userId,
  displayName,
  onMusicDuck,
  onMusicRestore,
}: UseVoiceChatOptions) => {
  const [state, setState] = useState<VoiceChatState>({
    isEnabled: false,
    isConnected: false,
    isConnecting: false,
    isMicActive: false,
    peerId: null,
    peerDisplayName: null,
  });

  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const signalChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // ICE servers for NAT traversal
  const iceServers = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
    ],
  };

  // Check if voice chat is enabled for the room
  useEffect(() => {
    if (!roomId) return;

    const checkEnabled = async () => {
      const { data, error } = await supabase
        .from("rooms")
        .select("voice_chat_enabled")
        .eq("id", roomId)
        .single();

      if (!error && data) {
        setState((prev) => ({ ...prev, isEnabled: data.voice_chat_enabled }));
      }
    };

    checkEnabled();

    // Subscribe to room changes
    const channel = supabase
      .channel(`room-voice-setting-${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "rooms",
          filter: `id=eq.${roomId}`,
        },
        (payload) => {
          const newData = payload.new as { voice_chat_enabled: boolean };
          setState((prev) => ({ ...prev, isEnabled: newData.voice_chat_enabled }));
          
          // If voice chat was disabled, disconnect
          if (!newData.voice_chat_enabled && state.isConnected) {
            disconnect();
            toast.info("Voice chat has been disabled by the room owner");
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId]);

  // Listen for incoming signals
  useEffect(() => {
    if (!roomId || !userId || !state.isEnabled) return;

    const channel = supabase
      .channel(`voice-signals-${roomId}-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "voice_signals",
          filter: `to_user_id=eq.${userId}`,
        },
        async (payload) => {
          const signal = payload.new as {
            id: string;
            from_user_id: string;
            signal_type: string;
            signal_data: any;
            room_id: string;
          };

          // Only process signals for this room
          if (signal.room_id !== roomId) return;

          await handleIncomingSignal(signal);

          // Clean up processed signal
          await supabase.from("voice_signals").delete().eq("id", signal.id);
        }
      )
      .subscribe();

    signalChannelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, userId, state.isEnabled]);

  const handleIncomingSignal = async (signal: {
    from_user_id: string;
    signal_type: string;
    signal_data: any;
  }) => {
    try {
      if (signal.signal_type === "offer") {
        // Someone is calling us
        if (state.isConnected || state.isConnecting) {
          // Already in a call, reject
          return;
        }

        setState((prev) => ({ ...prev, isConnecting: true, peerId: signal.from_user_id }));

        // Get user's display name
        const { data: profile } = await supabase.rpc("get_public_profile", {
          p_user_id: signal.from_user_id,
        });
        
        const peerName = profile?.[0]?.display_name || "Listener";
        setState((prev) => ({ ...prev, peerDisplayName: peerName }));

        // Set up peer connection and answer
        await setupPeerConnection();
        
        if (peerConnectionRef.current) {
          await peerConnectionRef.current.setRemoteDescription(
            new RTCSessionDescription(signal.signal_data)
          );

          const answer = await peerConnectionRef.current.createAnswer();
          await peerConnectionRef.current.setLocalDescription(answer);

          // Send answer back
          await sendSignal(signal.from_user_id, "answer", answer);
        }
      } else if (signal.signal_type === "answer") {
        // They answered our call
        if (peerConnectionRef.current) {
          await peerConnectionRef.current.setRemoteDescription(
            new RTCSessionDescription(signal.signal_data)
          );
        }
      } else if (signal.signal_type === "ice-candidate") {
        // ICE candidate
        if (peerConnectionRef.current && signal.signal_data) {
          await peerConnectionRef.current.addIceCandidate(
            new RTCIceCandidate(signal.signal_data)
          );
        }
      } else if (signal.signal_type === "hangup") {
        // Other user hung up
        disconnect();
        toast.info("Voice chat ended");
      }
    } catch (error) {
      console.error("Error handling signal:", error);
    }
  };

  const setupPeerConnection = async () => {
    try {
      // Get microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;

      // Create peer connection
      const pc = new RTCPeerConnection(iceServers);
      peerConnectionRef.current = pc;

      // Add local tracks
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      // Handle remote tracks
      pc.ontrack = (event) => {
        if (!remoteAudioRef.current) {
          remoteAudioRef.current = new Audio();
          remoteAudioRef.current.autoplay = true;
        }
        remoteAudioRef.current.srcObject = event.streams[0];
        
        // Duck music when voice is active
        onMusicDuck?.();
      };

      // Handle ICE candidates
      pc.onicecandidate = async (event) => {
        if (event.candidate && state.peerId) {
          await sendSignal(state.peerId, "ice-candidate", event.candidate.toJSON());
        }
      };

      // Handle connection state
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") {
          setState((prev) => ({ ...prev, isConnected: true, isConnecting: false, isMicActive: true }));
          toast.success(`Connected to voice chat with ${state.peerDisplayName || "listener"}`);
        } else if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
          disconnect();
        }
      };

      return pc;
    } catch (error) {
      console.error("Error setting up peer connection:", error);
      toast.error("Failed to access microphone");
      throw error;
    }
  };

  const sendSignal = async (toUserId: string, signalType: IncomingVoiceSignal["signal_type"], signalData: IncomingVoiceSignal["signal_data"]) => {
    if (!userId || !roomId) return;

    await supabase.from("voice_signals").insert({
      room_id: roomId,
      from_user_id: userId,
      to_user_id: toUserId,
      signal_type: signalType,
      signal_data: signalData as Database["public"]["Tables"]["voice_signals"]["Insert"]["signal_data"],
    });
  };

  const startCall = useCallback(
    async (targetUserId: string) => {
      if (!userId || !state.isEnabled) {
        toast.error("Voice chat is not available");
        return;
      }

      try {
        setState((prev) => ({ ...prev, isConnecting: true, peerId: targetUserId }));

        // Get target user's display name
        const { data: profile } = await supabase.rpc("get_public_profile", {
          p_user_id: targetUserId,
        });
        
        const peerName = profile?.[0]?.display_name || "Listener";
        setState((prev) => ({ ...prev, peerDisplayName: peerName }));

        await setupPeerConnection();

        if (peerConnectionRef.current) {
          const offer = await peerConnectionRef.current.createOffer();
          await peerConnectionRef.current.setLocalDescription(offer);

          // Send offer to target user
          await sendSignal(targetUserId, "offer", offer);
          
          toast.info(`Calling ${peerName}...`);
        }
      } catch (error) {
        console.error("Error starting call:", error);
        setState((prev) => ({ ...prev, isConnecting: false, peerId: null, peerDisplayName: null }));
        toast.error("Failed to start voice chat");
      }
    },
    [userId, state.isEnabled, roomId]
  );

  const disconnect = useCallback(() => {
    // Send hangup signal if connected
    if (state.peerId && userId) {
      sendSignal(state.peerId, "hangup", {});
    }

    // Stop local stream
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    // Close peer connection
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    // Stop remote audio
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
      remoteAudioRef.current = null;
    }

    // Restore music volume
    onMusicRestore?.();

    setState((prev) => ({
      ...prev,
      isConnected: false,
      isConnecting: false,
      isMicActive: false,
      peerId: null,
      peerDisplayName: null,
    }));
  }, [state.peerId, userId, onMusicRestore]);

  const toggleMic = useCallback(() => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setState((prev) => ({ ...prev, isMicActive: audioTrack.enabled }));
      }
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, []);

  return {
    ...state,
    startCall,
    disconnect,
    toggleMic,
  };
};
