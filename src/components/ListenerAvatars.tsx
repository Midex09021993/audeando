import { motion, AnimatePresence } from "framer-motion";
import { User } from "lucide-react";
import type { PresenceUser } from "@/hooks/useRoomPresence";

interface ListenerAvatarsProps {
  listeners: PresenceUser[];
  maxVisible?: number;
  hasNewJoin?: boolean;
}

const getInitials = (name: string): string => {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
};

const getAvatarColor = (id: string): string => {
  const colors = [
    "from-amber-500/60 to-orange-600/60",
    "from-rose-500/60 to-pink-600/60",
    "from-violet-500/60 to-purple-600/60",
    "from-emerald-500/60 to-teal-600/60",
    "from-sky-500/60 to-blue-600/60",
  ];
  const index = id.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return colors[index % colors.length];
};

const ListenerAvatars = ({ listeners, maxVisible = 4, hasNewJoin }: ListenerAvatarsProps) => {
  const visibleListeners = listeners.slice(0, maxVisible);
  const overflow = listeners.length - maxVisible;

  return (
    <div className="flex items-center">
      <div className="flex -space-x-2">
        <AnimatePresence mode="popLayout">
          {visibleListeners.map((listener, index) => (
            <motion.div
              key={listener.id}
              className="relative"
              initial={{ scale: 0, x: -10 }}
              animate={{ scale: 1, x: 0 }}
              exit={{ scale: 0, x: -10 }}
              transition={{ 
                type: "spring", 
                stiffness: 300, 
                damping: 25,
                delay: index * 0.05,
              }}
              style={{ zIndex: maxVisible - index }}
            >
              {/* Pulse ring for new joins */}
              {hasNewJoin && index === 0 && (
                <motion.div
                  className="absolute inset-0 rounded-full bg-primary/40"
                  initial={{ scale: 1, opacity: 0.6 }}
                  animate={{ scale: 2, opacity: 0 }}
                  transition={{ duration: 1, ease: "easeOut" }}
                />
              )}
              
              {listener.avatarUrl ? (
                <img
                  src={listener.avatarUrl}
                  alt={listener.displayName}
                  className="w-6 h-6 rounded-full border-2 border-background object-cover"
                  title={listener.displayName}
                />
              ) : (
                <div
                  className={`w-6 h-6 rounded-full border-2 border-background bg-gradient-to-br ${getAvatarColor(listener.id)} flex items-center justify-center`}
                  title={listener.displayName}
                >
                  <span className="text-[9px] font-medium text-white/90">
                    {getInitials(listener.displayName)}
                  </span>
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
        
        {overflow > 0 && (
          <motion.div
            className="w-6 h-6 rounded-full border-2 border-background bg-muted/40 flex items-center justify-center"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            style={{ zIndex: 0 }}
          >
            <span className="text-[9px] font-medium text-cream/60">
              +{overflow}
            </span>
          </motion.div>
        )}
      </div>
      
      {listeners.length === 0 && (
        <div className="flex items-center gap-1.5 text-muted-foreground/50">
          <User className="w-3 h-3" />
          <span className="text-xs">Empty</span>
        </div>
      )}
    </div>
  );
};

export default ListenerAvatars;
