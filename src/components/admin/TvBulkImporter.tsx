'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Image from 'next/image';
import { isOptimizableImageSrc, optimizeImageUrl } from '../../utils/image';
import {
  Download,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Tv,
  Star,
  Calendar,
  Key,
  CheckSquare,
  Square,
  Sparkles,
  XCircle,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Layers,
  Languages,
  Globe,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { MediaItem, Season, Episode } from '../../types';
import { saveMediaItem, updateMediaItem } from '../../firebase';
import { findMatchingDuplicate, normalizeCanonicalTitle } from '../../lib/media-dedupe';
import {
  POPULAR_TMDB_LANGUAGES,
  OTHER_TMDB_LANGUAGES,
  POPULAR_LANGUAGE_NAMES,
  OTHER_TMDB_LANGUAGE_NAMES,
  resolveTmdbLanguageName,
} from '../../lib/tmdb-languages';
import {
  POPULAR_TMDB_COUNTRIES,
  OTHER_TMDB_COUNTRIES,
  POPULAR_COUNTRY_NAMES,
  OTHER_COUNTRY_NAMES,
  resolveTmdbCountryName,
} from '../../lib/tmdb-countries';
import { getVidRiftTvUrl } from '../../lib/vidrift';
import { getVidBoltTvUrl } from '../../lib/vidbolt';

type TvEmbedProviderKey = 'vidrift' | 'vidbolt';
const TV_EMBED_PROVIDERS: { key: TvEmbedProviderKey; label: string }[] = [
  { key: 'vidrift', label: 'VidRift' },
  { key: 'vidbolt', label: 'VidBolt' },
];

interface TvBulkImporterProps {
  existingMedia: MediaItem[];
  onRefresh: () => void;
  onGoToTvShows?: () => void;
}

type TvSortMode = 'top_rated' | 'popular' | 'latest';

interface SeasonSummary {
  seasonNumber: number;
  episodeCount: number;
  airDate: string;
}

interface PreviewTvShow {
  tmdbId: string;
  imdbId: string;
  title: string;
  year: string;
  releaseDate: string;
  rating: string;
  voteCount: number;
  genres: string[];
  country: string;
  network: string;
  language: string;
  duration: string;
  description: string;
  imageUrl: string;
  bannerUrl: string;
  trailerUrl: string;
  cast: string[];
  seasonsSummary: SeasonSummary[];
  totalEpisodes: number;
  existingId?: string;
  existingItem?: MediaItem;
  isDuplicate: boolean;
  missingSeasons: boolean;
  selected: boolean;
  importStatus?: 'pending' | 'importing' | 'done' | 'error';
  errorMsg?: string;
}

const TMDB_TV_GENRE_MAP: Record<number, string> = {
  10759: 'Action',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  10762: 'Family',
  9648: 'Mystery',
  10763: 'Drama',
  10764: 'Drama',
  10765: 'Sci-Fi',
  10766: 'Drama',
  10767: 'Comedy',
  10768: 'War',
  37: 'Western',
};

const QUICK_YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2015, 2010, 2005];

function normalizeTvGenreName(name: string): string {
  const n = name.trim();
  if (n === 'Science Fiction' || n === 'Sci-Fi & Fantasy') return 'Sci-Fi';
  if (n === 'Action & Adventure') return 'Action';
  if (n === 'War & Politics') return 'War';
  return n;
}

function normalizeNetworkName(name: string): string | null {
  const n = name.toLowerCase();
  if (n.includes('netflix')) return 'Netflix';
  if (/\bhbo\b|\bmax\b/.test(n)) return 'HBO';
  if (n.includes('amazon') || n.includes('prime video')) return 'Amazon Prime';
  if (n.includes('hulu')) return 'Hulu';
  if (n.includes('disney')) return 'Disney+';
  if (n.includes('apple')) return 'Apple TV+';
  if (/\bamc\b/.test(n)) return 'AMC';
  if (/\bbbc\b/.test(n)) return 'BBC';
  if (n.includes('paramount')) return 'Paramount+';
  if (n.includes('peacock')) return 'Peacock';
  if (n.includes('showtime')) return 'Showtime';
  if (n.includes('starz')) return 'Starz';
  if (/\bcw\b/.test(n)) return 'The CW';
  return null;
}

function hasAnyTvEpisodes(item?: MediaItem): boolean {
  if (!item?.seasons || item.seasons.length === 0) return false;
  return item.seasons.some((s) => Array.isArray(s.episodes) && s.episodes.length > 0);
}

