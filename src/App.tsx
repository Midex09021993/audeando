import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import AnimatedRoutes from "./components/AnimatedRoutes";
import { GlobalPlayerProvider } from "@/contexts/GlobalPlayerContext";
import GlobalYouTubePlayer from "@/components/GlobalYouTubePlayer";
import MiniPlayer from "@/components/MiniPlayer";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <GlobalPlayerProvider>
          <GlobalYouTubePlayer />
          <AnimatedRoutes />
          <MiniPlayer />
        </GlobalPlayerProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
