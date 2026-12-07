'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { isOptimizableImageSrc, optimizeImageUrl } from '../../utils/image';
import {
  Radio,
  Play,
  Key,
  Clock,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Star,
  Calendar,
  ExternalLink,
  Trash2,
  Sparkles,
  Download,
  Send,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { MediaItem } from '../../types';
import {
  AutoEmbedKey,
  AutoReleaseConfig,
  AutoReleaseState,
  DiscoveredReleaseCandidate,
  DEFAULT_AUTO_RELEASE_CONFIG,
  DEFAULT_AUTO_RELEASE_STATE,
  getAutoReleaseConfig,
  saveAutoReleaseConfig,
  getAutoReleaseState,
  clearAutoReleaseHistory,
  subscribeAutoReleaseUpdates,
  fetchNewReleasesFromTmdb,
  syncNewReleases,
  saveDiscoveredRelease,
} from '../../lib/auto-release-sync';

interface AutoReleaseSyncProps {
  existingMedia: MediaItem[];
  onRefresh: () => void;
}

const PROVIDER_LIST: { key: AutoEmbedKey; label: string; domain: string }[] = [
  { key: 'vidy', label: 'Vidy', domain: 'vidy.st' },
  { key: 'vidfast', label: 'VidFast', domain: 'vidfast.pro' },
  { key: 'embedmaster', label: 'EmbedMaster', domain: 'embedmaster.link' },
  { key: 'vidsrc', label: 'VidSrc', domain: 'vidsrc.sh' },
  { key: 'vidaeasy', label: 'Vidaeasy', domain: 'videasy.xyz' },
  { key: 'vidnest', label: 'VidNest', domain: 'vidnest.fun' },
];

export default function AutoReleaseSync({ existingMedia, onRefresh }: AutoReleaseSyncProps) {
  const [tmdbApiKey, setTmdbApiKey] = useState('');
  const [config, setConfig] = useState<AutoReleaseConfig>(DEFAULT_AUTO_RELEASE_CONFIG);
  const [syncState, setSyncState] = useState<AutoReleaseState>(DEFAULT_AUTO_RELEASE_STATE);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState({ done: 0, total: 0 });
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewItems, setPreviewItems] = useState<DiscoveredReleaseCandidate[]>([]);
  const [savingSingleId, setSavingSingleId] = useState<string | null>(null);

  useEffect(() => {
    setTmdbApiKey(localStorage.getItem('tmdbApiKey') || '');
    setConfig(getAutoReleaseConfig());
    setSyncState(getAutoReleaseState());

    return subscribeAutoReleaseUpdates(() => {
      setConfig(getAutoReleaseConfig());
      setSyncState(getAutoReleaseState());
    });
  }, []);

  const updateConfig = (patch: Partial<AutoReleaseConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveAutoReleaseConfig(next);
      return next;
    });
  };

  const toggleProvider = (key: AutoEmbedKey) => {
    const nextProviders = {
      ...config.enabledProviders,
      [key]: !config.enabledProviders[key],
    };
    updateConfig({ enabledProviders: nextProviders });
  };

  const handleApiKeyChange = (val: string) => {
    setTmdbApiKey(val);
    const trimmed = val.trim();
    if (trimmed) {
      localStorage.setItem('tmdbApiKey', trimmed);
    } else {
      localStorage.removeItem('tmdbApiKey');
    }
  };

  const enabledProviderCount = useMemo(
    () => PROVIDER_LIST.filter((p) => config.enabledProviders[p.key]).length,
    [config.enabledProviders]
  );

  const handleSyncNow = async () => {
    const key = tmdbApiKey.trim();
    if (!key) {
      toast.error('Please enter your TMDB API Key first.');
      return;
    }
    if (enabledProviderCount === 0) {
      toast.error('Enable at least one Embed server.');
      return;
    }

    setIsSyncing(true);
    setSyncProgress({ done: 0, total: 0 });
    try {
      const res = await syncNewReleases({
        tmdbApiKey: key,
        config,
        existingMedia,
        source: 'manual',
        onProgress: (done, total) => setSyncProgress({ done, total }),
      });

      if (res.added > 0) {
        onRefresh();
        toast.success(
          `Added ${res.added} newly released movie${res.added > 1 ? 's' : ''} with ${enabledProviderCount} embed URLs each!`
        );
      } else if (res.failed > 0) {
        toast.error(`Failed to add ${res.failed} movies.`);
      } else {
        toast.success('Your website is already up to date with the latest releases!');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to sync new releases.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePreviewReleases = async () => {
    const key = tmdbApiKey.trim();
    if (!key) {
      toast.error('Please enter your TMDB API Key first.');
      return;
    }

    setIsPreviewing(true);
    try {
      const results = await fetchNewReleasesFromTmdb({
        tmdbApiKey: key,
        config,
        existingMedia,
      });
      setPreviewItems(results);
      const newCount = results.filter((r) => !r.alreadyAdded).length;
      toast.success(`Found ${results.length} latest releases (${newCount} not yet on site).`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to fetch latest releases.');
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleSaveSingle = async (movie: DiscoveredReleaseCandidate) => {
    setSavingSingleId(movie.tmdbId);
    try {
      const saved = await saveDiscoveredRelease(movie, config, 'manual');
      if (saved) {
        setPreviewItems((prev) =>
          prev.map((m) => (m.tmdbId === movie.tmdbId ? { ...m, alreadyAdded: true } : m))
        );
        const curState = getAutoReleaseState();
        localStorage.setItem(
          'moviezen_autorelease_state_v1',
          JSON.stringify({
            ...curState,
            history: [saved, ...curState.history].slice(0, 100),
          })
        );
        setSyncState(getAutoReleaseState());
        onRefresh();
        toast.success(`"${movie.title}" added with ${saved.embedCount} embed URLs!`);
      } else {
        setPreviewItems((prev) =>
          prev.map((m) => (m.tmdbId === movie.tmdbId ? { ...m, alreadyAdded: true } : m))
        );
        toast('Movie is already on the website.', { icon: 'ℹ️' });
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add movie.');
    } finally {
      setSavingSingleId(null);
    }
  };

  const formatTime = (ms: number) => {
    if (!ms) return 'Never';
    try {
      return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(ms));
    } catch {
      return '—';
    }
  };

  return (
    <div className="flex flex-col gap-6 w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header & Master Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Radio className={`w-6 h-6 ${config.enabled ? 'text-emerald-400' : 'text-gray-500'}`} />
            Auto-Add Newly Released Movies
          </h2>
          <p className="text-gray-400 text-sm mt-1">
            Automatically detects newly released movies from TMDB, generates all 6 Embed URLs, and adds them to your website while you browse or manage the site.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const next = !config.enabled;
            updateConfig({ enabled: next });
            toast.success(next ? 'Auto-Release Sync enabled!' : 'Auto-Release Sync paused.');
          }}
          className={`flex items-center gap-3 px-5 py-2.5 rounded-full font-bold text-sm border transition-colors self-start lg:self-auto ${
            config.enabled
              ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300'
              : 'bg-white/5 border-white/10 text-gray-400'
          }`}
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              config.enabled ? 'bg-emerald-400 animate-pulse' : 'bg-gray-500'
            }`}
          />
          {config.enabled ? 'Auto-Sync ON' : 'Auto-Sync OFF'}
        </button>
      </div>

      {/* Live Status Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#18181b] border border-[#2a2a2a] rounded-xl p-4">
          <div className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-blue-400" />
            Last Sync Check
          </div>
          <div className="text-base font-bold text-white mt-1">{formatTime(syncState.lastRunAt)}</div>
          <div className="text-xs text-gray-400 mt-0.5">
            {config.enabled
              ? `Runs automatically every ${config.intervalMinutes >= 60 ? `${config.intervalMinutes / 60}h` : `${config.intervalMinutes}m`}`
              : 'Automatic checks paused'}
          </div>
        </div>

        <div className="bg-[#18181b] border border-[#2a2a2a] rounded-xl p-4">
          <div className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            Auto-Added Total
          </div>
          <div className="text-base font-bold text-white mt-1">
            {syncState.history.length} Movies Logged
          </div>
          <div className="text-xs text-gray-400 mt-0.5">
            Last run added {syncState.lastAddedCount} new release{syncState.lastAddedCount === 1 ? '' : 's'}
          </div>
        </div>

        <div className="bg-[#18181b] border border-[#2a2a2a] rounded-xl p-4">
          <div className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
            <Play className="w-3.5 h-3.5 text-red-400 fill-red-400" />
            Auto Embeds &amp; Key
          </div>
          <div className="text-base font-bold text-white mt-1">
            {enabledProviderCount}/6 Embed Servers Active
          </div>
          <div className="text-xs mt-0.5">
            {tmdbApiKey.trim() ? (
              <span className="text-emerald-400">TMDB API Key connected</span>
            ) : (
              <span className="text-amber-400">Enter TMDB API Key below to activate</span>
            )}
          </div>
        </div>
      </div>

      {syncState.lastError && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-center gap-3 text-sm text-red-300">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          <span>Last sync notice: {syncState.lastError}</span>
        </div>
      )}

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
              onChange={(e) => handleApiKeyChange(e.target.value)}
              placeholder="Paste your TMDB v3 API Key or v4 Bearer Token"
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-red-500"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">
              Auto-Check Interval
            </label>
            <select
              value={config.intervalMinutes}
              onChange={(e) => updateConfig({ intervalMinutes: Number(e.target.value) })}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
            >
              <option value={60}>Every 1 Hour</option>
              <option value={180}>Every 3 Hours</option>
              <option value={360}>Every 6 Hours (Recommended)</option>
              <option value={720}>Every 12 Hours</option>
              <option value={1440}>Every 24 Hours</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">
              Release Window
            </label>
            <select
              value={config.lookbackDays}
              onChange={(e) => updateConfig({ lookbackDays: Number(e.target.value) })}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
            >
              <option value={3}>Last 3 Days</option>
              <option value={7}>Last 7 Days</option>
              <option value={14}>Last 14 Days (Recommended)</option>
              <option value={30}>Last 30 Days</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">
              Min Votes Filter
            </label>
            <select
              value={config.minVotes}
              onChange={(e) => updateConfig({ minVotes: Number(e.target.value) })}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
            >
              <option value={0}>Any (0+ votes)</option>
              <option value={15}>15+ votes (Recommended)</option>
              <option value={50}>50+ votes</option>
              <option value={100}>100+ votes</option>
              <option value={250}>250+ votes (Major Hits)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">
              Min IMDb Rating
            </label>
            <select
              value={config.minRating}
              onChange={(e) => updateConfig({ minRating: Number(e.target.value) })}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
            >
              <option value={0}>Any Rating</option>
              <option value={5}>5.0+</option>
              <option value={6}>6.0+</option>
              <option value={7}>7.0+</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">
              Max Added Per Sync
            </label>
            <select
              value={config.maxPerSync}
              onChange={(e) => updateConfig({ maxPerSync: Number(e.target.value) })}
              className="w-full bg-[#111111] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
            >
              <option value={5}>Up to 5 Movies</option>
              <option value={10}>Up to 10 Movies</option>
              <option value={20}>Up to 20 Movies</option>
              <option value={30}>Up to 30 Movies</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">
              Quality &amp; Status
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={config.quality}
                onChange={(e) => updateConfig({ quality: e.target.value as 'HD' | 'CAM' })}
                className="bg-[#111111] border border-[#2a2a2a] rounded-xl px-2.5 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
              >
                <option value="HD">HD</option>
                <option value="CAM">CAM</option>
              </select>
              <select
                value={config.status}
                onChange={(e) => updateConfig({ status: e.target.value as 'Published' | 'Draft' })}
                className="bg-[#111111] border border-[#2a2a2a] rounded-xl px-2.5 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
              >
                <option value="Published">Published</option>
                <option value="Draft">Draft</option>
              </select>
            </div>
          </div>
        </div>

        {/* Embed Servers & Extra Flags */}
        <div className="p-4 rounded-xl bg-red-600/5 border border-red-500/20 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-red-400 flex items-center gap-1.5">
              <Play className="w-3.5 h-3.5 fill-red-500 text-red-500" />
              Auto-Save Embed Servers ({enabledProviderCount}/6)
            </span>
            <div className="flex flex-wrap items-center gap-4 text-xs text-gray-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.includeNowPlaying}
                  onChange={(e) => updateConfig({ includeNowPlaying: e.target.checked })}
                  className="accent-red-600 w-3.5 h-3.5 rounded"
                />
                Include Now Playing in Theaters
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.autoSocialAlert}
                  onChange={(e) => updateConfig({ autoSocialAlert: e.target.checked })}
                  className="accent-red-600 w-3.5 h-3.5 rounded"
                />
                <Send className="w-3 h-3 text-blue-400" />
                Auto-send Telegram/Discord/FB alerts
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {PROVIDER_LIST.map((provider) => {
              const isOn = config.enabledProviders[provider.key];
              return (
                <button
                  key={provider.key}
                  type="button"
                  onClick={() => toggleProvider(provider.key)}
                  className={`flex flex-col items-start px-3 py-2 rounded-xl border text-left transition-colors ${
                    isOn
                      ? 'bg-red-600/15 border-red-500/40 text-white'
                      : 'bg-[#111111] border-[#2a2a2a] text-gray-500 hover:text-gray-300'
                  }`}
                >
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${isOn ? 'bg-emerald-400' : 'bg-gray-600'}`}
                    />
                    {provider.label}
                  </span>
                  <span className="text-[11px] text-gray-400 truncate w-full mt-0.5">
                    {provider.domain}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleSyncNow}
            disabled={isSyncing || isPreviewing}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-sm flex items-center gap-2 transition-colors"
          >
            {isSyncing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Syncing {syncProgress.total > 0 ? `(${syncProgress.done}/${syncProgress.total})` : '...'}
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" />
                Sync New Releases Now
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handlePreviewReleases}
            disabled={isSyncing || isPreviewing}
            className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-50 text-gray-200 font-bold text-sm flex items-center gap-2 transition-colors"
          >
            {isPreviewing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Checking TMDB...
              </>
            ) : (
              <>
                <Calendar className="w-4 h-4 text-red-400" />
                Preview Latest Releases
              </>
            )}
          </button>
        </div>
      </div>

      {/* Optional Preview Results */}
      {previewItems.length > 0 && (
        <div className="bg-[#18181b] border border-[#2a2a2a] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#2a2a2a] flex items-center justify-between bg-[#141417]">
            <h3 className="text-sm font-bold text-white">
              Latest Releases Preview ({previewItems.length})
            </h3>
            <span className="text-xs text-gray-400">
              Includes all {enabledProviderCount} auto-generated Embed URLs
            </span>
          </div>
          <div className="divide-y divide-white/5 max-h-[420px] overflow-y-auto">
            {previewItems.map((movie) => (
              <div key={movie.tmdbId} className="flex items-center gap-4 p-4 hover:bg-white/[0.02]">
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
                    <span className="font-bold text-white text-sm">{movie.title}</span>
                    <span className="text-xs text-gray-400">({movie.releaseDate})</span>
                    {movie.rating && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-yellow-400">
                        <Star className="w-3 h-3 fill-yellow-400" />
                        {movie.rating}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5 truncate">
                    {movie.genres.join(', ') || 'Movie'}
                    {movie.trailerUrl ? ' • Trailer ready' : ''}
                    {` • ${Object.values(movie.players).filter(Boolean).length} Embed URLs ready`}
                  </div>
                </div>
                <div className="shrink-0">
                  {movie.alreadyAdded ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      On Website
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSaveSingle(movie)}
                      disabled={savingSingleId === movie.tmdbId}
                      className="px-3.5 py-1.5 rounded-full bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      {savingSingleId === movie.tmdbId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      Add Now
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Auto-Added History */}
      <div className="bg-[#18181b] border border-[#2a2a2a] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#2a2a2a] flex items-center justify-between bg-[#141417]">
          <div>
            <h3 className="text-sm font-bold text-white">Recently Auto-Added Releases</h3>
            <p className="text-xs text-gray-400">
              Movies automatically imported to your website as they release
            </p>
          </div>
          {syncState.history.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearAutoReleaseHistory();
                toast.success('Auto-sync history cleared.');
              }}
              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-gray-300 flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Log
            </button>
          )}
        </div>

        {syncState.history.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">
            No newly released movies auto-added yet. Click <strong className="text-gray-300">Sync New Releases Now</strong> to import the latest releases immediately.
          </div>
        ) : (
          <div className="divide-y divide-white/5 max-h-[420px] overflow-y-auto">
            {syncState.history.map((item) => (
              <div key={`${item.id}-${item.addedAt}`} className="flex items-center gap-4 p-4">
                <div className="relative w-9 h-12 rounded overflow-hidden bg-[#222222] shrink-0">
                  {isOptimizableImageSrc(optimizeImageUrl(item.imageUrl, 'thumb')) && (
                    <Image
                      src={optimizeImageUrl(item.imageUrl, 'thumb')}
                      alt={item.title}
                      width={36}
                      height={54}
                      sizes="36px"
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-white text-sm truncate">{item.title}</span>
                    <span className="text-xs text-gray-400">({item.releaseDate || item.year})</span>
                    {item.rating && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-yellow-400">
                        <Star className="w-3 h-3 fill-yellow-400" />
                        {item.rating}
                      </span>
                    )}
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                      {item.embedCount} Embeds
                    </span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-white/10 text-gray-300">
                      {item.source === 'auto' ? 'Auto' : 'Manual'}
                    </span>
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">
                    Added {formatTime(item.addedAt)}
                  </div>
                </div>
                <Link
                  href={`/movie/${item.slug || item.id}`}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-gray-200 flex items-center gap-1.5 shrink-0"
                >
                  Open
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
