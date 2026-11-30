import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useContentModeration } from "@/hooks/useContentModeration";
import { toast } from "sonner";

export interface ChatMessage {
  id: string;
  room_id: string;
  user_id: string | null;
  display_name: string;
  avatar_url: string | null;
  content: string;
  created_at: string;
}

interface UseRoomChatOptions {
  roomId: string | null;
  enabled?: boolean;
}

export const useRoomChat = ({ roomId, enabled = true }: UseRoomChatOptions) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const { quickTextCheck } = useContentModeration();

  // Load initial messages
  useEffect(() => {
    if (!roomId || !enabled) {
      setMessages([]);
      setIsLoading(false);
      return;
    }

    const loadMessages = async () => {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from("chat_messages")
          .select("*")
          .eq("room_id", roomId)
          .order("created_at", { ascending: true })
          .limit(100);

        if (error) throw error;
        setMessages((data as ChatMessage[]) || []);
      } catch (error) {
        console.error("Error loading chat messages:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadMessages();
  }, [roomId, enabled]);

  // Subscribe to realtime updates
  useEffect(() => {
    if (!roomId || !enabled) return;

    const channel = supabase
      .channel(`chat:${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "chat_messages",
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          const newMessage = payload.new as ChatMessage;
          setMessages((prev) => {
            // Avoid duplicates
            if (prev.some((m) => m.id === newMessage.id)) return prev;
            return [...prev, newMessage];
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "chat_messages",
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          const deletedId = payload.old.id;
          setMessages((prev) => prev.filter((m) => m.id !== deletedId));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, enabled]);

  // Send a message
  const sendMessage = useCallback(
    async (content: string, displayName: string, avatarUrl?: string | null) => {
      if (!roomId || !content.trim() || isSending) return false;

      const text = content.trim();

      // Quick local check
      if (!quickTextCheck(text)) {
        toast.error("Message contains inappropriate content");
        return false;
      }

      setIsSending(true);

      try {
        // Get current user
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
          toast.error("Please sign in to send messages");
          return false;
        }

        const { error } = await supabase.from("chat_messages").insert({
          room_id: roomId,
          user_id: user.id,
          display_name: displayName || "Anonymous",
          avatar_url: avatarUrl || null,
          content: text,
        });

        if (error) throw error;
        return true;
      } catch (error) {
        console.error("Error sending message:", error);
        toast.error("Failed to send message");
        return false;
      } finally {
        setIsSending(false);
      }
    },
    [roomId, isSending, quickTextCheck]
  );

  // Delete a message (only own messages)
  const deleteMessage = useCallback(
    async (messageId: string) => {
      try {
        const { error } = await supabase
          .from("chat_messages")
          .delete()
          .eq("id", messageId);

        if (error) throw error;
        return true;
      } catch (error) {
        console.error("Error deleting message:", error);
        toast.error("Failed to delete message");
        return false;
      }
    },
    []
  );

  return {
    messages,
    isLoading,
    isSending,
    sendMessage,
    deleteMessage,
  };
};
