import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type LinkType = "playlist" | "room";

interface ShortLinkResolverProps {
  type: LinkType;
}

const ShortLinkResolver = ({ type }: ShortLinkResolverProps) => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const resolve = async () => {
      if (!code) {
        navigate("/", { replace: true });
        return;
      }

      try {
        if (type === "playlist") {
          const { data, error } = await supabase
            .from("user_playlists")
            .select("id")
            .eq("short_code", code.toUpperCase())
            .single();

          if (error || !data) {
            setError("Playlist not found");
            return;
          }

          navigate(`/playlist/${data.id}`, { replace: true });
        } else if (type === "room") {
          const { data, error } = await supabase
            .from("rooms")
            .select("id")
            .eq("share_code", code.toUpperCase())
            .single();

          if (error || !data) {
            setError("Room not found");
            return;
          }

          navigate(`/room/${data.id}`, { replace: true });
        }
      } catch (err) {
        console.error("Error resolving short link:", err);
        setError("Something went wrong");
      }
    };

    resolve();
  }, [code, type, navigate]);

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <p className="text-body text-foreground mb-2">{error}</p>
          <button
            onClick={() => navigate("/")}
            className="text-link text-primary hover:underline"
          >
            Go home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <Loader2 className="w-6 h-6 text-muted-foreground animate-spin" />
    </div>
  );
};

export default ShortLinkResolver;
