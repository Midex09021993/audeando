import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Crown, Loader2, X } from "lucide-react";
import { useRoomClaim } from "@/hooks/useRoomClaim";

interface ClaimRoomBannerProps {
  roomId: string;
  userId: string | undefined;
  onClaimed: () => void;
}

const ClaimRoomBanner = ({ roomId, userId, onClaimed }: ClaimRoomBannerProps) => {
  const { canClaim, isClaiming, claimRoom, checkClaimEligibility } = useRoomClaim(roomId, userId);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    checkClaimEligibility();
  }, [checkClaimEligibility]);

  const handleClaim = async () => {
    const success = await claimRoom();
    if (success) {
      onClaimed();
    }
  };

  if (!canClaim || isDismissed) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="bg-primary/10 border border-primary/20 mx-4 mt-4 rounded-lg"
      >
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
              <Crown className="w-4 h-4 text-primary" />
            </div>
            <div>
              <p className="text-sm text-foreground font-medium">
                This room appears abandoned
              </p>
              <p className="text-xs text-muted-foreground">
                The original DJ hasn't been here in 24+ hours. You can claim ownership.
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={handleClaim}
              disabled={isClaiming}
              className="px-4 py-2 bg-primary/20 hover:bg-primary/30 text-primary text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              {isClaiming ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Crown className="w-4 h-4" />
              )}
              Claim Room
            </button>
            <button
              onClick={() => setIsDismissed(true)}
              className="p-2 hover:bg-muted/50 rounded-lg transition-colors"
              title="Dismiss"
            >
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default ClaimRoomBanner;
