import { useMemo } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Trash2 } from "lucide-react";
import AlbumArtImage from "@/components/AlbumArtImage";
import { Track } from "@/types/room";

interface SortableTrackListProps {
  tracks: Track[];
  onReorder: (newTracks: Track[]) => void;
  onRemoveTrack?: (trackId: string) => void;
  formatDuration: (seconds: number) => string;
}

interface SortableTrackItemProps {
  track: Track;
  index: number;
  formatDuration: (seconds: number) => string;
  onRemove?: () => void;
}

const SortableTrackItem = ({ track, index, formatDuration, onRemove }: SortableTrackItemProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: track.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group flex items-center gap-3 px-4 sm:px-6 py-3 transition-colors ${
        isDragging ? "bg-muted shadow-lg" : "hover:bg-muted/30"
      }`}
    >
      <button
        {...attributes}
        {...listeners}
        className="touch-none p-1 -ml-1 text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing"
        aria-label="Drag to reorder"
      >
        <GripVertical className="w-4 h-4" />
      </button>
      <span className="text-caption text-muted-foreground w-5 text-center tabular-nums">
        {index + 1}
      </span>
      <AlbumArtImage
        src={track.thumbnailUrl}
        alt={track.title}
        artist={track.artist}
        title={track.title}
        size="sm"
        className="border border-border"
      />
      <div className="flex-1 min-w-0">
        <p className="text-body text-foreground truncate">{track.title}</p>
        <p className="text-caption text-muted-foreground truncate">{track.artist}</p>
      </div>
      <span className="text-caption text-muted-foreground tabular-nums">
        {formatDuration(track.duration)}
      </span>
      {onRemove && (
        <button
          onClick={onRemove}
          className="p-1.5 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
          aria-label="Remove track"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

const SortableTrackList = ({ tracks, onReorder, onRemoveTrack, formatDuration }: SortableTrackListProps) => {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const trackIds = useMemo(() => tracks.map((t) => t.id), [tracks]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = tracks.findIndex((t) => t.id === active.id);
      const newIndex = tracks.findIndex((t) => t.id === over.id);
      const newTracks = arrayMove(tracks, oldIndex, newIndex);
      onReorder(newTracks);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={trackIds} strategy={verticalListSortingStrategy}>
        <div>
          {tracks.map((track, index) => (
            <SortableTrackItem
              key={track.id}
              track={track}
              index={index}
              formatDuration={formatDuration}
              onRemove={onRemoveTrack ? () => onRemoveTrack(track.id) : undefined}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
};

export default SortableTrackList;
