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
  Film,
  Star,
  Calendar,
  Key,
  CheckSquare,
  Square,
  Sparkles,
  XCircle,
  ChevronDown,
  ChevronUp,
  Languages,
  Globe,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { MediaItem } from '../../types';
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
import { getVidRiftMovieUrl } from '../../lib/vidrift';
import { getVidBoltMovieUrl } from '../../lib/vidbolt';

type EmbedProviderKey = 'vidrift' | 'vidbolt';
const EMBED_PROVIDERS: { key: EmbedProviderKey; label: string }[] = [
  { key: 'vidrift', label: 'VidRift' },
  { key: 'vidbolt', label: 'VidBolt' },
];

interface BulkImporterProps {
  existingMedia: MediaItem[];
  onRefresh: () => void;
  onGoToMovies?: () => void;
}

interface PreviewMovie {
  tmdbId: string;
  imdbId: string;
  title: string;
  year: string;
  releaseDate: string;
  rating: string;
  voteCount: number;
  genres: string[];
  country: string;
  language: string;
  duration: string;
  description: string;
  imageUrl: string;
  bannerUrl: string;
  trailerUrl: string;
  cast: string[];
  existingId?: string;
  existingItem?: MediaItem;
  isDuplicate: boolean;
  selected: boolean;
  importStatus?: 'pending' | 'importing' | 'done' | 'error';
  errorMsg?: string;
}

type SortMode = 'top_rated' | 'popular' | 'revenue';

const TMDB_GENRE_MAP: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

const QUICK_YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2015, 2010, 2000];

