import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Availability = "open" | "enquiries" | "closed";

export interface ArtistProfile {
  displayName: string;
  username: string;
  discipline: string;
  location: string;
  bio: string;
  availability: Availability;
  instagram: string;
  linkedin: string;
  twitter: string;
  website: string;
  /** JPEG data URLs, downscaled before saving. */
  avatar?: string;
  cover?: string;
}

export const defaultProfile: ArtistProfile = {
  displayName: "Amara Okonkwo",
  username: "amara.o",
  discipline: "Oil & mixed media",
  location: "Lagos, Nigeria",
  bio: "I paint movement and memory — the way light falls across Lagos at dusk, the textures of cloth and clay. Each work layers oil with reclaimed material from my neighbourhood.",
  availability: "open",
  instagram: "amara.makes",
  linkedin: "",
  twitter: "",
  website: "amaraokonkwo.com",
};

interface ProfileState {
  profile: ArtistProfile;
  saveProfile: (profile: ArtistProfile) => void;
  reset: () => void;
}

export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      profile: defaultProfile,
      saveProfile: (profile) => set({ profile }),
      reset: () => set({ profile: defaultProfile }),
    }),
    { name: "artspace-profile", skipHydration: true }
  )
);
