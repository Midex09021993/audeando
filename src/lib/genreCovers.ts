// Static genre cover images for discover playlists
// These are curated images that represent each genre
// Tracks within playlists still pull thumbnails from YouTube

import afrobeatsImg from "@/assets/genres/afrobeats.jpg";
import altRnbImg from "@/assets/genres/alt-rnb.jpg";
import bluesImg from "@/assets/genres/blues.jpg";
import chillImg from "@/assets/genres/chill.jpg";
import classicalImg from "@/assets/genres/classical.jpg";
import countryImg from "@/assets/genres/country.jpg";
import discoImg from "@/assets/genres/disco.jpg";
import edmImg from "@/assets/genres/edm.jpg";
import electronicImg from "@/assets/genres/electronic.jpg";
import energeticImg from "@/assets/genres/energetic.jpg";
import gospelImg from "@/assets/genres/gospel.jpg";
import hiphopImg from "@/assets/genres/hiphop.jpg";
import indieSleazeImg from "@/assets/genres/indie-sleeze.jpg";
import jazzImg from "@/assets/genres/jazz.jpg";
import melancholicImg from "@/assets/genres/melancholic.jpg";
import newReleasesImg from "@/assets/genres/new-releases.jpg";
import phonkImg from "@/assets/genres/phonk.jpg";
import popImg from "@/assets/genres/pop.jpg";
import punkImg from "@/assets/genres/punk.jpg";
import rapImg from "@/assets/genres/rap.jpg";
import relaxingJazzImg from "@/assets/genres/relaxing-jazz.jpg";
import rnbImg from "@/assets/genres/rnb.jpg";
import rockImg from "@/assets/genres/rock.jpg";
import romanticImg from "@/assets/genres/romantic.jpg";
import soulImg from "@/assets/genres/soul.jpg";
import technoImg from "@/assets/genres/techno.jpg";
import trendingImg from "@/assets/genres/trending.jpg";

// Map genre tags to their cover images
export const genreCovers: Record<string, string> = {
  afrobeats: afrobeatsImg,
  "alt-rnb": altRnbImg,
  "alt_rnb": altRnbImg,
  blues: bluesImg,
  chill: chillImg,
  "chill-vibes": chillImg,
  classical: classicalImg,
  country: countryImg,
  disco: discoImg,
  edm: edmImg,
  electronic: electronicImg,
  "electronic-pulse": electronicImg,
  energetic: energeticImg,
  "energy-boost": energeticImg,
  gospel: gospelImg,
  hiphop: hiphopImg,
  "hip-hop": hiphopImg,
  "hip-hop-flow": hiphopImg,
  "indie-sleeze": indieSleazeImg,
  indie_sleeze: indieSleazeImg,
  jazz: jazzImg,
  melancholic: melancholicImg,
  "melancholic-moments": melancholicImg,
  "new-releases": newReleasesImg,
  "new-2026": newReleasesImg,
  new_releases: newReleasesImg,
  phonk: phonkImg,
  pop: popImg,
  "pop-hits": popImg,
  punk: punkImg,
  rap: rapImg,
  "relaxing-jazz": relaxingJazzImg,
  relaxing_jazz: relaxingJazzImg,
  rnb: rnbImg,
  "rnb-essentials": rnbImg,
  rock: rockImg,
  romantic: romanticImg,
  "romantic-evening": romanticImg,
  soul: soulImg,
  "soul-kitchen": soulImg,
  techno: technoImg,
  trending: trendingImg,
  "trending-now": trendingImg,
};

// Get cover image for a playlist by tag
export const getPlaylistCover = (tag: string, fallbackUrl?: string | null): string | null => {
  // Normalize tag to lowercase and try different formats
  const normalizedTag = tag.toLowerCase().replace(/\s+/g, '-');
  return genreCovers[normalizedTag] || genreCovers[tag] || fallbackUrl || null;
};
