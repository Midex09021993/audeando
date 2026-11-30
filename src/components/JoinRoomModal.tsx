import { useState } from "react";
import { X, ArrowRight, Loader2, Hash } from "lucide-react";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

interface JoinRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const JoinRoomModal = ({ isOpen, onClose }: JoinRoomModalProps) => {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [isJoining, setIsJoining] = useState(false);

  const handleJoin = async () => {
    const trimmedCode = code.trim().toUpperCase();
    if (!trimmedCode) return;

    setIsJoining(true);
    try {
      const { data, error } = await supabase
        .from("rooms")
        .select("id, name")
        .eq("share_code", trimmedCode)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        toast.error("Room not found", {
          description: "Check the code and try again",
        });
        return;
      }

      toast.success(`Joining ${data.name}`);
      onClose();
      navigate(`/room/${data.id}`);
    } catch (error) {
      console.error("Error joining room:", error);
      toast.error("Failed to join room");
    } finally {
      setIsJoining(false);
    }
  };

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Only allow alphanumeric, max 6 chars
    const value = e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 6);
    setCode(value);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && code.length === 6) {
      handleJoin();
    }
  };

  const isValid = code.length === 6;

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-background/80 z-50"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed left-1/2 top-8 -translate-x-1/2 z-50 w-full max-w-sm bg-card border border-border">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-border">
          <h3 className="font-serif text-heading text-foreground">Join Room</h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted transition-instant"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-6 space-y-4">
          <p className="text-caption text-muted-foreground">
            Enter the 6-character code to join a private room.
          </p>

          {/* Code Input */}
          <div>
            <label className="font-label block mb-2 flex items-center gap-2">
              <Hash className="w-3.5 h-3.5" />
              Room Code
            </label>
            <Input
              type="text"
              value={code}
              onChange={handleCodeChange}
              onKeyDown={handleKeyDown}
              placeholder="ABC123"
              className="bg-background border-border text-foreground text-center font-mono text-lg tracking-widest uppercase"
              maxLength={6}
              autoFocus
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-5 border-t border-border">
          <button
            onClick={handleJoin}
            disabled={!isValid || isJoining}
            className={`btn-outline w-full justify-center ${
              !isValid || isJoining ? "opacity-50 cursor-not-allowed" : ""
            }`}
          >
            {isJoining ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowRight className="w-4 h-4" />
            )}
            {isJoining ? "Joining..." : "Join Room"}
          </button>
        </div>
      </div>
    </>
  );
};

export default JoinRoomModal;
