import { Users, Pencil } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { isRoomCreatedByUser } from "@/lib/storage";

interface DbRoom {
  id: string;
  name: string;
  mood: string;
  description: string | null;
  gradient_from: string | null;
  gradient_to: string | null;
  created_by?: string | null;
  allows_explicit?: boolean;
}

interface RoomCardProps {
  room: DbRoom;
  index: number;
  listenerCount?: number;
  currentUserId?: string | null;
  onEdit?: (room: DbRoom) => void;
}

const RoomCard = ({ room, index, listenerCount = 0, currentUserId, onEdit }: RoomCardProps) => {
  const navigate = useNavigate();
  const isOwner = (currentUserId && room.created_by === currentUserId) || isRoomCreatedByUser(room.id);

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    onEdit?.(room);
  };

  return (
    <div
      className="bg-card p-6 md:p-10 cursor-pointer hover:bg-muted transition-instant group relative min-h-[180px] md:min-h-[220px]"
      onClick={() => navigate(`/room/${room.id}`)}
    >
      {/* Edit button */}
      {isOwner && onEdit && (
        <button
          onClick={handleEdit}
          className="absolute top-4 right-4 p-2 opacity-0 group-hover:opacity-100 transition-instant hover:bg-background border border-transparent hover:border-border"
        >
          <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
        </button>
      )}

      {/* Content */}
      <div className="space-y-4 md:space-y-5">
        {/* Header */}
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="font-label">{room.mood}</span>
            {room.allows_explicit && (
              <span className="font-label text-primary">Explicit</span>
            )}
          </div>
          <h3 className="font-serif text-lg md:text-xl text-foreground">{room.name}</h3>
        </div>

        {/* Description */}
        {room.description && (
          <p className="text-caption text-muted-foreground line-clamp-2 leading-relaxed">
            {room.description}
          </p>
        )}

        {/* Divider */}
        <hr className="rule" />

        {/* Footer */}
        <div className="flex items-center justify-between">
          {isOwner && (
            <span className="font-label text-primary">Your room</span>
          )}
          <div className="flex-1" />
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Users className="w-3 h-3" />
            <span className="text-caption">{listenerCount}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RoomCard;
