import { Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import PageTransition from "./PageTransition";
import Landing from "@/pages/Landing";
import DelgadoRecords from "@/pages/DelgadoRecords";
import ControllerDemo from "@/pages/ControllerDemo";
import ControllerErrorBoundary from "./ControllerErrorBoundary";
import AllRooms from "@/pages/AllRooms";
import MyRooms from "@/pages/MyRooms";
import Playlists from "@/pages/Playlists";
import PublicPlaylist from "@/pages/PublicPlaylist";
import ShortLinkResolver from "@/pages/ShortLinkResolver";
import Room from "@/pages/Room";
import Auth from "@/pages/Auth";
import ResetPassword from "@/pages/ResetPassword";
import NotFound from "@/pages/NotFound";

const AnimatedRoutes = () => {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route
          path="/"
          element={
            <PageTransition>
              <Landing />
            </PageTransition>
          }
        />
        <Route
          path="/records"
          element={
            <PageTransition>
              <DelgadoRecords />
            </PageTransition>
          }
        />
        <Route
          path="/browse"
          element={
            <PageTransition>
              <ControllerErrorBoundary>
                <ControllerDemo />
              </ControllerErrorBoundary>
            </PageTransition>
          }
        />
        <Route
          path="/rooms"
          element={
            <PageTransition>
              <AllRooms />
            </PageTransition>
          }
        />
        <Route
          path="/my-rooms"
          element={
            <PageTransition>
              <MyRooms />
            </PageTransition>
          }
        />
        <Route
          path="/playlists"
          element={
            <PageTransition>
              <Playlists />
            </PageTransition>
          }
        />
        <Route
          path="/playlist/:id"
          element={
            <PageTransition>
              <PublicPlaylist />
            </PageTransition>
          }
        />
        <Route
          path="/p/:code"
          element={
            <PageTransition>
              <ShortLinkResolver type="playlist" />
            </PageTransition>
          }
        />
        <Route
          path="/r/:code"
          element={
            <PageTransition>
              <ShortLinkResolver type="room" />
            </PageTransition>
          }
        />
        <Route
          path="/room"
          element={
            <PageTransition>
              <Room />
            </PageTransition>
          }
        />
        <Route
          path="/room/:roomId"
          element={
            <PageTransition>
              <Room />
            </PageTransition>
          }
        />
        <Route
          path="/auth"
          element={
            <PageTransition>
              <Auth />
            </PageTransition>
          }
        />
        <Route
          path="/reset-password"
          element={
            <PageTransition>
              <ResetPassword />
            </PageTransition>
          }
        />
        <Route
          path="*"
          element={
            <PageTransition>
              <NotFound />
            </PageTransition>
          }
        />
      </Routes>
    </AnimatePresence>
  );
};

export default AnimatedRoutes;