export default function BulkImporter({
  existingMedia,
  onRefresh,
  onGoToMovies,
}: BulkImporterProps) {
  const [tmdbApiKey, setTmdbApiKey] = useState('');
  const [useYearFilter, setUseYearFilter] = useState<boolean>(true);
  const [year, setYear] = useState<number>(2020);
  const [count, setCount] = useState<number>(100);
  const [sortMode, setSortMode] = useState<SortMode>('top_rated');
  const [minVotes, setMinVotes] = useState<number>(250);
  const [quality, setQuality] = useState<'HD' | 'CAM'>('HD');
  const [status, setStatus] = useState<'Published' | 'Draft'>('Published');
  const [sourceLanguageCode, setSourceLanguageCode] = useState<string>('');
  const [uploadLanguage, setUploadLanguage] = useState<string>('AUTO');
  const [sourceCountryCode, setSourceCountryCode] = useState<string>('');
  const [uploadCountry, setUploadCountry] = useState<string>('AUTO');
  const [fetchFullDetails, setFetchFullDetails] = useState<boolean>(true);
  const [enabledProviders, setEnabledProviders] = useState<Record<EmbedProviderKey, boolean>>({
    vidrift: true,
    vidbolt: true,
  });

  const [isFetching, setIsFetching] = useState(false);
  const [fetchProgress, setFetchProgress] = useState({ current: 0, total: 0 });
  const [previewList, setPreviewList] = useState<PreviewMovie[]>([]);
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

  const { existingByTmdbId, existingByTitleYear, existingMoviesList } = useMemo(() => {
    const tmdbMap = new Map<string, MediaItem>();
    const titleYearMap = new Map<string, MediaItem>();
    const moviesList: MediaItem[] = [];
    for (const item of existingMedia) {
      if (item.type !== 'MOVIE') continue;
      moviesList.push(item);
      if (item.tmdbId) {
        tmdbMap.set(String(item.tmdbId).trim(), item);
      }
      if (item.title) {
        titleYearMap.set(`${normalizeCanonicalTitle(item.title)}::${String(item.year || '').trim()}`, item);
      }
    }
    return { existingByTmdbId: tmdbMap, existingByTitleYear: titleYearMap, existingMoviesList: moviesList };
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

  const handleMovieLanguageChange = (tmdbId: string, nextLanguage: string) => {
    setPreviewList((prev) =>
      prev.map((m) => (m.tmdbId === tmdbId ? { ...m, language: nextLanguage } : m))
    );
  };

  const handleMovieCountryChange = (tmdbId: string, nextCountry: string) => {
    setPreviewList((prev) =>
      prev.map((m) => (m.tmdbId === tmdbId ? { ...m, country: nextCountry } : m))
    );
  };

  const handleFetchMovies = async () => {
    const key = tmdbApiKey.trim();
    if (!key) {
      toast.error('Please enter your TMDB API Key first.');
      return;
    }

    if (useYearFilter && (year < 1900 || year > new Date().getFullYear() + 2)) {
      toast.error('Please enter a valid release year.');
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
          : sortMode === 'revenue'
            ? 'revenue.desc'
            : 'popularity.desc';

      const pagesNeeded = Math.ceil(count / 20);
      const discoveredRaw: any[] = [];
      const seenIds = new Set<number>();

      for (let page = 1; page <= pagesNeeded; page++) {
        if (controller.signal.aborted) break;

        const yearParam = useYearFilter ? `&primary_release_year=${year}` : '';
        const voteFilter = sortMode === 'top_rated' && minVotes > 0 ? `&vote_count.gte=${minVotes}` : '';
        const langFilter = sourceLanguageCode
          ? `&with_original_language=${encodeURIComponent(sourceLanguageCode)}`
          : '';
        const countryFilter = sourceCountryCode
          ? `&with_origin_country=${encodeURIComponent(sourceCountryCode)}`
          : '';
        const url = `https://api.themoviedb.org/3/discover/movie?sort_by=${sortParam}${yearParam}${voteFilter}${langFilter}${countryFilter}&include_adult=false&language=en-US&page=${page}${keyParam}`;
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
        toast.error(`No movies found${useYearFilter ? ` for ${year}` : ''}. Try lowering Min Votes or changing Country/Language.`);
        setIsFetching(false);
        return;
      }

      setFetchProgress({ current: 0, total: discoveredRaw.length });

      const mappedMovies: PreviewMovie[] = [];
      const batchSize = fetchFullDetails ? 5 : 25;

      for (let i = 0; i < discoveredRaw.length; i += batchSize) {
        if (controller.signal.aborted) break;
        const batch = discoveredRaw.slice(i, i + batchSize);

        const batchResults = await Promise.all(
          batch.map(async (basic): Promise<PreviewMovie> => {
            const tmdbId = String(basic.id);
            let details: any = null;

            if (fetchFullDetails) {
              try {
                const detailRes = await fetch(
                  `https://api.themoviedb.org/3/movie/${tmdbId}?append_to_response=credits,videos,external_ids${keyParam}`,
                  { headers, signal: controller.signal }
                );
                if (detailRes.ok) {
                  details = await detailRes.json();
                }
              } catch {
                // Fall back cleanly to discover payload if a single detail request fails
              }
            }

            const title = String(details?.title || basic.title || 'Untitled').trim().slice(0, 200);
            const releaseDate = String(
              details?.release_date || basic.release_date || (useYearFilter ? `${year}-01-01` : '')
            );
            const resolvedYear = releaseDate ? releaseDate.slice(0, 4) : useYearFilter ? String(year) : '';
            const voteAvg = Number(details?.vote_average ?? basic.vote_average ?? 0);
            const rating = voteAvg > 0 ? voteAvg.toFixed(1) : '';
            const imdbId = String(details?.external_ids?.imdb_id || details?.imdb_id || '').trim();

            const genres: string[] = Array.isArray(details?.genres) && details.genres.length > 0
              ? details.genres
                  .slice(0, 3)
                  .map((g: any) => (g.name === 'Science Fiction' ? 'Sci-Fi' : g.name))
                  .filter(Boolean)
              : Array.isArray(basic.genre_ids)
                ? basic.genre_ids
                    .slice(0, 3)
                    .map((gid: number) => TMDB_GENRE_MAP[gid])
                    .filter(Boolean)
                : [];

            const rawCountry =
              details?.production_countries?.[0]?.iso_3166_1 ||
              basic.origin_country?.[0] ||
              sourceCountryCode ||
              '';
            const country = resolveTmdbCountryName(rawCountry);

            const rawLang = String(details?.original_language || basic.original_language || '').toLowerCase();
            const language = resolveTmdbLanguageName(rawLang);

            let duration = '';
            if (details?.runtime && Number(details.runtime) > 0) {
              const minsTotal = Number(details.runtime);
              const hrs = Math.floor(minsTotal / 60);
              const mins = minsTotal % 60;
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
            const bannerUrl = backdropPath
              ? `https://image.tmdb.org/t/p/w1280${backdropPath}`
              : imageUrl;

            const existingMatch =
              existingByTmdbId.get(tmdbId) ||
              existingByTitleYear.get(`${normalizeCanonicalTitle(title)}::${resolvedYear}`) ||
              findMatchingDuplicate(
                { type: 'MOVIE', title, year: resolvedYear, releaseDate, tmdbId },
                existingMoviesList
              ) ||
              undefined;
            const isDuplicate = Boolean(existingMatch);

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
              language,
              duration,
              description: String(details?.overview || basic.overview || '').slice(0, 5000),
              imageUrl,
              bannerUrl,
              trailerUrl: bestTrailer?.key ? `https://www.youtube.com/watch?v=${bestTrailer.key}` : '',
              cast,
              existingId: existingMatch?.id,
              existingItem: existingMatch,
              isDuplicate,
              selected: !isDuplicate,
              importStatus: 'pending',
            };
          })
        );

        mappedMovies.push(...batchResults);
        setPreviewList([...mappedMovies]);
        setFetchProgress({ current: mappedMovies.length, total: discoveredRaw.length });
      }

      if (!controller.signal.aborted) {
        const newCount = mappedMovies.filter((m) => !m.isDuplicate).length;
        toast.success(
          `Loaded ${mappedMovies.length} movies (${newCount} new).`
        );
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.error('TMDB bulk fetch error:', err);
        toast.error(err?.message || 'Failed to fetch movies from TMDB.');
      }
    } finally {
      setIsFetching(false);
    }
  };

  const selectedMovies = useMemo(
    () => previewList.filter((m) => m.selected && m.importStatus !== 'done'),
    [previewList]
  );

  const toggleSelectAllNew = (checked: boolean) => {
    setPreviewList((prev) =>
      prev.map((m) =>
        m.isDuplicate || m.importStatus === 'done' ? m : { ...m, selected: checked }
      )
    );
  };

  const toggleItem = (tmdbId: string) => {
    setPreviewList((prev) =>
      prev.map((m) => (m.tmdbId === tmdbId ? { ...m, selected: !m.selected } : m))
    );
  };

  const toggleRowExpanded = (tmdbId: string) => {
    setExpandedRows((prev) => ({ ...prev, [tmdbId]: !prev[tmdbId] }));
  };

  const handleBulkImport = async () => {
    if (selectedMovies.length === 0) {
      toast.error('Select at least one movie to import.');
      return;
    }

    cancelImportRef.current = false;
    setIsImporting(true);
    const total = selectedMovies.length;
    let done = 0;
    let failed = 0;
    setImportProgress({ done: 0, total, failed: 0 });

    const queue = [...selectedMovies];

    for (const movie of queue) {
      if (cancelImportRef.current) {
        toast('Import stopped by user.', { icon: '⏹️' });
        break;
      }

      setPreviewList((prev) =>
        prev.map((m) => (m.tmdbId === movie.tmdbId ? { ...m, importStatus: 'importing' } : m))
      );

      try {
        const resolvedTmdbId = String(movie.existingItem?.tmdbId || movie.tmdbId || '')
          .trim()
          .replace(/[^0-9]/g, '');
        const slug =
          resolvedTmdbId ||
          `${movie.title} ${movie.year} ${quality}`
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '');

        const resolvedLanguage =
          uploadLanguage !== 'AUTO' ? uploadLanguage : movie.language;
        const resolvedCountry =
          uploadCountry !== 'AUTO' ? uploadCountry : movie.country;

        const generatedPlayers = {
          vidrift: enabledProviders.vidrift ? getVidRiftMovieUrl(resolvedTmdbId) : '',
          vidbolt: enabledProviders.vidbolt ? getVidBoltMovieUrl(resolvedTmdbId) : '',
        };

        if (movie.existingId && movie.existingItem) {
          const existing = movie.existingItem;
          const mergedPayload = {
            ...existing,
            title: existing.title || movie.title,
            type: 'MOVIE' as const,
            tmdbId: resolvedTmdbId,
            imageUrl: existing.imageUrl || movie.imageUrl,
            bannerUrl: existing.bannerUrl || movie.bannerUrl,
            rating: existing.rating || movie.rating,
            year: existing.year || movie.year,
            releaseDate: existing.releaseDate || movie.releaseDate,
            quality: existing.quality || quality,
            genre: existing.genre || movie.genres[0] || '',
            genres: existing.genres && existing.genres.length > 0 ? existing.genres : movie.genres,
            country:
              uploadCountry !== 'AUTO'
                ? uploadCountry
                : existing.country || movie.country,
            network: existing.network || '',
            language:
              uploadLanguage !== 'AUTO'
                ? uploadLanguage
                : existing.language || movie.language,
            duration: existing.duration || movie.duration,
            description: existing.description || movie.description,
            cast: existing.cast && existing.cast.length > 0 ? existing.cast : movie.cast,
            trailerUrl: existing.trailerUrl || movie.trailerUrl,
            slug: resolvedTmdbId || existing.slug || slug,
            status: existing.status || status,
            isUpcoming: false,
            players: {
              ...(existing.players || {}),
              vidrift: existing.players?.vidrift || generatedPlayers.vidrift,
              vidbolt: existing.players?.vidbolt || generatedPlayers.vidbolt,
            },
          };
          await updateMediaItem(movie.existingId, mergedPayload);
        } else {
          const payload = {
            title: movie.title,
            type: 'MOVIE' as const,
            tmdbId: movie.tmdbId,
            imageUrl: movie.imageUrl,
            bannerUrl: movie.bannerUrl,
            rating: movie.rating,
            year: movie.year,
            releaseDate: movie.releaseDate,
            quality,
            genre: movie.genres[0] || '',
            genres: movie.genres,
            country: resolvedCountry,
            network: '',
            language: resolvedLanguage,
            duration: movie.duration,
            description: movie.description,
            cast: movie.cast,
            trailerUrl: movie.trailerUrl,
            slug,
            status,
            featured: false,
            trending: false,
            isUpcoming: false,
            videoUrl: '',
            players: generatedPlayers,
          };

          await saveMediaItem(payload, { onDuplicate: 'skip' });
        }

        done += 1;

        setPreviewList((prev) =>
          prev.map((m) =>
            m.tmdbId === movie.tmdbId
              ? {
                  ...m,
                  importStatus: 'done',
                  selected: false,
                  isDuplicate: true,
                }
              : m
          )
        );
      } catch (err: any) {
        failed += 1;
        const msg = err?.message || 'Failed to save';
        setPreviewList((prev) =>
          prev.map((m) =>
            m.tmdbId === movie.tmdbId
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
          ? `Saved ${done} movies (${failed} failed).`
          : `Successfully saved ${done} movies (${useYearFilter ? year : 'All-Time'})!`
      );
    } else if (failed > 0) {
      toast.error(`Failed to import ${failed} movies.`);
    }
  };

  return (
    <div className="flex flex-col gap-6 w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-green-500" />
            Bulk Movie Importer (By Year / Country)
          </h2>
          <p className="text-gray-400 text-sm mt-1">
            Fetch top IMDb/TMDB movies by release year or country with posters, trailers &amp; cast.
          </p>
        </div>

        {onGoToMovies && (
          <button
            type="button"
            onClick={onGoToMovies}
            className="px-4 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-gray-200 transition-colors self-start md:self-auto"
          >
            View Movies List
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
                Release Year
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
              min={1900}
              max={new Date().getFullYear() + 2}
              value={year}
              disabled={!useYearFilter}
              onChange={(e) => setYear(Number(e.target.value) || 2020)}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-green-500 disabled:opacity-50"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 mb-2">
              <Film className="w-3.5 h-3.5 text-emerald-400" />
              Movie Count
            </label>
            <select
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-green-500"
            >
              <option value={20}>Top 20 Movies</option>
              <option value={50}>Top 50 Movies</option>
              <option value={100}>Top 100 Movies</option>
              <option value={150}>Top 150 Movies</option>
              <option value={200}>Top 200 Movies</option>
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
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-green-500"
            >
              <option value="top_rated">Top Rated (IMDb / Vote Avg)</option>
              <option value="popular">Most Popular</option>
              <option value="revenue">Highest Box Office</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">
              Min Votes (Top Rated)
            </label>
            <select
              value={minVotes}
              onChange={(e) => setMinVotes(Number(e.target.value))}
              disabled={sortMode !== 'top_rated'}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-green-500 disabled:opacity-50"
            >
              <option value={0}>Any (0+ votes)</option>
              <option value={50}>50+ votes</option>
              <option value={150}>150+ votes</option>
              <option value={250}>250+ votes (Recommended)</option>
              <option value={500}>500+ votes (Major Hits)</option>
              <option value={1000}>1000+ votes (Blockbusters)</option>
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
                checked={fetchFullDetails}
                onChange={(e) => setFetchFullDetails(e.target.checked)}
                className="accent-green-600 w-4 h-4 rounded"
              />
              Fetch full cast, runtime, IMDb ID &amp; trailers
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleFetchMovies}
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
                  <option key={`src-pop-${lang.code}`} value={lang.code}>
                    {lang.name} ({lang.code})
                  </option>
                ))}
              </optgroup>
              <optgroup label="All TMDB Languages (A–Z)">
                {OTHER_TMDB_LANGUAGES.map((lang) => (
                  <option key={`src-all-${lang.code}`} value={lang.code}>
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
                  <option key={`up-pop-${name}`} value={name}>
                    {name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="All TMDB Languages (A–Z)">
                {OTHER_TMDB_LANGUAGE_NAMES.map((name) => (
                  <option key={`up-all-${name}`} value={name}>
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
                  <option key={`src-country-pop-${country.code}`} value={country.code}>
                    {country.name} ({country.code})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Other Countries (A–Z)">
                {OTHER_TMDB_COUNTRIES.map((country) => (
                  <option key={`src-country-other-${country.code}`} value={country.code}>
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
                  <option key={`up-country-pop-${name}`} value={name}>
                    {name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Other Countries (A–Z)">
                {OTHER_COUNTRY_NAMES.map((name) => (
                  <option key={`up-country-other-${name}`} value={name}>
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
            Auto-Fill Embed Servers ({Object.values(enabledProviders).filter(Boolean).length}/{EMBED_PROVIDERS.length})
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {EMBED_PROVIDERS.map((p) => {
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

      {/* Preview & Import Bar */}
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
              <span className="text-xs text-gray-400 font-medium">
                {selectedMovies.length} selected • {previewList.length} loaded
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
                  disabled={selectedMovies.length === 0 || isFetching}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 transition-colors shadow-lg shadow-emerald-950/40"
                >
                  <Download className="w-4 h-4" />
                  Save {selectedMovies.length} Movies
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
            {previewList.map((movie, idx) => {
              const isExpanded = Boolean(expandedRows[movie.tmdbId]);

              return (
                <div key={movie.tmdbId} className={movie.selected ? 'bg-white/[0.02]' : ''}>
                  <div
                    onClick={() => {
                      if (!isImporting && movie.importStatus !== 'done') {
                        toggleItem(movie.tmdbId);
                      }
                    }}
                    className={`flex items-center gap-3 sm:gap-4 p-3 sm:p-4 transition-colors ${
                      movie.importStatus !== 'done' && !isImporting ? 'cursor-pointer hover:bg-white/5' : ''
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={movie.selected}
                      disabled={isImporting || movie.importStatus === 'done'}
                      onChange={() => {}}
                      aria-label={`Select ${movie.title}`}
                      className="accent-emerald-500 w-4 h-4 shrink-0"
                    />

                    <span className="text-xs font-mono text-gray-500 w-7 shrink-0 text-right">
                      #{idx + 1}
                    </span>

                    <div className="relative w-10 h-14 rounded overflow-hidden bg-[#222222] shrink-0">
                      {isOptimizableImageSrc(optimizeImageUrl(movie.imageUrl, 'thumb')) && (
                        <Image
                          src={optimizeImageUrl(movie.imageUrl, 'thumb')}
                          alt={movie.title}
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
                          {movie.title}
                        </span>
                        <span className="text-xs text-gray-400">({movie.year})</span>
                        {movie.rating && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-yellow-400">
                            <Star className="w-3 h-3 fill-yellow-400" />
                            {movie.rating}
                          </span>
                        )}
                        {movie.duration && (
                          <span className="text-xs text-gray-400">{movie.duration}</span>
                        )}
                      </div>
                      <div className="text-xs text-gray-400 mt-0.5 truncate">
                        {movie.genres.join(', ') || 'Movie'}
                        {(uploadCountry !== 'AUTO' ? uploadCountry : movie.country)
                          ? ` • ${uploadCountry !== 'AUTO' ? uploadCountry : movie.country}`
                          : ''}
                        {(uploadLanguage !== 'AUTO' ? uploadLanguage : movie.language)
                          ? ` • ${uploadLanguage !== 'AUTO' ? uploadLanguage : movie.language}`
                          : ''}
                        {movie.trailerUrl ? ' • Trailer ready' : ''}
                        {` • TMDB #${movie.tmdbId}`}
                        {movie.imdbId ? ` (${movie.imdbId})` : ''}
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => toggleRowExpanded(movie.tmdbId)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 transition-colors"
                        title="Edit language & country override"
                      >
                        <Languages className="w-3 h-3 text-green-400" />
                        <span>Options</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5 text-gray-400" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                        )}
                      </button>

                      {movie.importStatus === 'importing' && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded-full">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Saving
                        </span>
                      )}
                      {movie.importStatus === 'done' && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Saved
                        </span>
                      )}
                      {movie.importStatus === 'error' && (
                        <span
                          title={movie.errorMsg}
                          className="inline-flex items-center gap-1 text-xs font-bold text-green-400 bg-green-500/10 px-2.5 py-1 rounded-full"
                        >
                          <AlertCircle className="w-3.5 h-3.5" />
                          Failed
                        </span>
                      )}
                      {(!movie.importStatus || movie.importStatus === 'pending') &&
                        (movie.isDuplicate ? (
                          <span className="text-xs font-bold px-2.5 py-1 rounded-full text-amber-400 bg-amber-500/10">
                            Already Added
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-emerald-300 bg-emerald-500/10 px-2.5 py-1 rounded-full">
                            New
                          </span>
                        ))}
                    </div>
                  </div>

                  {/* Expandable Language & Embed Preview Panel */}
                  {isExpanded && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="px-4 pb-4 pt-2.5 bg-[#111114] border-t border-white/5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                          Language, Country &amp; Embed Preview for {movie.title}
                        </span>
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-300">
                            <span>Country:</span>
                            <select
                              value={uploadCountry !== 'AUTO' ? uploadCountry : movie.country}
                              disabled={uploadCountry !== 'AUTO' || isImporting}
                              onChange={(e) =>
                                handleMovieCountryChange(movie.tmdbId, e.target.value)
                              }
                              className="bg-[#18181b] border border-[#2a2a2a] rounded-lg px-2 py-1 text-[11px] text-white focus:outline-none focus:border-green-500 disabled:opacity-60"
                            >
                              <option value="">Not Set</option>
                              <optgroup label="Popular Countries">
                                {POPULAR_COUNTRY_NAMES.map((name) => (
                                  <option key={`row-country-pop-${name}`} value={name}>
                                    {name}
                                  </option>
                                ))}
                              </optgroup>
                              <optgroup label="Other Countries (A–Z)">
                                {OTHER_COUNTRY_NAMES.map((name) => (
                                  <option key={`row-country-other-${name}`} value={name}>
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
                              value={uploadLanguage !== 'AUTO' ? uploadLanguage : movie.language}
                              disabled={uploadLanguage !== 'AUTO' || isImporting}
                              onChange={(e) =>
                                handleMovieLanguageChange(movie.tmdbId, e.target.value)
                              }
                              className="bg-[#18181b] border border-[#2a2a2a] rounded-lg px-2 py-1 text-[11px] text-white focus:outline-none focus:border-green-500 disabled:opacity-60"
                            >
                              <option value="">Not Set</option>
                              <optgroup label="Popular Languages">
                                {POPULAR_LANGUAGE_NAMES.map((name) => (
                                  <option key={`row-pop-${name}`} value={name}>
                                    {name}
                                  </option>
                                ))}
                              </optgroup>
                              <optgroup label="All TMDB Languages (A–Z)">
                                {OTHER_TMDB_LANGUAGE_NAMES.map((name) => (
                                  <option key={`row-all-${name}`} value={name}>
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
                            <span className="text-emerald-400 font-sans font-bold mr-1.5">VidRift:</span>
                            {getVidRiftMovieUrl(movie.tmdbId)}
                          </div>
                        )}
                        {enabledProviders.vidbolt && (
                          <div className="bg-[#18181b] border border-[#2a2a2a] rounded-lg px-2.5 py-1.5 truncate font-mono">
                            <span className="text-emerald-400 font-sans font-bold mr-1.5">VidBolt:</span>
                            {getVidBoltMovieUrl(movie.tmdbId)}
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
