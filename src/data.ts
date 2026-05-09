import { MediaItem } from './types';

export const generateMockMedia = (count: number, type: 'MOVIE' | 'TV' = 'MOVIE', seedPrefix = 'a'): MediaItem[] => {
  const titlesMovies = [
    'I Am Frankelda', 'Last Train to Fortune', 'Beast', 'Remarkably Bright Creatures',
    'No Place to Be Single', 'The Shrinking Man', 'My Dearest Assassin', 'You Can\'t Win',
    'From Within', 'Mortal Kombat 2', 'The Drama', 'TenSura Movie', 'Love in Curaçao',
    'Panda Plan', 'Normal', 'Hokum', 'Amrum', 'Deep Water', 'Busboys'
  ];
  
  const titlesTv = [
    'Legends', 'Man on Fire', 'Should I Marry A Murderer?', 'The House of the Spirits',
    'If Wishes Could Kill', 'Absolute Value of Romance', 'Half Man', 'Stranger Things',
    'Flunked', 'Unchosen', 'Ronaldinho', 'Someone Has to Die', 'Euphoria',
    'The Miniature Wife', 'Trust Me', 'Big Mistakes'
  ];

  const titles = type === 'MOVIE' ? titlesMovies : titlesTv;

  const genres = ['Action', 'Comedy', 'Drama', 'Romance', 'Sci-Fi', 'Horror', 'Thriller'];
  const countries = ['USA', 'UK', 'Japan', 'France', 'Germany', 'South Korea'];
  const networks = ['Netflix', 'Amazon', 'Disney', 'HBO Max', 'Apple TV', 'Hulu'];

  return Array.from({ length: count }).map((_, i) => ({
    id: `${type}-${i}`,
    title: titles[i % titles.length],
    year: ['2026', '2025', '2024', '2019', '2005'][i % 5],
    duration: type === 'MOVIE' ? `${80 + (i % 60)} min` : undefined,
    rating: (4 + (i % 6) + (i % 10) * 0.1).toFixed(1),
    quality: i % 7 === 0 ? 'CAM' : 'HD',
    type,
    // Add slightly different formatting parameters for picsum to get different image sets
    imageUrl: `https://picsum.photos/seed/${seedPrefix}${i}/300/450`,
    genre: genres[i % genres.length],
    country: countries[i % countries.length],
    network: networks[i % networks.length]
  }));
};

export const discoverMovies = generateMockMedia(12, 'MOVIE', 'discoverM');
export const latestMovies = generateMockMedia(24, 'MOVIE', 'latestM');
export const latestTv = generateMockMedia(24, 'TV', 'latestT');

export const latestEpisodes = Array.from({ length: 8 }).map((_, i) => ({
  id: `ep-${i}`,
  showTitle: ['High Tides', 'Legends', 'The Chestnut Man', 'Hacks', 'Citadel', 'Worst Ex Ever', 'The House of the Spirits', 'The Testaments', 'The Boys', 'Half Man', 'Daredevil: Born Again', 'Star Wars: Maul'][i],
  episodeText: `Episode ${1 + i % 10}, Season ${1 + i % 3}`,
  date: `0${1 + i % 9} MAY 2026`,
  imageUrl: `https://picsum.photos/seed/ep${i}/400/225`
}));

export const channelsData = [
  { name: 'Netflix', color: '#E50914', icon: 'NETFLIX' },
  { name: 'Amazon', color: '#00A8E1', icon: 'amazon' },
  { name: 'Disney', color: '#ffffff', icon: 'Disney+' },
  { name: 'HBO Max', color: '#5822b4', icon: 'HBO Max' },
  { name: 'Apple TV', color: '#ffffff', icon: 'tv' },
  { name: 'Hulu', color: '#1ce783', icon: 'hulu' },
  { name: 'Peacock', color: '#ffffff', icon: 'Peacock' },
  { name: 'GAIN', color: '#ffffff', icon: 'GAIN' },
  { name: 'MUBI', color: '#ffffff', icon: 'MUBI' },
  { name: 'Paramount', color: '#0064FF', icon: 'Paramount' },
  { name: 'iQIYI', color: '#00dc00', icon: 'iQIYI' },
  { name: 'Tencent Video', color: '#ff9900', icon: 'Tencent' },
];