export default function TvBulkImporter({
  existingMedia,
  onRefresh,
  onGoToTvShows,
}: TvBulkImporterProps) {
  const [tmdbApiKey, setTmdbApiKey] = useState('');
  const [useYearFilter, setUseYearFilter] = useState<boolean>(true);
  const [year, setYear] = useState<number>(2020);
  const [count, setCount] = useState<number>(50);
  const [sortMode, setSortMode] = useState<TvSortMode>('top_rated');
  const [minVotes, setMinVotes] = useState<number>(150);
  const [quality, setQuality] = useState<'HD' | 'CAM'>('HD');
  const [status, setStatus] = useState<'Published' | 'Draft'>('Published');
  const [sourceLanguageCode, setSourceLanguageCode] = useState<string>('');
  const [uploadLanguage, setUploadLanguage] = useState<string>('AUTO');
  const [sourceCountryCode, setSourceCountryCode] = useState<string>('');
  const [uploadCountry, setUploadCountry] = useState<string>('AUTO');
  const [fetchEpisodeDetails, setFetchEpisodeDetails] = useState<boolean>(true);
  const [enabledProviders, setEnabledProviders] = useState<Record<TvEmbedProviderKey, boolean>>({
    vidrift: true,
    vidbolt: true,
  });

  const [isFetching, setIsFetching] = useState(false);
  const [fetchProgress, setFetchProgress] = useState({ current: 0, total: 0 });
  const [previewList, setPreviewList] = useState<PreviewTvShow[]>([]);
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});

  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({ done: 0, total: 0, failed: 0 });

  const abortRef = useRef<AbortController | null>(null);
  const cancelImportRef = useRef<boolean>(false);

  useEffect(() => {
    const saved = localStorage.getItem('tmdbApiKey') || '';
    setTmdbApiKey(saved);
  }, []);

  const handleSaveApiKey = (val: string) => {
    setTmdbApiKey(val);
    const trimmed = val.trim();
    if (trimmed) {
      localStorage.setItem('tmdbApiKey', trimmed);
    } else {
      localStorage.removeItem('tmdbApiKey');
    }
  };

  const { existingByTmdbId, existingByTitleYear, existingTvList } = useMemo(() => {
    const tmdbMap = new Map<string, MediaItem>();
    const titleYearMap = new Map<string, MediaItem>();
    const tvList: MediaItem[] = [];
    for (const item of existingMedia) {
      if (item.type !== 'TV') continue;
      tvList.push(item);
      if (item.tmdbId) {
        tmdbMap.set(String(item.tmdbId).trim(), item);
      }
      if (item.title) {
        titleYearMap.set(`${normalizeCanonicalTitle(item.title)}::${String(item.year || '').trim()}`, item);
      }
    }
    return { existingByTmdbId: tmdbMap, existingByTitleYear: titleYearMap, existingTvList: tvList };
  }, [existingMedia]);

  const buildTmdbAuth = (rawKey: string) => {
    const trimmed = rawKey.trim();
    const isBearer = trimmed.startsWith('eyJ');
    const headers: HeadersInit | undefined = isBearer
      ? { Authorization: `Bearer ${trimmed}` }
      : undefined;
    const keyParam = isBearer ? '' : `&api_key=${encodeURIComponent(trimmed)}`;
    return { headers, keyParam };
  };

  const handleShowLanguageChange = (tmdbId: string, nextLanguage: string) => {
    setPreviewList((prev) =>
      prev.map((m) => (m.tmdbId === tmdbId ? { ...m, language: nextLanguage } : m))
    );
  };

  const handleShowCountryChange = (tmdbId: string, nextCountry: string) => {
    setPreviewList((prev) =>
      prev.map((m) => (m.tmdbId === tmdbId ? { ...m, country: nextCountry } : m))
    );
  };

  const handleFetchTvShows = async () => {
    const key = tmdbApiKey.trim();
    if (!key) {
      toast.error('Please enter your TMDB API Key first.');
      return;
    }

    if (useYearFilter && (year < 1950 || year > new Date().getFullYear() + 2)) {
      toast.error('Please enter a valid first-air year.');
      return;
    }

    localStorage.setItem('tmdbApiKey', key);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsFetching(true);
    setPreviewList([]);
    setExpandedRows({});
    setFetchProgress({ current: 0, total: count });

    try {
      const { headers, keyParam } = buildTmdbAuth(key);
      const sortParam =
        sortMode === 'top_rated'
          ? 'vote_average.desc'
          : sortMode === 'latest'
            ? 'first_air_date.desc'
            : 'popularity.desc';

      const pagesNeeded = Math.ceil(count / 20);
      const discoveredRaw: any[] = [];
      const seenIds = new Set<number>();

      for (let page = 1; page <= pagesNeeded; page++) {
        if (controller.signal.aborted) break;

        const yearParam = useYearFilter ? `&first_air_date_year=${year}` : '';
        const voteFilter =
          (sortMode === 'top_rated' || sortMode === 'latest') && minVotes > 0
            ? `&vote_count.gte=${minVotes}`
            : '';
        const langFilter = sourceLanguageCode
          ? `&with_original_language=${encodeURIComponent(sourceLanguageCode)}`
          : '';
        const countryFilter = sourceCountryCode
          ? `&with_origin_country=${encodeURIComponent(sourceCountryCode)}`
          : '';
        const url = `https://api.themoviedb.org/3/discover/tv?sort_by=${sortParam}${yearParam}${voteFilter}${langFilter}${countryFilter}&include_adult=false&language=en-US&page=${page}${keyParam}`;
        const res = await fetch(url, { headers, signal: controller.signal });
        const json = await res.json();

        if (!res.ok || json.status_message) {
          throw new Error(json.status_message || `TMDB HTTP ${res.status}`);
        }

        const results: any[] = Array.isArray(json.results) ? json.results : [];
        if (results.length === 0) break;

        for (const r of results) {
          if (!r?.id || seenIds.has(r.id)) continue;
          seenIds.add(r.id);
          discoveredRaw.push(r);
          if (discoveredRaw.length >= count) break;
        }

        if (page >= (json.total_pages || 1) || discoveredRaw.length >= count) {
          break;
        }
      }

      if (discoveredRaw.length === 0) {
        toast.error(`No TV shows found${useYearFilter ? ` for ${year}` : ''}. Try lowering Min Votes or changing Country/Language.`);
        setIsFetching(false);
        return;
      }

      setFetchProgress({ current: 0, total: discoveredRaw.length });

      const mappedShows: PreviewTvShow[] = [];
      const batchSize = 5;

      for (let i = 0; i < discoveredRaw.length; i += batchSize) {
        if (controller.signal.aborted) break;
        const batch = discoveredRaw.slice(i, i + batchSize);

        const batchResults = await Promise.all(
          batch.map(async (basic): Promise<PreviewTvShow> => {
            const tmdbId = String(basic.id);
            let details: any = null;

            try {
              const detailRes = await fetch(
                `https://api.themoviedb.org/3/tv/${tmdbId}?append_to_response=credits,videos,external_ids,watch/providers${keyParam}`,
                { headers, signal: controller.signal }
              );
              if (detailRes.ok) {
                details = await detailRes.json();
              }
            } catch {
              // Fall back to discover payload
            }

            const title = String(details?.name || basic.name || 'Untitled').trim().slice(0, 200);
            const releaseDate = String(
              details?.first_air_date || basic.first_air_date || (useYearFilter ? `${year}-01-01` : '')
            );
            const resolvedYear = releaseDate ? releaseDate.slice(0, 4) : String(year);
            const voteAvg = Number(details?.vote_average ?? basic.vote_average ?? 0);
            const rating = voteAvg > 0 ? voteAvg.toFixed(1) : '';
            const imdbId = String(details?.external_ids?.imdb_id || '').trim();

            const genres: string[] =
              Array.isArray(details?.genres) && details.genres.length > 0
                ? details.genres
                    .slice(0, 3)
                    .map((g: any) => normalizeTvGenreName(String(g?.name || '')))
                    .filter(Boolean)
                : Array.isArray(basic.genre_ids)
                  ? basic.genre_ids
                      .slice(0, 3)
                      .map((gid: number) => TMDB_TV_GENRE_MAP[gid])
                      .filter(Boolean)
                  : [];

            const rawCountry =
              details?.production_countries?.[0]?.iso_3166_1 ||
              details?.origin_country?.[0] ||
              basic.origin_country?.[0] ||
              sourceCountryCode ||
              '';
            const country = resolveTmdbCountryName(rawCountry);

            const networkCandidates: string[] = [
              ...(Array.isArray(details?.networks)
                ? details.networks.map((n: any) => n?.name).filter(Boolean)
                : []),
              ...(Array.isArray(details?.['watch/providers']?.results?.US?.flatrate)
                ? details['watch/providers'].results.US.flatrate
                    .map((p: any) => p?.provider_name)
                    .filter(Boolean)
                : []),
            ];

            let network = '';
            for (const candidate of networkCandidates) {
              const matched = normalizeNetworkName(candidate);
              if (matched) {
                network = matched;
                break;
              }
            }
            if (!network && Array.isArray(details?.networks) && details.networks.length > 0) {
              network = 'Other';
            }

            const rawLang = String(details?.original_language || basic.original_language || '').toLowerCase();
            const language = resolveTmdbLanguageName(rawLang);

            let duration = '';
            const runMins =
              (Array.isArray(details?.episode_run_time) && details.episode_run_time[0]) ||
              details?.last_episode_to_air?.runtime ||
              0;
            if (runMins > 0) {
              const hrs = Math.floor(runMins / 60);
              const mins = runMins % 60;
              duration = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
            }

            const ytVideos = Array.isArray(details?.videos?.results)
              ? details.videos.results.filter((v: any) => v?.site === 'YouTube' && v?.key)
              : [];
            const bestTrailer =
              ytVideos.find((v: any) => v.type === 'Trailer' && v.official) ||
              ytVideos.find((v: any) => v.type === 'Trailer') ||
              ytVideos[0];

            const cast = Array.isArray(details?.credits?.cast)
              ? details.credits.cast.slice(0, 7).map((c: any) => c.name).filter(Boolean)
              : [];

            const posterPath = details?.poster_path || basic.poster_path;
            const backdropPath = details?.backdrop_path || basic.backdrop_path;
            const imageUrl = posterPath
              ? `https://image.tmdb.org/t/p/w500${posterPath}`
              : backdropPath
                ? `https://image.tmdb.org/t/p/w500${backdropPath}`
                : '/logo.png';
            const bannerUrl = backdropPath ? `https://image.tmdb.org/t/p/w1280${backdropPath}` : imageUrl;

            // Regular seasons only (skip season 0 specials; cap at 50 for Firestore rules)
            const rawSeasons: any[] = Array.isArray(details?.seasons)
              ? details.seasons.filter((s: any) => Number(s?.season_number) >= 1 && Number(s?.episode_count) > 0)
              : [];
            const seasonsSummary: SeasonSummary[] =
              rawSeasons.length > 0
                ? rawSeasons
                    .sort((a, b) => Number(a.season_number) - Number(b.season_number))
                    .slice(0, 50)
                    .map((s) => ({
                      seasonNumber: Number(s.season_number),
                      episodeCount: Number(s.episode_count),
                      airDate: String(s.air_date || ''),
                    }))
                : [{ seasonNumber: 1, episodeCount: 1, airDate: releaseDate }];

            const totalEpisodes = seasonsSummary.reduce((acc, s) => acc + s.episodeCount, 0);

            const existingMatch =
              existingByTmdbId.get(tmdbId) ||
              existingByTitleYear.get(`${normalizeCanonicalTitle(title)}::${resolvedYear}`) ||
              findMatchingDuplicate(
                { type: 'TV', title, year: resolvedYear, releaseDate, tmdbId },
                existingTvList
              ) ||
              undefined;
            const isDuplicate = Boolean(existingMatch);
            const missingSeasons = Boolean(existingMatch && !hasAnyTvEpisodes(existingMatch));

            return {
              tmdbId,
              imdbId,
              title,
              year: resolvedYear,
              releaseDate,
              rating,
              voteCount: Number(details?.vote_count ?? basic.vote_count ?? 0),
              genres,
              country,
              network,
              language,
              duration,
              description: String(details?.overview || basic.overview || '').slice(0, 5000),
              imageUrl,
              bannerUrl,
              trailerUrl: bestTrailer?.key ? `https://www.youtube.com/watch?v=${bestTrailer.key}` : '',
              cast,
              seasonsSummary,
              totalEpisodes,
              existingId: existingMatch?.id,
              existingItem: existingMatch,
              isDuplicate,
              missingSeasons,
              selected: !isDuplicate,
              importStatus: 'pending',
            };
          })
        );

        mappedShows.push(...batchResults);
        setPreviewList([...mappedShows]);
        setFetchProgress({ current: mappedShows.length, total: discoveredRaw.length });
      }

      if (!controller.signal.aborted) {
        const newCount = mappedShows.filter((m) => !m.isDuplicate).length;
        toast.success(
          `Loaded ${mappedShows.length} TV shows with seasons (${newCount} new).`
        );
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.error('TMDB TV bulk fetch error:', err);
        toast.error(err?.message || 'Failed to fetch TV shows from TMDB.');
      }
    } finally {
      setIsFetching(false);
    }
  };

  const selectedShows = useMemo(
    () => previewList.filter((m) => m.selected && m.importStatus !== 'done'),
    [previewList]
  );

  const missingSeasonsExistingCount = useMemo(
    () => previewList.filter((m) => m.isDuplicate && m.missingSeasons).length,
    [previewList]
  );

  const toggleSelectAllNew = (checked: boolean) => {
    setPreviewList((prev) =>
      prev.map((m) =>
        m.isDuplicate || m.importStatus === 'done' ? m : { ...m, selected: checked }
      )
    );
  };

  const selectExistingMissing = () => {
    setPreviewList((prev) =>
      prev.map((m) =>
        m.importStatus === 'done'
          ? m
          : m.isDuplicate && m.missingSeasons
            ? { ...m, selected: true }
            : m
      )
    );
    toast.success('Selected existing TV shows missing episodes.');
  };

  const toggleItem = (tmdbId: string) => {
    setPreviewList((prev) =>
      prev.map((m) => (m.tmdbId === tmdbId ? { ...m, selected: !m.selected } : m))
    );
  };

  const toggleRowExpanded = (tmdbId: string) => {
    setExpandedRows((prev) => ({ ...prev, [tmdbId]: !prev[tmdbId] }));
  };

  const buildSeasonsForShow = async (show: PreviewTvShow): Promise<Season[]> => {
    const { headers, keyParam } = buildTmdbAuth(tmdbApiKey);
    const cappedSummaries = show.seasonsSummary.slice(0, 50);

    // Keep total episodes within Firestore 1MB doc limit safely (~800 episodes max)
    const MAX_EPISODES_PER_DOC = 800;
    let remainingBudget = MAX_EPISODES_PER_DOC;

    const shouldFetchNames = fetchEpisodeDetails && cappedSummaries.length <= 20;
    const seasonDetailsMap = new Map<number, any[]>();

    if (shouldFetchNames && keyParam !== undefined) {
      for (let i = 0; i < cappedSummaries.length; i += 5) {
        const batch = cappedSummaries.slice(i, i + 5);
        await Promise.all(
          batch.map(async (sum) => {
            try {
              const res = await fetch(
                `https://api.themoviedb.org/3/tv/${show.tmdbId}/season/${sum.seasonNumber}?language=en-US${keyParam}`,
                { headers }
              );
              if (res.ok) {
                const json = await res.json();
                if (Array.isArray(json.episodes)) {
                  seasonDetailsMap.set(sum.seasonNumber, json.episodes);
                }
              }
            } catch {
              // Fall back to Episode 1..N numbering
            }
          })
        );
      }
    }

    const builtSeasons: Season[] = [];
    for (const sum of cappedSummaries) {
      if (remainingBudget <= 0) break;
      const tmdbEpisodes = seasonDetailsMap.get(sum.seasonNumber);
      const targetCount = Math.min(sum.episodeCount, remainingBudget);
      const episodes: Episode[] = [];

      const buildEpPlayers = (seasonNumber: number, episodeNumber: number) => ({
        vidrift: enabledProviders.vidrift ? getVidRiftTvUrl(show.tmdbId, seasonNumber, episodeNumber) : '',
        vidbolt: enabledProviders.vidbolt ? getVidBoltTvUrl(show.tmdbId, seasonNumber, episodeNumber) : '',
      });

      if (tmdbEpisodes && tmdbEpisodes.length > 0) {
        for (const ep of tmdbEpisodes.slice(0, targetCount)) {
          const epNum = Math.max(1, Number(ep?.episode_number) || episodes.length + 1);
          const runtimeMins = Number(ep?.runtime) || 0;
          const epDuration = runtimeMins > 0 ? `${runtimeMins}m` : '';
          episodes.push({
            title: String(ep?.name || `Episode ${epNum}`).slice(0, 180),
            episodeNumber: epNum,
            releaseDate: String(ep?.air_date || ''),
            overview: ep?.overview ? String(ep.overview).slice(0, 500) : '',
            stillUrl: ep?.still_path ? `https://image.tmdb.org/t/p/w500${ep.still_path}` : '',
            duration: epDuration,
            videoUrl: '',
            subtitleUrl: '',
            subtitle_vtt: '',
            players: buildEpPlayers(sum.seasonNumber, epNum),
          });
        }
      } else {
        for (let epNum = 1; epNum <= targetCount; epNum++) {
          episodes.push({
            title: `Episode ${epNum}`,
            episodeNumber: epNum,
            releaseDate: sum.airDate || '',
            videoUrl: '',
            subtitleUrl: '',
            subtitle_vtt: '',
            players: buildEpPlayers(sum.seasonNumber, epNum),
          });
        }
      }

      if (episodes.length > 0) {
        builtSeasons.push({
          seasonNumber: sum.seasonNumber,
          episodes,
        });
        remainingBudget -= episodes.length;
      }
    }

    return builtSeasons;
  };

  const handleBulkImport = async () => {
    if (selectedShows.length === 0) {
      toast.error('Select at least one TV show to import.');
      return;
    }

    cancelImportRef.current = false;
    setIsImporting(true);
    const total = selectedShows.length;
    let done = 0;
    let failed = 0;
    setImportProgress({ done: 0, total, failed: 0 });

    const queue = [...selectedShows];

    for (const show of queue) {
      if (cancelImportRef.current) {
        toast('Import stopped by user.', { icon: '⏹️' });
        break;
      }

      setPreviewList((prev) =>
        prev.map((m) => (m.tmdbId === show.tmdbId ? { ...m, importStatus: 'importing' } : m))
      );

      try {
        const seasons = await buildSeasonsForShow(show);
        const resolvedTmdbId = String(show.existingItem?.tmdbId || show.tmdbId || '')
          .trim()
          .replace(/[^0-9]/g, '');
        const slug =
          resolvedTmdbId ||
          `${show.title} ${show.year} ${quality}`
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '');

        const resolvedLanguage =
          uploadLanguage !== 'AUTO' ? uploadLanguage : show.language;
        const resolvedCountry =
          uploadCountry !== 'AUTO' ? uploadCountry : show.country;

        if (show.existingId && show.existingItem) {
          const existing = show.existingItem;
          const mergedPayload = {
            ...existing,
            title: existing.title || show.title,
            type: 'TV' as const,
            tmdbId: existing.tmdbId || show.tmdbId,
            imageUrl: existing.imageUrl || show.imageUrl,
            bannerUrl: existing.bannerUrl || show.bannerUrl,
            rating: existing.rating || show.rating,
            year: existing.year || show.year,
            releaseDate: existing.releaseDate || show.releaseDate,
            quality: existing.quality || quality,
            genre: existing.genre || show.genres[0] || '',
            genres: existing.genres && existing.genres.length > 0 ? existing.genres : show.genres,
            country:
              uploadCountry !== 'AUTO'
                ? uploadCountry
                : existing.country || show.country,
            network: existing.network || show.network,
            language:
              uploadLanguage !== 'AUTO'
                ? uploadLanguage
                : existing.language || show.language,
            duration: existing.duration || show.duration,
            description: existing.description || show.description,
            cast: existing.cast && existing.cast.length > 0 ? existing.cast : show.cast,
            trailerUrl: existing.trailerUrl || show.trailerUrl,
            slug: resolvedTmdbId || existing.slug || slug,
            status: existing.status || status,
            isUpcoming: false,
            seasons: seasons.length > 0 ? seasons : existing.seasons || [],
          };
          await updateMediaItem(show.existingId, mergedPayload);
        } else {
          const payload = {
            title: show.title,
            type: 'TV' as const,
            tmdbId: show.tmdbId,
            imageUrl: show.imageUrl,
            bannerUrl: show.bannerUrl,
            rating: show.rating,
            year: show.year,
            releaseDate: show.releaseDate,
            quality,
            genre: show.genres[0] || '',
            genres: show.genres,
            country: resolvedCountry,
            network: show.network,
            language: resolvedLanguage,
            duration: show.duration,
            description: show.description,
            cast: show.cast,
            trailerUrl: show.trailerUrl,
            slug,
            status,
            featured: false,
            trending: false,
            isUpcoming: false,
            videoUrl: '',
            seasons,
          };

          await saveMediaItem(payload, { onDuplicate: 'skip' });
        }

        done += 1;

        setPreviewList((prev) =>
          prev.map((m) =>
            m.tmdbId === show.tmdbId
              ? {
                  ...m,
                  importStatus: 'done',
                  selected: false,
                  isDuplicate: true,
                  missingSeasons: false,
                }
              : m
          )
        );
      } catch (err: any) {
        failed += 1;
        const msg = err?.message || 'Failed to save';
        setPreviewList((prev) =>
          prev.map((m) =>
            m.tmdbId === show.tmdbId
              ? { ...m, importStatus: 'error', errorMsg: msg }
              : m
          )
        );
        if (msg.toLowerCase().includes('quota') || msg.toLowerCase().includes('permission')) {
          toast.error(`Import stopped: ${msg}`);
          setImportProgress({ done, total, failed });
          break;
        }
      }

      setImportProgress({ done, total, failed });
    }

    setIsImporting(false);
    if (done > 0) {
      onRefresh();
      toast.success(
        failed > 0
          ? `Saved ${done} TV shows with seasons (${failed} failed).`
          : `Successfully saved ${done} TV shows with all seasons & episodes!`
      );
    } else if (failed > 0) {
      toast.error(`Failed to import ${failed} TV shows.`);
    }
  };

  return (
    <div className="flex flex-col gap-6 w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Tv className="w-6 h-6 text-green-500" />
            TV Show Bulk Importer (Seasons &amp; Episodes)
          </h2>
          <p className="text-gray-400 text-sm mt-1">
            Fetch Top TV Shows by year, country or all-time with auto-fetched Seasons, Episodes, Network, Trailers &amp; Cast.
          </p>
        </div>

        {onGoToTvShows && (
          <button
            type="button"
            onClick={onGoToTvShows}
            className="px-4 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-gray-200 transition-colors self-start md:self-auto"
          >
            View TV Shows List
          </button>
        )}
      </div>

      {/* Configuration Card */}
      <div className="bg-[#18181b] border border-[#2a2a2a] rounded-2xl p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="lg:col-span-2">
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 mb-2">
              <Key className="w-3.5 h-3.5 text-yellow-400" />
              TMDB API Key (or Read Access Token)
            </label>
            <input
              type="password"
              value={tmdbApiKey}
              onChange={(e) => handleSaveApiKey(e.target.value)}
              placeholder="Paste your TMDB v3 API Key or v4 Bearer Token"
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-green-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-green-400" />
                First Air Year
              </label>
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useYearFilter}
                  onChange={(e) => setUseYearFilter(e.target.checked)}
                  className="accent-green-600 w-3.5 h-3.5 rounded"
                />
                Filter Year
              </label>
            </div>
            <input
              type="number"
              min={1950}
              max={new Date().getFullYear() + 2}
              value={year}
              disabled={!useYearFilter}
              onChange={(e) => setYear(Number(e.target.value) || 2020)}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-green-500 disabled:opacity-50"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              TV Show Count
            </label>
            <select
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-green-500"
            >
              <option value={20}>Top 20 TV Shows</option>
              <option value={50}>Top 50 TV Shows</option>
              <option value={100}>Top 100 TV Shows</option>
              <option value={150}>Top 150 TV Shows</option>
              <option value={200}>Top 200 TV Shows</option>
            </select>
          </div>
        </div>

        {/* Quick Year Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-gray-400 mr-1">Quick Years:</span>
          <button
            type="button"
            onClick={() => setUseYearFilter(false)}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors border ${
              !useYearFilter
                ? 'bg-green-600 text-white border-green-500'
                : 'bg-[#111111] text-gray-300 border-[#2a2a2a] hover:border-gray-500 hover:text-white'
            }`}
          >
            All-Time Top
          </button>
          {QUICK_YEARS.map((y) => (
            <button
              key={y}
              type="button"
              onClick={() => {
                setUseYearFilter(true);
                setYear(y);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors border ${
                useYearFilter && year === y
                  ? 'bg-green-600 text-white border-green-500'
                  : 'bg-[#111111] text-gray-300 border-[#2a2a2a] hover:border-gray-500 hover:text-white'
              }`}
            >
              {y}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-[#2a2a2a]">
          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">
              Ranking Mode
            </label>
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as TvSortMode)}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-green-500"
            >
              <option value="top_rated">Top Rated (IMDb / Vote Avg)</option>
              <option value="popular">Most Popular</option>
              <option value="latest">Latest First Air Date</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">
              Min Votes Filter
            </label>
            <select
              value={minVotes}
              onChange={(e) => setMinVotes(Number(e.target.value))}
              disabled={sortMode === 'popular'}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-green-500 disabled:opacity-50"
            >
              <option value={0}>Any (0+ votes)</option>
              <option value={25}>25+ votes</option>
              <option value={75}>75+ votes</option>
              <option value={150}>150+ votes (Recommended)</option>
              <option value={300}>300+ votes (Major Series)</option>
              <option value={1000}>1000+ votes (Hits)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">
              Quality &amp; Status
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value as 'HD' | 'CAM')}
                className="bg-[#111111] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-green-500"
              >
                <option value="HD">HD</option>
                <option value="CAM">CAM</option>
              </select>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'Published' | 'Draft')}
                className="bg-[#111111] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-green-500"
              >
                <option value="Published">Published</option>
                <option value="Draft">Draft</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col justify-end">
            <label className="flex items-center gap-2.5 text-xs font-medium text-gray-300 cursor-pointer mb-2.5">
              <input
                type="checkbox"
                checked={fetchEpisodeDetails}
                onChange={(e) => setFetchEpisodeDetails(e.target.checked)}
                className="accent-green-600 w-4 h-4 rounded"
              />
              Fetch real episode titles &amp; air dates
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleFetchTvShows}
                disabled={isFetching || isImporting}
                className="flex-1 bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white font-bold px-5 py-2.5 rounded-xl flex items-center justify-center gap-2 text-sm transition-colors"
              >
                {isFetching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Fetching ({fetchProgress.current}/{fetchProgress.total})
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    Fetch Top {count} ({useYearFilter ? year : 'All-Time'})
                  </>
                )}
              </button>

              {isFetching && (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="px-3 py-2.5 rounded-xl bg-[#222222] hover:bg-[#2a2a2a] text-gray-200 text-xs font-bold"
                >
                  Stop
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Language Selection (TMDB Fetch Filter + Upload Assignment) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#2a2a2a]">
          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 mb-2">
              <Languages className="w-3.5 h-3.5 text-sky-400" />
              TMDB Fetch Language Filter
            </label>
            <select
              value={sourceLanguageCode}
              onChange={(e) => setSourceLanguageCode(e.target.value)}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-green-500"
            >
              <option value="">All Languages (Any Original Language)</option>
              <optgroup label="Popular Languages">
                {POPULAR_TMDB_LANGUAGES.map((lang) => (
                  <option key={`tv-src-pop-${lang.code}`} value={lang.code}>
                    {lang.name} ({lang.code})
                  </option>
                ))}
              </optgroup>
              <optgroup label="All TMDB Languages (A–Z)">
                {OTHER_TMDB_LANGUAGES.map((lang) => (
                  <option key={`tv-src-all-${lang.code}`} value={lang.code}>
                    {lang.name} ({lang.code})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 mb-2">
              <Languages className="w-3.5 h-3.5 text-emerald-400" />
              Upload Language (Saved to Website)
            </label>
            <select
              value={uploadLanguage}
              onChange={(e) => setUploadLanguage(e.target.value)}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-green-500"
            >
              <option value="AUTO">Auto (Detect from TMDB)</option>
              <optgroup label="Popular Languages">
                {POPULAR_LANGUAGE_NAMES.map((name) => (
                  <option key={`tv-up-pop-${name}`} value={name}>
                    {name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="All TMDB Languages (A–Z)">
                {OTHER_TMDB_LANGUAGE_NAMES.map((name) => (
                  <option key={`tv-up-all-${name}`} value={name}>
                    {name}
                  </option>
                ))}
              </optgroup>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>

        {/* Country Selection (TMDB Fetch Filter + Upload Assignment) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#2a2a2a]">
          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 mb-2">
              <Globe className="w-3.5 h-3.5 text-sky-400" />
              TMDB Fetch Country Filter
            </label>
            <select
              value={sourceCountryCode}
              onChange={(e) => setSourceCountryCode(e.target.value)}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-green-500"
            >
              <option value="">All Countries (Any Origin Country)</option>
              <optgroup label="Popular Countries">
                {POPULAR_TMDB_COUNTRIES.map((country) => (
                  <option key={`tv-src-country-pop-${country.code}`} value={country.code}>
                    {country.name} ({country.code})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Other Countries (A–Z)">
                {OTHER_TMDB_COUNTRIES.map((country) => (
                  <option key={`tv-src-country-other-${country.code}`} value={country.code}>
                    {country.name} ({country.code})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 mb-2">
              <Globe className="w-3.5 h-3.5 text-emerald-400" />
              Upload Country (Saved to Website)
            </label>
            <select
              value={uploadCountry}
              onChange={(e) => setUploadCountry(e.target.value)}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-green-500"
            >
              <option value="AUTO">Auto (Detect from TMDB)</option>
              <optgroup label="Popular Countries">
                {POPULAR_COUNTRY_NAMES.map((name) => (
                  <option key={`tv-up-country-pop-${name}`} value={name}>
                    {name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Other Countries (A–Z)">
                {OTHER_COUNTRY_NAMES.map((name) => (
                  <option key={`tv-up-country-other-${name}`} value={name}>
                    {name}
                  </option>
                ))}
              </optgroup>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>

        {/* Auto-Fill Embed Servers */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#2a2a2a]">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
            Auto-Fill Episode Embed Servers ({Object.values(enabledProviders).filter(Boolean).length}/{TV_EMBED_PROVIDERS.length})
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {TV_EMBED_PROVIDERS.map((p) => {
              const active = enabledProviders[p.key];
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() =>
                    setEnabledProviders((prev) => ({ ...prev, [p.key]: !prev[p.key] }))
                  }
                  className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                      : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Preview & Import List */}
      {previewList.length > 0 && (
        <div className="bg-[#18181b] border border-[#2a2a2a] rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#2a2a2a] flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#141417]">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isImporting}
                onClick={() => toggleSelectAllNew(true)}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-bold text-gray-200 flex items-center gap-1.5"
              >
                <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
                Select All New
              </button>
              <button
                type="button"
                disabled={isImporting}
                onClick={() => toggleSelectAllNew(false)}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-bold text-gray-300 flex items-center gap-1.5"
              >
                <Square className="w-3.5 h-3.5" />
                Deselect All
              </button>
              {missingSeasonsExistingCount > 0 && (
                <button
                  type="button"
                  disabled={isImporting}
                  onClick={selectExistingMissing}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-bold text-amber-300 flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Fill Episodes ({missingSeasonsExistingCount} existing)
                </button>
              )}
              <span className="text-xs text-gray-400 font-medium">
                {selectedShows.length} selected • {previewList.length} loaded
              </span>
            </div>

            <div className="flex items-center gap-3">
              {isImporting && (
                <div className="text-xs font-bold text-emerald-400">
                  Saving {importProgress.done}/{importProgress.total}
                  {importProgress.failed > 0 ? ` (${importProgress.failed} failed)` : ''}
                </div>
              )}

              {isImporting ? (
                <button
                  type="button"
                  onClick={() => {
                    cancelImportRef.current = true;
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-bold flex items-center gap-2"
                >
                  <XCircle className="w-4 h-4" />
                  Stop Import
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleBulkImport}
                  disabled={selectedShows.length === 0 || isFetching}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 transition-colors shadow-lg shadow-emerald-950/40"
                >
                  <Download className="w-4 h-4" />
                  Save {selectedShows.length} TV Shows + Seasons
                </button>
              )}
            </div>
          </div>

          {isImporting && importProgress.total > 0 && (
            <div className="w-full h-1.5 bg-[#111111]">
              <div
                className="h-full bg-emerald-500 transition-all duration-200"
                style={{
                  width: `${Math.round(((importProgress.done + importProgress.failed) / importProgress.total) * 100)}%`,
                }}
              />
            </div>
          )}

          <div className="max-h-[600px] overflow-y-auto divide-y divide-white/5">
            {previewList.map((show, idx) => {
              const isExpanded = Boolean(expandedRows[show.tmdbId]);

              return (
                <div key={show.tmdbId} className={show.selected ? 'bg-white/[0.02]' : ''}>
                  <div
                    onClick={() => {
                      if (!isImporting && show.importStatus !== 'done') {
                        toggleItem(show.tmdbId);
                      }
                    }}
                    className={`flex items-center gap-3 sm:gap-4 p-3 sm:p-4 transition-colors ${
                      show.importStatus !== 'done' && !isImporting ? 'cursor-pointer hover:bg-white/5' : ''
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={show.selected}
                      disabled={isImporting || show.importStatus === 'done'}
                      onChange={() => {}}
                      aria-label={`Select ${show.title}`}
                      className="accent-emerald-500 w-4 h-4 shrink-0"
                    />

                    <span className="text-xs font-mono text-gray-500 w-7 shrink-0 text-right">
                      #{idx + 1}
                    </span>

                    <div className="relative w-10 h-14 rounded overflow-hidden bg-[#222222] shrink-0">
                      {isOptimizableImageSrc(optimizeImageUrl(show.imageUrl, 'thumb')) && (
                        <Image
                          src={optimizeImageUrl(show.imageUrl, 'thumb')}
                          alt={show.title}
                          width={40}
                          height={60}
                          sizes="40px"
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white text-sm truncate">
                          {show.title}
                        </span>
                        <span className="text-xs text-gray-400">({show.year})</span>
                        {show.rating && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-yellow-400">
                            <Star className="w-3 h-3 fill-yellow-400" />
                            {show.rating}
                          </span>
                        )}
                        {show.network && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-green-600/20 text-green-300 border border-green-500/20">
                            {show.network}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-gray-400 mt-0.5 truncate flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1 text-gray-300 font-medium">
                          <Layers className="w-3 h-3 text-emerald-400" />
                          {show.seasonsSummary.length} Seasons • {show.totalEpisodes} Eps
                        </span>
                        <span>• {show.genres.join(', ') || 'TV Show'}</span>
                        {(uploadCountry !== 'AUTO' ? uploadCountry : show.country) && (
                          <span>• {uploadCountry !== 'AUTO' ? uploadCountry : show.country}</span>
                        )}
                        {(uploadLanguage !== 'AUTO' ? uploadLanguage : show.language) && (
                          <span>• {uploadLanguage !== 'AUTO' ? uploadLanguage : show.language}</span>
                        )}
                        <span>• TMDB #{show.tmdbId}</span>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => toggleRowExpanded(show.tmdbId)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 transition-colors"
                        title="Preview Seasons & Language"
                      >
                        <Layers className="w-3 h-3 text-green-400" />
                        <span>{show.seasonsSummary.length} Seasons</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5 text-gray-400" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                        )}
                      </button>

                      {show.importStatus === 'importing' && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded-full">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Saving
                        </span>
                      )}
                      {show.importStatus === 'done' && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Saved
                        </span>
                      )}
                      {show.importStatus === 'error' && (
                        <span
                          title={show.errorMsg}
                          className="inline-flex items-center gap-1 text-xs font-bold text-green-400 bg-green-500/10 px-2.5 py-1 rounded-full"
                        >
                          <AlertCircle className="w-3.5 h-3.5" />
                          Failed
                        </span>
                      )}
                      {(!show.importStatus || show.importStatus === 'pending') &&
                        (show.isDuplicate ? (
                          <span
                            className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                              show.missingSeasons
                                ? 'text-amber-300 bg-amber-500/15'
                                : 'text-amber-400 bg-amber-500/10'
                            }`}
                          >
                            {show.missingSeasons ? 'Missing Episodes' : 'Already Added'}
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-emerald-300 bg-emerald-500/10 px-2.5 py-1 rounded-full">
                            New
                          </span>
                        ))}
                    </div>
                  </div>

                  {/* Expandable Seasons & S01E01 Embed Preview */}
                  {isExpanded && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="px-4 pb-4 pt-3 bg-[#111114] border-t border-white/5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mr-1">
                            Seasons to Import:
                          </span>
                          {show.seasonsSummary.map((s) => (
                            <span
                              key={s.seasonNumber}
                              className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[11px] text-gray-200 font-medium"
                            >
                              S{s.seasonNumber} ({s.episodeCount} eps)
                            </span>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <label className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-300">
                            <span>Country:</span>
                            <select
                              value={uploadCountry !== 'AUTO' ? uploadCountry : show.country}
                              disabled={uploadCountry !== 'AUTO' || isImporting}
                              onChange={(e) =>
                                handleShowCountryChange(show.tmdbId, e.target.value)
                              }
                              className="bg-[#18181b] border border-[#2a2a2a] rounded-lg px-2 py-1 text-[11px] text-white focus:outline-none focus:border-green-500 disabled:opacity-60"
                            >
                              <option value="">Not Set</option>
                              <optgroup label="Popular Countries">
                                {POPULAR_COUNTRY_NAMES.map((name) => (
                                  <option key={`tv-row-country-pop-${name}`} value={name}>
                                    {name}
                                  </option>
                                ))}
                              </optgroup>
                              <optgroup label="Other Countries (A–Z)">
                                {OTHER_COUNTRY_NAMES.map((name) => (
                                  <option key={`tv-row-country-other-${name}`} value={name}>
                                    {name}
                                  </option>
                                ))}
                              </optgroup>
                              <option value="Other">Other</option>
                            </select>
                          </label>
                          <label className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-300">
                            <span>Language:</span>
                            <select
                              value={uploadLanguage !== 'AUTO' ? uploadLanguage : show.language}
                              disabled={uploadLanguage !== 'AUTO' || isImporting}
                              onChange={(e) =>
                                handleShowLanguageChange(show.tmdbId, e.target.value)
                              }
                              className="bg-[#18181b] border border-[#2a2a2a] rounded-lg px-2 py-1 text-[11px] text-white focus:outline-none focus:border-green-500 disabled:opacity-60"
                            >
                              <option value="">Not Set</option>
                              <optgroup label="Popular Languages">
                                {POPULAR_LANGUAGE_NAMES.map((name) => (
                                  <option key={`tv-row-pop-${name}`} value={name}>
                                    {name}
                                  </option>
                                ))}
                              </optgroup>
                              <optgroup label="All TMDB Languages (A–Z)">
                                {OTHER_TMDB_LANGUAGE_NAMES.map((name) => (
                                  <option key={`tv-row-all-${name}`} value={name}>
                                    {name}
                                  </option>
                                ))}
                              </optgroup>
                              <option value="Other">Other</option>
                            </select>
                          </label>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-gray-300">
                        {enabledProviders.vidrift && (
                          <div className="bg-[#18181b] border border-[#2a2a2a] rounded-lg px-2.5 py-1.5 truncate font-mono">
                            <span className="text-emerald-400 font-sans font-bold mr-1.5">S01E01 VidRift:</span>
                            {getVidRiftTvUrl(show.tmdbId, show.seasonsSummary[0]?.seasonNumber || 1, 1)}
                          </div>
                        )}
                        {enabledProviders.vidbolt && (
                          <div className="bg-[#18181b] border border-[#2a2a2a] rounded-lg px-2.5 py-1.5 truncate font-mono">
                            <span className="text-emerald-400 font-sans font-bold mr-1.5">S01E01 VidBolt:</span>
                            {getVidBoltTvUrl(show.tmdbId, show.seasonsSummary[0]?.seasonNumber || 1, 1)}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
