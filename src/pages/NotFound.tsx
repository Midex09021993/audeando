import { motion } from "framer-motion";
import { useNavigate, useLocation } from "react-router-dom";
import { useEffect } from "react";

const NotFound = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-ambient flex flex-col items-center justify-center px-6">
      <div className="absolute inset-0 bg-gradient-radial from-primary/5 via-transparent to-transparent" />
      
      <motion.div
        className="relative z-10 text-center space-y-6"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <h1 className="font-serif text-6xl md:text-8xl text-cream/30">404</h1>
        <p className="text-muted-foreground text-lg">
          The room you're looking for has faded away
        </p>
        <motion.button
          onClick={() => navigate("/")}
          className="px-8 py-3 rounded-full glass-warm border-glow text-cream/80 hover:text-cream transition-colors"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          Return to the lobby
        </motion.button>
      </motion.div>
    </div>
  );
};

export default NotFound;
