import { useState, useEffect } from "react";
import { Check, Loader2, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";

interface DbRoom {
  id: string;
  name: string;
  mood: string;
  description: string | null;
  gradient_from: string | null;
  gradient_to: string | null;
  created_at: string;
  allows_explicit?: boolean;
  allows_collaboration?: boolean;
  is_public?: boolean;
  is_abandoned?: boolean;
  voice_chat_enabled?: boolean;
}

interface EditRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  room: DbRoom;
  onUpdate: (room: DbRoom) => void;
  onDelete: (roomId: string) => void;
}

const moods = [
  { 
    name: "Melancholic", 
    description: "Slow dances in dimly lit corridors",
    gradientFrom: "hsl(12 60% 20%)",
    gradientTo: "hsl(35 40% 15%)",
  },
  { 
    name: "Nostalgic", 
    description: "Warm amber light through old windows",
    gradientFrom: "hsl(35 85% 25%)",
    gradientTo: "hsl(25 60% 18%)",
  },
  { 
    name: "Contemplative", 
    description: "Rain on empty sidewalks at 2am",
    gradientFrom: "hsl(160 20% 18%)",
    gradientTo: "hsl(200 15% 12%)",
  },
  { 
    name: "Intimate", 
    description: "Jazz bars and whispered conversations",
    gradientFrom: "hsl(20 50% 22%)",
    gradientTo: "hsl(10 40% 15%)",
  },
  { 
    name: "Wistful", 
    description: "Letters never sent, songs half-remembered",
    gradientFrom: "hsl(280 20% 20%)",
    gradientTo: "hsl(320 15% 15%)",
  },
  { 
    name: "Dreamy", 
    description: "Floating through clouds of sound",
    gradientFrom: "hsl(220 25% 22%)",
    gradientTo: "hsl(260 20% 16%)",
  },
];

