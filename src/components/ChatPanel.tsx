import { useState, useRef, useEffect } from "react";
import { Send, Loader2, Trash2, X } from "lucide-react";
import { useRoomChat, ChatMessage } from "@/hooks/useRoomChat";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Sheet,
  SheetContent,
} from "@/components/ui/sheet";

interface ChatPanelProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  onNewMessage?: (message: string, userName: string) => void;
}

const ChatPanel = ({ isOpen, onClose, roomId, onNewMessage }: ChatPanelProps) => {
  const isMobile = useIsMobile();
  const { user, profile } = useAuth();
  const { messages, isLoading, isSending, sendMessage, deleteMessage } = useRoomChat({
    roomId,
    enabled: isOpen,
  });
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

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

  const content = (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-4">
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
            <MessageBubble
              key={message.id}
              message={message}
              currentUserId={user?.id}
              formatTime={formatTime}
              getInitials={getInitials}
              onDelete={handleDelete}
            />
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Disclaimer */}
      <div className="px-6 py-2 border-t border-border bg-muted/30">
        <p className="text-[10px] text-muted-foreground text-center italic">
          be respectful in chat, or else. we know where you live (not really, jk)
        </p>
      </div>

      {/* Input */}
      <div className="px-6 py-4 border-t border-border">
        {user ? (
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Say something..."
              maxLength={500}
              className="flex-1 bg-transparent text-body text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <button
              onClick={handleSend}
              disabled={!inputValue.trim() || isSending}
              className="p-2 hover:bg-muted transition-instant disabled:opacity-30"
            >
              {isSending ? (
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
              ) : (
                <Send className="w-4 h-4 text-muted-foreground" />
              )}
            </button>
          </div>
        ) : (
          <p className="text-caption text-muted-foreground text-center">
            Sign in to join the conversation
          </p>
        )}
      </div>
    </div>
  );

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side={isMobile ? "bottom" : "right"}
        className={`p-0 flex flex-col ${isMobile ? "h-[85dvh] max-h-[85dvh]" : "w-full max-w-md"}`}
        hideCloseButton
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Chat</span>
            <span className="text-caption text-muted-foreground">
              {messages.length} {messages.length === 1 ? "message" : "messages"}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted transition-instant"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
        {content}
      </SheetContent>
    </Sheet>
  );
};

interface MessageBubbleProps {
  message: ChatMessage;
  currentUserId?: string;
  formatTime: (dateStr: string) => string;
  getInitials: (name: string) => string;
  onDelete: (id: string) => void;
}

const MessageBubble = ({
  message,
  currentUserId,
  formatTime,
  getInitials,
  onDelete,
}: MessageBubbleProps) => {
  const isOwn = currentUserId && message.user_id === currentUserId;

  return (
    <div className="py-3 border-b border-border last:border-b-0 group">
      <div className="flex items-start gap-3">
        {/* Avatar */}
        {message.avatar_url ? (
          <img
            src={message.avatar_url}
            alt={message.display_name}
            className="w-8 h-8 rounded-full object-cover flex-shrink-0"
          />
        ) : (
          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
            <span className="text-[10px] font-medium text-muted-foreground">
              {getInitials(message.display_name)}
            </span>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-caption font-medium text-foreground">
              {message.display_name}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {formatTime(message.created_at)}
            </span>
          </div>
          <p className="text-body text-foreground/90 leading-relaxed mt-0.5 break-words">
            {message.content}
          </p>
        </div>

        {/* Delete button (own messages only) */}
        {isOwn && (
          <button
            onClick={() => onDelete(message.id)}
            className="p-1.5 opacity-0 group-hover:opacity-100 hover:bg-muted transition-instant"
          >
            <Trash2 className="w-3 h-3 text-muted-foreground" />
          </button>
        )}
      </div>
    </div>
  );
};

export default ChatPanel;
