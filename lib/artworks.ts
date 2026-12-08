import artworksData from "@/data/artworks.json";

export interface Artwork {
  id: string;
  title: string;
  artist: string;
  image: string;
  imageLarge: string;
  medium: string;
  year: string;
  culture: string;
  price: number;
  category: string;
}

export const artworks: Artwork[] = artworksData;