const EditRoomModal = ({ isOpen, onClose, room, onUpdate, onDelete }: EditRoomModalProps) => {
  const isMobile = useIsMobile();
  const [roomName, setRoomName] = useState(room.name);
  const [selectedMood, setSelectedMood] = useState<typeof moods[0] | null>(
    moods.find((m) => m.name === room.mood) || null
  );
  const [allowsExplicit, setAllowsExplicit] = useState(room.allows_explicit ?? false);
  const [allowsCollaboration, setAllowsCollaboration] = useState(room.allows_collaboration ?? true);
  const [voiceChatEnabled, setVoiceChatEnabled] = useState(room.voice_chat_enabled ?? false);
  const [isAbandoned, setIsAbandoned] = useState(room.is_abandoned ?? false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Reset form when room changes
  useEffect(() => {
    setRoomName(room.name);
    setSelectedMood(moods.find((m) => m.name === room.mood) || null);
    setAllowsExplicit(room.allows_explicit ?? false);
    setAllowsCollaboration(room.allows_collaboration ?? true);
    setVoiceChatEnabled(room.voice_chat_enabled ?? false);
    setIsAbandoned(room.is_abandoned ?? false);
  }, [room]);

  const handleSave = async () => {
    if (!roomName.trim() || !selectedMood) return;

    setIsSaving(true);
    try {
      const { data, error } = await supabase
        .from("rooms")
        .update({
          name: roomName.trim(),
          mood: selectedMood.name,
          description: selectedMood.description,
          gradient_from: selectedMood.gradientFrom,
          gradient_to: selectedMood.gradientTo,
          allows_explicit: allowsExplicit,
          allows_collaboration: allowsCollaboration,
          voice_chat_enabled: room.is_public === false ? voiceChatEnabled : false, // Voice chat only for private rooms
          is_abandoned: isAbandoned,
        })
        .eq("id", room.id)
        .select()
        .single();

      if (error) throw error;

      toast.success("Room updated!");
      onUpdate(data);
      onClose();
    } catch (error) {
      console.error("Error updating room:", error);
      toast.error("Failed to update room");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const { error } = await supabase
        .from("rooms")
        .delete()
        .eq("id", room.id);

      if (error) throw error;

      toast.success("Room deleted");
      onDelete(room.id);
      onClose();
    } catch (error) {
      console.error("Error deleting room:", error);
      toast.error("Failed to delete room");
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const isValid = roomName.trim().length > 0 && selectedMood !== null;
  const hasChanges = roomName !== room.name || 
    selectedMood?.name !== room.mood ||
    allowsExplicit !== (room.allows_explicit ?? false) ||
    allowsCollaboration !== (room.allows_collaboration ?? true) ||
    voiceChatEnabled !== (room.voice_chat_enabled ?? false) ||
    isAbandoned !== (room.is_abandoned ?? false);

  const content = (
    <>
      {/* Content */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 sm:py-6">
        {/* Room name input */}
        <div className="mb-6 sm:mb-8">
          <label className="block text-xs text-muted-foreground/60 tracking-wide mb-2 sm:mb-3">
            Room name
          </label>
          <Input
            type="text"
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            placeholder="Late Night Sessions..."
            className="bg-muted/30 border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-primary/30 h-11 sm:h-12"
            maxLength={40}
          />
        </div>

        {/* Mood selection */}
        <div>
          <label className="block text-xs text-muted-foreground/60 tracking-wide mb-3 sm:mb-4">
            Select a mood
          </label>
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            {moods.map((mood) => (
              <button
                key={mood.name}
                onClick={() => setSelectedMood(mood)}
                className={`relative p-3 sm:p-4 rounded-xl text-left transition-all duration-300 overflow-hidden ${
                  selectedMood?.name === mood.name
                    ? "ring-2 ring-primary/50"
                    : "hover:ring-1 hover:ring-cream/10"
                }`}
              >
                {/* Gradient background */}
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(145deg, ${mood.gradientFrom}, ${mood.gradientTo})`,
                  }}
                />
                
                {/* Selected indicator glow */}
                {selectedMood?.name === mood.name && (
                  <div
                    className="absolute inset-0"
                    style={{
                      background: "radial-gradient(circle at 30% 30%, hsl(38 60% 50% / 0.15), transparent 60%)",
                    }}
                  />
                )}

                <div className="relative z-10">
                  <p className="text-xs sm:text-sm text-foreground/90 font-medium mb-0.5 sm:mb-1">
                    {mood.name}
                  </p>
                  <p className="text-[10px] sm:text-[11px] text-foreground/50 leading-relaxed line-clamp-2">
                    {mood.description}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Settings toggles */}
        <div className="mt-5 sm:mt-6 space-y-0 border-t border-border pt-4">
          {/* Collaboration toggle */}
          <div className="flex items-center justify-between py-2.5 sm:py-3 border-b border-border">
            <div>
              <p className="text-xs sm:text-sm text-foreground">Allow collaboration</p>
              <p className="text-[10px] sm:text-[11px] text-muted-foreground">Others can add tracks to the queue</p>
            </div>
            <Switch
              checked={allowsCollaboration}
              onCheckedChange={setAllowsCollaboration}
            />
          </div>
          
          {/* Explicit toggle */}
          <div className="flex items-center justify-between py-2.5 sm:py-3 border-b border-border">
            <div>
              <p className="text-xs sm:text-sm text-foreground">Allow explicit content</p>
              <p className="text-[10px] sm:text-[11px] text-muted-foreground">Explicit tracks may be added</p>
            </div>
            <Switch
              checked={allowsExplicit}
              onCheckedChange={setAllowsExplicit}
            />
          </div>
          
          {/* Voice chat toggle - only for private rooms */}
          {room.is_public === false && (
            <div className="flex items-center justify-between py-2.5 sm:py-3 border-b border-border">
              <div>
                <p className="text-xs sm:text-sm text-foreground">Enable voice chat</p>
                <p className="text-[10px] sm:text-[11px] text-muted-foreground">Listeners can talk 1-on-1</p>
              </div>
              <Switch
                checked={voiceChatEnabled}
                onCheckedChange={setVoiceChatEnabled}
              />
            </div>
          )}
        </div>

        {/* Ownership section */}
        <div className="mt-5 sm:mt-6 border-t border-border pt-4">
          <h4 className="text-xs text-muted-foreground/60 tracking-wide mb-3">Ownership</h4>
          
          {/* Abandon toggle */}
          <div className="flex items-center justify-between py-2.5 sm:py-3 bg-destructive/5 rounded-lg px-3 -mx-3">
            <div>
              <p className="text-xs sm:text-sm text-foreground">Release ownership</p>
              <p className="text-[10px] sm:text-[11px] text-muted-foreground">
                {isAbandoned 
                  ? "Room is available for others to claim"
                  : "Allow active listeners to take over this room"
                }
              </p>
            </div>
            <Switch
              checked={isAbandoned}
              onCheckedChange={setIsAbandoned}
            />
          </div>
          
          <p className="text-[9px] sm:text-[10px] text-muted-foreground/60 mt-2">
            Note: Rooms are auto-abandoned after 24h of owner inactivity. Active listeners who've added tracks can then claim them.
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="shrink-0 px-4 sm:px-6 py-4 sm:py-5 border-t border-border space-y-2 sm:space-y-3 bg-card">
        {/* Save button */}
        <button
          onClick={handleSave}
          disabled={!isValid || !hasChanges || isSaving}
          className={`btn-outline w-full justify-center ${
            !isValid || !hasChanges || isSaving ? "opacity-50 cursor-not-allowed" : ""
          }`}
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Check className="w-4 h-4" />
          )}
          {isSaving ? "Saving..." : "Save Changes"}
        </button>

        {/* Delete button */}
        {!showDeleteConfirm ? (
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="btn-outline w-full justify-center text-destructive/70 hover:text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="w-4 h-4" />
            Delete Room
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={() => setShowDeleteConfirm(false)}
              className="flex-1 py-2.5 sm:py-3 text-xs sm:text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-instant"
            >
              Cancel
            </button>
            <button
              onClick={handleDelete}
              disabled={isDeleting}
              className="flex-1 py-2.5 sm:py-3 text-xs sm:text-sm bg-destructive/20 text-destructive hover:bg-destructive/30 transition-instant flex items-center justify-center gap-2"
            >
              {isDeleting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Confirm Delete"
              )}
            </button>
          </div>
        )}
      </div>
    </>
  );

  if (isMobile) {
    return (
      <Drawer open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DrawerContent className="max-h-[90dvh] flex flex-col">
          <DrawerHeader className="shrink-0 border-b border-border px-4 py-4">
            <DrawerTitle className="font-serif text-heading text-foreground">Edit Room</DrawerTitle>
          </DrawerHeader>
          {content}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md max-h-[85vh] flex flex-col p-0 gap-0">
        <DialogHeader className="shrink-0 px-6 py-5 border-b border-border">
          <DialogTitle className="font-serif text-heading text-foreground">Edit Room</DialogTitle>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
};

export default EditRoomModal;
