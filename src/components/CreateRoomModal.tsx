import { useState, useEffect } from "react";
import { X, Plus, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { addCreatedRoomId } from "@/lib/storage";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePageScrollLock } from "@/hooks/usePageScrollLock";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerClose,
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
  is_public?: boolean;
  share_code?: string;
}

interface CreateRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateRoom: (room: DbRoom) => void;
}

const moods = [
  { name: "Melancholic", description: "Slow, reflective" },
  { name: "Nostalgic", description: "Warm, remembering" },
  { name: "Contemplative", description: "Quiet, thoughtful" },
  { name: "Intimate", description: "Close, conversational" },
  { name: "Wistful", description: "Longing, bittersweet" },
  { name: "Dreamy", description: "Soft, floating" },
];

const CreateRoomForm = ({ onClose, onCreateRoom }: { onClose: () => void; onCreateRoom: (room: DbRoom) => void }) => {
  const navigate = useNavigate();
  const [roomName, setRoomName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [allowsExplicit, setAllowsExplicit] = useState(false);
  const [allowsCollaboration, setAllowsCollaboration] = useState(true);
  const [isPrivate, setIsPrivate] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUserId(session?.user?.id || null);
    });
  }, []);

  const handleCreate = async () => {
    if (!roomName.trim() || !selectedMood) return;

    setIsCreating(true);
    try {
      const { data, error } = await supabase
        .from("rooms")
        .insert({
          name: roomName.trim(),
          mood: selectedMood,
          description: description.trim() || null,
          gradient_from: null,
          gradient_to: null,
          created_by: userId,
          allows_explicit: allowsExplicit,
          allows_collaboration: allowsCollaboration,
          is_public: !isPrivate,
          voice_chat_enabled: false, // Voice chat disabled for all new rooms (only private rooms can enable it later)
        })
        .select()
        .single();

      if (error) throw error;

      addCreatedRoomId(data.id);
      toast.success("Room created");
      onCreateRoom(data);
      setRoomName("");
      setDescription("");
      setSelectedMood(null);
      setAllowsExplicit(false);
      setAllowsCollaboration(true);
      setIsPrivate(false);
      onClose();
      navigate(`/room/${data.id}`);
    } catch (error) {
      console.error("Error creating room:", error);
      toast.error("Failed to create room");
    } finally {
      setIsCreating(false);
    }
  };

  const isValid = roomName.trim().length > 0 && selectedMood !== null;

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Content */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-6 space-y-6">
        {/* Room name */}
        <div>
          <label className="font-label block mb-2">Name</label>
          <Input
            type="text"
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            placeholder="Late Night Sessions"
            className="bg-background border-border text-foreground"
            maxLength={40}
          />
        </div>

        {/* Description */}
        <div>
          <label className="font-label block mb-2">
            Description <span className="text-muted-foreground">(optional)</span>
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the room..."
            className="flex w-full border border-border bg-background px-3 py-2 text-body text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground resize-none"
            rows={2}
            maxLength={100}
          />
        </div>

        {/* Mood selection */}
        <div>
          <label className="font-label block mb-3">Mood</label>
          <div className="grid grid-cols-2 gap-2">
            {moods.map((mood) => (
              <button
                key={mood.name}
                onClick={() => setSelectedMood(mood.name)}
                className={`p-3 text-left border transition-instant ${
                  selectedMood === mood.name
                    ? "border-foreground bg-muted"
                    : "border-border hover:border-muted-foreground"
                }`}
              >
                <p className="text-body text-foreground">{mood.name}</p>
                <p className="text-caption text-muted-foreground">{mood.description}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Toggles */}
        <div className="border-t border-border">
          {/* Private toggle */}
          <div className="flex items-center justify-between py-3 border-b border-border">
            <div>
              <p className="text-body text-foreground">Private room</p>
              <p className="text-caption text-muted-foreground">Only accessible via link or code</p>
            </div>
            <Switch
              checked={isPrivate}
              onCheckedChange={setIsPrivate}
            />
          </div>
          
          {/* Collaboration toggle */}
          <div className="flex items-center justify-between py-3 border-b border-border">
            <div>
              <p className="text-body text-foreground">Allow collaboration</p>
              <p className="text-caption text-muted-foreground">Others can add tracks to the queue</p>
            </div>
            <Switch
              checked={allowsCollaboration}
              onCheckedChange={setAllowsCollaboration}
            />
          </div>
          
          {/* Explicit toggle */}
          <div className="flex items-center justify-between py-3">
            <div>
              <p className="text-body text-foreground">Allow explicit content</p>
              <p className="text-caption text-muted-foreground">Explicit tracks may be added</p>
            </div>
            <Switch
              checked={allowsExplicit}
              onCheckedChange={setAllowsExplicit}
            />
          </div>
        </div>
      </div>

      {/* Sticky Footer */}
      <div className="flex-shrink-0 px-6 py-5 border-t border-border mt-auto">
        <button
          onClick={handleCreate}
          disabled={!isValid || isCreating}
          className={`btn-outline w-full justify-center ${
            !isValid || isCreating ? "opacity-50 cursor-not-allowed" : ""
          }`}
        >
          {isCreating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
          {isCreating ? "Creating..." : "Create Room"}
        </button>
      </div>
    </div>
  );
};

const CreateRoomModal = ({ isOpen, onClose, onCreateRoom }: CreateRoomModalProps) => {
  const isMobile = useIsMobile();

  usePageScrollLock(isOpen);

  if (!isOpen) return null;

  // Mobile: Drawer sliding up from bottom
  if (isMobile) {
    return (
      <Drawer open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DrawerContent className="max-h-[90dvh]">
          <DrawerHeader className="border-b border-border">
            <div className="flex items-center justify-between">
              <DrawerTitle className="font-serif text-heading">New Room</DrawerTitle>
              <DrawerClose asChild>
                <button className="p-2 hover:bg-muted transition-instant">
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </DrawerClose>
            </div>
          </DrawerHeader>
          <CreateRoomForm onClose={onClose} onCreateRoom={onCreateRoom} />
        </DrawerContent>
      </Drawer>
    );
  }

  // Desktop: Sidebar sliding in from right
  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-background/80 z-50 animate-fade-in"
        onClick={onClose}
      />

      {/* Sidebar - fixed to viewport */}
      <div 
        className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-card border-l border-border animate-slide-in-right flex flex-col"
        style={{ position: 'fixed', top: 0, bottom: 0, height: '100vh' }}
      >
        {/* Header */}
        <div className="flex-shrink-0 flex items-center justify-between px-6 py-5 border-b border-border">
          <h3 className="font-serif text-heading text-foreground">New Room</h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted transition-instant"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        <CreateRoomForm onClose={onClose} onCreateRoom={onCreateRoom} />
      </div>
    </>
  );
};

export default CreateRoomModal;
