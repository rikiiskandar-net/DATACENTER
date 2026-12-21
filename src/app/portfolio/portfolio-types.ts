/** View-model types shared by the server data layer and the client portfolio view. */

export type Project = {
  number: string;
  name: string;
  type: string;
  status: string;
  description: string;
  stack: string[];
  className: string;
  mark: string;
  href?: string;
  imageUrl?: string;
};

export type Journey = {
  date: string;
  title: string;
  description: string;
  type: string;
  imageUrl?: string;
};

export type Gallery = {
  number: string;
  title: string;
  caption: string;
  style: string;
  symbol: string;
  imageUrl?: string;
};

export type Journal = {
  title: string;
  excerpt: string;
  slug: string;
  imageUrl?: string;
};

export type SocialLink = { label: string; url: string };

export type Profile = {
  name: string;
  headline: string;
  bio: string;
  email: string;
  location: string;
  /** Short status line shown next to the location (CMS: profile.metadata.tagline). */
  tagline: string;
  /** Skill chips shown on the profile card (CMS: profile.metadata.skills). */
  skills: string[];
  avatarUrl?: string;
  coverUrl?: string;
  socials: SocialLink[];
};

export type PortfolioViewModel = {
  projects: Project[];
  journey: Journey[];
  gallery: Gallery[];
  journal: Journal[];
  profile: Profile;
};
