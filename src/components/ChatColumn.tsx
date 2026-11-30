import { useState, useRef, useEffect } from "react";
import { Send, Loader2, Trash2 } from "lucide-react";
import { useParams } from "react-router-dom";
import { useRoomChat, ChatMessage } from "@/hooks/useRoomChat";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface ChatColumnProps {
  onNewMessage?: (message: string, userName: string) => void;
}

const ChatColumn = ({ onNewMessage }: ChatColumnProps) => {
  const { roomId } = useParams<{ roomId: string }>();
  const { user, profile } = useAuth();
  const { messages, isLoading, isSending, sendMessage, deleteMessage } = useRoomChat({
    roomId: roomId || "",
    enabled: !!roomId,
  });
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!inputValue.trim() || isSending) return;

    if (!user) {
      toast.error("Please sign in to chat");
      return;
    }

    const displayName = profile?.display_name || user.email?.split("@")[0] || "Anonymous";
    const success = await sendMessage(inputValue, displayName, profile?.avatar_url);
    
    if (success) {
      onNewMessage?.(inputValue, displayName);
      setInputValue("");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleDelete = async (messageId: string) => {
    await deleteMessage(messageId);
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
    if (minutes < 1) return "now";
    if (minutes < 60) return `${minutes}m`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
    return date.toLocaleDateString();
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="w-64 xl:w-72 flex flex-col bg-card h-full min-h-0">
      {/* Header */}
      <div className="px-4 py-4 border-b border-border">
        <div className="flex items-center gap-3">
          <span className="text-label tracking-widest">CHAT</span>
          <span className="text-muted-foreground/40">|</span>
          <span className="text-caption text-muted-foreground">{messages.length}</span>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-caption text-muted-foreground mb-1">No messages yet</p>
            <p className="text-[11px] text-muted-foreground/70">Be the first to say something!</p>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className="py-2 border-b border-border last:border-b-0 group"
            >
              <div className="flex items-start gap-2">
                {/* Avatar */}
                {message.avatar_url ? (
                  <img
                    src={message.avatar_url}
                    alt={message.display_name}
                    className="w-6 h-6 rounded-full object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                    <span className="text-[8px] font-medium text-muted-foreground">
                      {getInitials(message.display_name)}
                    </span>
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[11px] font-medium text-foreground">
                      {message.display_name}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {formatTime(message.created_at)}
                    </span>
                  </div>
                  <p className="text-caption text-foreground/90 leading-relaxed break-words">
                    {message.content}
                  </p>
                </div>
                {/* Delete button (own messages only) */}
                {user?.id === message.user_id && (
                  <button
                    onClick={() => handleDelete(message.id)}
                    className="p-1 opacity-0 group-hover:opacity-100 hover:bg-muted transition-instant"
                  >
                    <Trash2 className="w-3 h-3 text-muted-foreground" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Disclaimer */}
      <div className="px-4 py-2 border-t border-border bg-muted/30">
        <p className="text-[10px] text-muted-foreground text-center italic">
          be respectful in chat, or else. we know where you live (not really, jk)
        </p>
      </div>

      {/* Input */}
      <div className="px-4 py-3 border-t border-border">
        {user ? (
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Say something..."
              maxLength={500}
              className="flex-1 bg-transparent text-caption text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <button
              onClick={handleSend}
              disabled={!inputValue.trim() || isSending}
              className="p-1.5 hover:bg-muted transition-instant disabled:opacity-30"
            >
              {isSending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
              ) : (
                <Send className="w-3.5 h-3.5 text-muted-foreground" />
              )}
            </button>
          </div>
        ) : (
          <p className="text-caption text-muted-foreground text-center">
            Sign in to chat
          </p>
        )}
      </div>
    </div>
  );
};

export default ChatColumn;
