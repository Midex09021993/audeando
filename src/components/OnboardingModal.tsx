import { useState, useEffect } from "react";
import { X, Plus, Hash, Users, Share2, ChevronRight, ChevronLeft, Headphones } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePageScrollLock } from "@/hooks/usePageScrollLock";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerClose,
} from "@/components/ui/drawer";

const ONBOARDING_KEY = "soundindex_onboarding_complete";

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface Step {
  icon: React.ReactNode;
  title: string;
  description: string;
  details: string[];
}

const steps: Step[] = [
  {
    icon: <Plus className="w-6 h-6" />,
    title: "Create a Room",
    description: "Start your listening session by creating a room with a mood.",
    details: [
      "Give your room a name and select a mood",
      "Choose privacy settings for your session",
      "Enable collaboration to let friends add tracks",
    ],
  },
  {
    icon: <Hash className="w-6 h-6" />,
    title: "Share the Code",
    description: "Every room gets a unique 6-character code.",
    details: [
      "Share the room code with friends",
      "They can join using the 'Join Room' option",
      "Or share the direct link from the room",
    ],
  },
  {
    icon: <Users className="w-6 h-6" />,
    title: "Listen Together",
    description: "Everyone in the room hears the same music in sync.",
    details: [
      "Add tracks to the queue from YouTube",
      "Chat with listeners in real-time",
      "See who's listening along with you",
    ],
  },
  {
    icon: <Share2 className="w-6 h-6" />,
    title: "Save & Share",
    description: "Keep your favorite listening sessions.",
    details: [
      "Save room tracks to your playlists",
      "Share playlists with friends via link",
      "Browse public rooms for new music",
    ],
  },
];

const OnboardingContent = ({ onClose }: { onClose: () => void }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const isLastStep = currentStep === steps.length - 1;
  const isFirstStep = currentStep === 0;

  const handleNext = () => {
    if (isLastStep) {
      localStorage.setItem(ONBOARDING_KEY, "true");
      onClose();
    } else {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (!isFirstStep) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleSkip = () => {
    localStorage.setItem(ONBOARDING_KEY, "true");
    onClose();
  };

  const step = steps[currentStep];

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Content */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-8 space-y-8">
        {/* Icon */}
        <div className="flex justify-center">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center text-foreground">
            {step.icon}
          </div>
        </div>

        {/* Step content */}
        <div className="text-center space-y-3">
          <h4 className="font-serif text-xl text-foreground">{step.title}</h4>
          <p className="text-body text-muted-foreground">{step.description}</p>
        </div>

        {/* Details list */}
        <div className="space-y-3">
          {step.details.map((detail, index) => (
            <div
              key={index}
              className="flex items-start gap-3 p-3 bg-muted/50 border border-border"
            >
              <span className="text-caption text-muted-foreground font-mono">
                {String(index + 1).padStart(2, "0")}
              </span>
              <p className="text-body text-foreground">{detail}</p>
            </div>
          ))}
        </div>

        {/* Progress dots */}
        <div className="flex justify-center gap-2 pt-4">
          {steps.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentStep(index)}
              className={`w-2 h-2 rounded-full transition-all ${
                index === currentStep
                  ? "bg-foreground w-6"
                  : "bg-muted-foreground/30 hover:bg-muted-foreground/50"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="flex-shrink-0 px-6 py-5 border-t border-border">
        <div className="flex items-center justify-between gap-3">
          {/* Skip / Back button */}
          {isFirstStep ? (
            <button
              onClick={handleSkip}
              className="text-caption text-muted-foreground hover:text-foreground transition-instant"
            >
              Skip
            </button>
          ) : (
            <button
              onClick={handlePrev}
              className="btn-outline"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </button>
          )}

          {/* Next / Get Started button */}
          <button onClick={handleNext} className="btn-outline flex-1 justify-center">
            {isLastStep ? (
              <>
                <Headphones className="w-4 h-4" />
                Get Started
              </>
            ) : (
              <>
                Next
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

const OnboardingModal = ({ isOpen, onClose }: OnboardingModalProps) => {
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
              <DrawerTitle className="font-serif text-heading">Welcome to Sound Index</DrawerTitle>
              <DrawerClose asChild>
                <button className="p-2 hover:bg-muted transition-instant">
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </DrawerClose>
            </div>
          </DrawerHeader>
          <OnboardingContent onClose={onClose} />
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

      {/* Sidebar */}
      <div
        className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-card border-l border-border animate-slide-in-right flex flex-col"
        style={{ position: "fixed", top: 0, bottom: 0, height: "100vh" }}
      >
        {/* Header */}
        <div className="flex-shrink-0 flex items-center justify-between px-6 py-5 border-b border-border">
          <h3 className="font-serif text-heading text-foreground">Welcome to Sound Index</h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted transition-instant"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        <OnboardingContent onClose={onClose} />
      </div>
    </>
  );
};

// Hook to check if onboarding should be shown
export const useOnboarding = () => {
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    const hasCompleted = localStorage.getItem(ONBOARDING_KEY);
    if (!hasCompleted) {
      // Small delay to let the page load first
      const timer = setTimeout(() => setShowOnboarding(true), 500);
      return () => clearTimeout(timer);
    }
  }, []);

  const openOnboarding = () => setShowOnboarding(true);
  const closeOnboarding = () => setShowOnboarding(false);
  const resetOnboarding = () => {
    localStorage.removeItem(ONBOARDING_KEY);
    setShowOnboarding(true);
  };

  return {
    showOnboarding,
    openOnboarding,
    closeOnboarding,
    resetOnboarding,
  };
};

export default OnboardingModal;
