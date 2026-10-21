import { MovieCollection } from "../types";

export const defaultCollections: MovieCollection[] = [
  {
    id: "col_marvel_cinematic_universe",
    title: "Marvel Cinematic Universe: The Infinity Saga & Beyond",
    slug: "marvel-cinematic-universe",
    description: "Witness the greatest superhero saga in cinematic history. From Tony Stark building the Mark I armor to the cosmic showdown against Thanos and the unfolding multiverse.",
    coverImage: "https://image.tmdb.org/t/p/w780/or06FN3Dka5tukK1e9sl16pB3iy.jpg", // Avengers Endgame
    bannerImage: "https://image.tmdb.org/t/p/original/7RyHsO4yDXtBv1zUU3mTpHeQ0d5.jpg",
    category: "Franchise",
    featured: true,
    status: "Published",
    mediaIds: [],
    createdAt: "2024-01-15T12:00:00.000Z"
  },
  {
    id: "col_christopher_nolan",
    title: "Christopher Nolan: Mind-Bending Visions & Time Heists",
    slug: "christopher-nolan-collection",
    description: "Explore the cerebral filmography of auteur Christopher Nolan. Non-linear storylines, gravitational anomalies, psychological illusions, and high-stakes espionage.",
    coverImage: "https://image.tmdb.org/t/p/w780/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg", // Interstellar
    bannerImage: "https://image.tmdb.org/t/p/original/rAiYTsqzbmuQ0zFu57qoQ5Nq2iP.jpg",
    category: "Director Spotlight",
    featured: true,
    status: "Published",
    mediaIds: [],
    createdAt: "2024-02-10T14:30:00.000Z"
  },
  {
    id: "col_top_rated_imdb",
    title: "All-Time IMDb Top Rated Masterpieces",
    slug: "top-rated-imdb-masterpieces",
    description: "The gold standard of storytelling. Universally acclaimed cinema certified by millions of viewers worldwide, representing peak performances and timeless direction.",
    coverImage: "https://image.tmdb.org/t/p/w780/9cqNxx0GxF0bflZmeSMuL5tnGzr.jpg", // Shawshank
    bannerImage: "https://image.tmdb.org/t/p/original/kXfqcdQKsToO0OUXHcrrNCHDBzO.jpg",
    category: "Curated Picks",
    featured: true,
    status: "Published",
    mediaIds: [],
    createdAt: "2024-03-01T09:15:00.000Z"
  },
  {
    id: "col_fast_and_furious",
    title: "Fast & Furious: The Family Speed Run",
    slug: "fast-and-furious-saga",
    description: "Quarter-mile street drags evolved into globe-trotting super-spy heists with muscle cars dropping from planes. Pure adrenaline fueled by family loyalty.",
    coverImage: "https://image.tmdb.org/t/p/w780/fiVW06jE7z9YnO4trhaMEdclSiC.jpg", // Fast X
    bannerImage: "https://image.tmdb.org/t/p/original/4XM8DUTQb3lhLemJC51Jx4a2EuA.jpg",
    category: "Franchise",
    featured: false,
    status: "Published",
    mediaIds: [],
    createdAt: "2024-03-12T16:20:00.000Z"
  },
  {
    id: "col_spooky_horror_nights",
    title: "Dark Nights: Essential Supernatural & Psychological Horror",
    slug: "spooky-horror-nights",
    description: "Turn off the lights. A handpicked lineup of chilling paranormal hauntings, relentless slashers, and claustrophobic mind terrors.",
    coverImage: "https://image.tmdb.org/t/p/w780/5gzzkxmTF1Uk00BTnFduqqmPp9F.jpg", // Conjuring / Horror
    bannerImage: "https://image.tmdb.org/t/p/original/3P52oz9HPQWxcwHOwxtyrVV0LKi.jpg",
    category: "Genre Picks",
    featured: false,
    status: "Published",
    mediaIds: [],
    createdAt: "2024-03-18T20:00:00.000Z"
  },
  {
    id: "col_sci_fi_cyberpunk",
    title: "Visions of Tomorrow: Sci-Fi & Cyberpunk Epics",
    slug: "visions-of-tomorrow-scifi",
    description: "Dystopian metropolises, synthetic androids, synthetic consciousness, and deep-space odyssey expeditions examining the fate of humanity.",
    coverImage: "https://image.tmdb.org/t/p/w780/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg", // Blade Runner 2049
    bannerImage: "https://image.tmdb.org/t/p/original/ilryDTNilGtzmgvdtu5yBf3fW9q.jpg",
    category: "Genre Picks",
    featured: false,
    status: "Published",
    mediaIds: [],
    createdAt: "2024-04-05T11:45:00.000Z"
  }
];
