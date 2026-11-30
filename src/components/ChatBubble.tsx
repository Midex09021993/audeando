import { motion, AnimatePresence } from "framer-motion";
import { MessageCircle } from "lucide-react";

interface ChatBubbleProps {
  message: string;
  userName: string;
  isVisible: boolean;
}

const getInitials = (name: string): string => {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
};

const ChatBubble = ({ message, userName, isVisible }: ChatBubbleProps) => {
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          className="fixed bottom-40 left-6 z-30 max-w-[280px]"
          initial={{ opacity: 0, y: 20, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.95 }}
          transition={{ 
            type: "spring",
            stiffness: 300,
            damping: 25,
          }}
        >
          <div className="glass-panel rounded-2xl p-4 shadow-lg border border-cream/10">
            <div className="flex items-start gap-3">
              {/* Avatar */}
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/60 to-amber-600/60 flex items-center justify-center flex-shrink-0">
                <span className="text-[10px] font-medium text-white/90">
                  {getInitials(userName)}
                </span>
              </div>
              
              {/* Content */}
              <div className="flex-1 min-w-0">
                <p className="text-[11px] text-primary/70 font-medium mb-0.5">
                  {userName}
                </p>
                <p className="text-sm text-cream/80 leading-relaxed line-clamp-2">
                  {message}
                </p>
              </div>
              
              {/* Chat icon */}
              <MessageCircle className="w-3.5 h-3.5 text-muted-foreground/30 flex-shrink-0" />
            </div>
          </div>
          
          {/* Decorative tail */}
          <div 
            className="absolute -bottom-2 left-6 w-4 h-4 glass-panel rotate-45 border-r border-b border-cream/10"
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ChatBubble;
