'use client';

import { MediaItem } from "../types";
import {
  Play,
  Flag,
  ChevronLeft,
  Plus,
  Check,
  Share2,
} from "lucide-react";
import React, { useState, useRef, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { saveReport, useSiteSettings, getMediaById, getMediaBySlug, getRelatedMedia, useAuth, type SiteSettings } from "../firebase";
import { useWatchlist } from "../services/watchlist";
import VideoPlayerErrorBoundary from "../components/VideoPlayerErrorBoundary";
import SEO from "../components/SEO";
import Breadcrumbs from "../components/Breadcrumbs";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import MovieCard from "../components/MovieCard";
import SocialAlertLinks from "../components/SocialAlertLinks";
import AdBannerSlot from "../components/AdBannerSlot";
import { optimizeImageUrl, isOptimizableImageSrc } from "../utils/image";

const CustomVideoPlayer = dynamic(() => import("../components/CustomVideoPlayer"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 w-full h-full flex items-center justify-center bg-black z-10">
      <div className="w-10 h-10 border-4 border-red-600/30 border-t-red-600 rounded-full animate-spin" />
    </div>
  ),
});

const ShareModal = dynamic(() => import("../components/ShareModal"), {
  ssr: false,
});

const Markdown = dynamic(() => import("react-markdown"), {
  ssr: false,
});
import {
  buildVidyMovieUrl,
  buildVidyTvUrl,
  isVidyUrl,
  normalizeVidyEmbedInput,
  withVidyAutoplay,
} from "../lib/vidy";
import {
  buildVidFastMovieUrl,
  buildVidFastTvUrl,
  isVidFastUrl,
  normalizeVidFastEmbedInput,
  withVidFastAutoplay,
} from "../lib/vidfast";
import {
  buildEmbedMasterMovieUrl,
  buildEmbedMasterTvUrl,
  isEmbedMasterUrl,
  normalizeEmbedMasterInput,
  withEmbedMasterAutoplay,
} from "../lib/embedmaster";
import {
  buildVidSrcMovieUrl,
  buildVidSrcTvUrl,
  isVidSrcUrl,
  normalizeVidSrcInput,
  withVidSrcAutoplay,
} from "../lib/vidsrc";
import {
  buildVidaeasyMovieUrl,
  buildVidaeasyTvUrl,
  isVidaeasyUrl,
  normalizeVidaeasyInput,
  withVidaeasyAutoplay,
} from "../lib/vidaeasy";
import {
  buildVidNestMovieUrl,
  buildVidNestTvUrl,
  isVidNestUrl,
  normalizeVidNestInput,
  withVidNestAutoplay,
} from "../lib/vidnest";

interface WatchViewProps {
  item: MediaItem | null;
  initialRelated?: MediaItem[];
  initialSettings?: SiteSettings;
  onBack: () => void;
  onSelectMedia?: (item: MediaItem) => void;
}

import CastMember from "../components/CastMember";

export default function WatchView({
  item: propItem,
  initialRelated = [],
  initialSettings,
  onBack,
  onSelectMedia,
}: WatchViewProps) {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const router = useRouter();
  const [item, setItem] = useState<MediaItem | null>(propItem);
  const [loading, setLoading] = useState(!propItem);
  const { settings } = useSiteSettings(initialSettings);

  useEffect(() => {
    let active = true;
    const needsFullHydration = Boolean(propItem && propItem._isSummary);

    if (propItem) {
      setItem(propItem);
      setLoading(false);
    }

    if ((!propItem || needsFullHydration) && id) {
      if (!propItem) setLoading(true);
      const fetchItem = async () => {
        try {
          if (id.startsWith('wp_') || id.length === 20) {
            const byId = await getMediaById(id);
            if (byId && active) {
              setItem({ ...byId, _isSummary: false });
              return;
            }
          }

          const slugData = await getMediaBySlug(id);
          if (slugData && active) {
            setItem({ ...slugData, _isSummary: false });
          } else {
            const fallbackById = await getMediaById(id);
            if (fallbackById && active) {
              setItem({ ...fallbackById, _isSummary: false });
            }
          }
        } catch (error) {
          console.error("Error fetching media:", error);
        } finally {
          if (active) setLoading(false);
        }
      };

      fetchItem();
    }

    return () => {
      active = false;
    };
  }, [propItem, id]);

  const { user } = useAuth();
  const { isInWatchlist, toggleWatchlist } = useWatchlist(user);
  const isAdded = item ? isInWatchlist(item.id) : false;
  const [isAdding, setIsAdding] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [isArticleExpanded, setIsArticleExpanded] = useState(false);

  const handleShare = () => {
    setIsShareModalOpen(true);
  };

  // For TV Shows, track selected episode
  const isSeries = item?.type === "TV";
  const defaultSeason = item?.seasons?.[0];
  const defaultEpisode = defaultSeason?.episodes?.[0];
  const [selectedSeason, setSelectedSeason] = useState(defaultSeason);
  const [selectedEpisode, setSelectedEpisode] = useState(defaultEpisode);
  const [browsingSeasonNumber, setBrowsingSeasonNumber] = useState(defaultSeason?.seasonNumber || null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [relatedItems, setRelatedItems] = useState<MediaItem[]>(initialRelated);

  useEffect(() => {
    if (item?.type === "TV" && item.seasons && item.seasons.length > 0 && !selectedSeason) {
      const firstSeason = item.seasons[0];
      setSelectedSeason(firstSeason);
      setSelectedEpisode(firstSeason.episodes?.[0]);
      setBrowsingSeasonNumber(firstSeason.seasonNumber || null);
    }
  }, [item?.type, item?.seasons, selectedSeason]);

  useEffect(() => {
    if (!item?.id) return;
    if (initialRelated.length > 0 && propItem?.id === item.id) {
      setRelatedItems(initialRelated);
      return;
    }
    let active = true;
    const fetchRelated = async () => {
      try {
        const related = await getRelatedMedia(item.type, item.genre || '', item.id);
        if (active) setRelatedItems(related);
      } catch (error) {
        console.error("Error fetching related items:", error);
      }
    };

    fetchRelated();
    return () => {
      active = false;
    };
  }, [item?.id, item?.type, item?.genre, initialRelated, propItem?.id]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [localSubtitle, setLocalSubtitle] = useState<{ url: string, label: string } | null>(null);

  // Video aspect ratio, subtitle styles are managed directly by CustomVideoPlayer
  const [aspectRatio, setAspectRatio] = useState<"auto" | "16:9" | "21:9" | "4:3" | "stretch">("auto");
  const [subtitleSize, setSubtitleSize] = useState<"small" | "normal" | "large">("normal");
  const [subtitleColor, setSubtitleColor] = useState<"white" | "yellow" | "cyan">("white");

  const rawVideoUrl = isSeries ? selectedEpisode?.videoUrl : item?.videoUrl;
  const videoUrls = useMemo(() => {
    if (!rawVideoUrl) return [];
    const trimmed = rawVideoUrl.trim();
    if (/<iframe[\s\S]*?<\/iframe>/i.test(trimmed)) {
      const matches = trimmed.match(/<iframe[\s\S]*?<\/iframe>/gi);
      return matches && matches.length > 0 ? matches.map((m: string) => m.trim()) : [trimmed];
    }
    return trimmed.split(/,|\n/).map((u: string) => u.trim()).filter(Boolean);
  }, [rawVideoUrl]);
  const [selectedVideoIndex, setSelectedVideoIndex] = useState(0);
  const [playingMode, setPlayingMode] = useState<"video" | "trailer">("video");

  // Anti-Download & Security Protection
  useEffect(() => {
    // Disable right click inside the app
    const handleContextMenu = (e: MouseEvent) => {
        e.preventDefault();
    };

    // Disable common DevTools shortcuts (F12, Ctrl+Shift+I, Ctrl+U)
    const handleKeyDown = (e: KeyboardEvent) => {
        if (
          e.key === 'F12' || 
          (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'J' || e.key === 'C')) || 
          (e.ctrlKey && e.key === 'U')
        ) {
             e.preventDefault();
             return false;
        }
    };

    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
        window.removeEventListener('contextmenu', handleContextMenu);
        window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const [activeServerId, setActiveServerId] = useState<string | null>(null);
  const [activeServerUrl, setActiveServerUrl] = useState<string | null>(null);
  const [isIframeLoaded, setIsIframeLoaded] = useState(false);

  useEffect(() => {
    setSelectedVideoIndex(0);
    setPlayingMode("video");
    setActiveServerUrl(null);
    setActiveServerId(null);
  }, [item?.id]);

  useEffect(() => {
    setSelectedVideoIndex(0);
    setPlayingMode("video");
    setActiveServerUrl(null);
  }, [selectedEpisode]);

  const playersData = useMemo(() => {
    const data = isSeries ? selectedEpisode?.players : item?.players;
    const list: { label: string, url: string, id: string }[] = [];
    const addedUrls = new Set<string>();
    
    // Add main video URLs first
    videoUrls.forEach((rawUrl, i) => {
      const url = isVidyUrl(rawUrl)
        ? normalizeVidyEmbedInput(rawUrl)
        : isVidFastUrl(rawUrl)
          ? normalizeVidFastEmbedInput(rawUrl)
          : isEmbedMasterUrl(rawUrl)
            ? normalizeEmbedMasterInput(rawUrl)
            : isVidSrcUrl(rawUrl)
              ? normalizeVidSrcInput(rawUrl)
              : isVidaeasyUrl(rawUrl)
                ? normalizeVidaeasyInput(rawUrl)
                : isVidNestUrl(rawUrl)
                  ? normalizeVidNestInput(rawUrl)
                  : rawUrl;
      if (url && !addedUrls.has(url)) {
        list.push({
          label: isVidyUrl(url)
            ? 'Vidy'
            : isVidFastUrl(url)
              ? 'VidFast'
              : isEmbedMasterUrl(url)
                ? 'EmbedMaster'
                : isVidSrcUrl(url)
                  ? 'VidSrc'
                  : isVidaeasyUrl(url)
                    ? 'Vidaeasy'
                    : isVidNestUrl(url)
                      ? 'VidNest'
                      : (list.length === 0 ? 'Server 1 (No Ads)' : `Server ${list.length + 1} (Ads)`),
          url,
          id: `main-${i}`,
        });
        addedUrls.add(url);
      }
    });

    const explicitVidy = data?.vidy ? normalizeVidyEmbedInput(data.vidy) : '';
    const autoVidy = !explicitVidy && item?.tmdbId
      ? (isSeries
          ? buildVidyTvUrl(item.tmdbId, selectedSeason?.seasonNumber || 1, selectedEpisode?.episodeNumber || 1)
          : buildVidyMovieUrl(item.tmdbId))
      : '';
    const vidyUrl = explicitVidy || autoVidy;

    if (vidyUrl && !addedUrls.has(vidyUrl)) {
      list.push({ label: 'Vidy', url: vidyUrl, id: 'vidy' });
      addedUrls.add(vidyUrl);
    }

    const explicitVidFast = data?.vidfast ? normalizeVidFastEmbedInput(data.vidfast) : '';
    const autoVidFast = !explicitVidFast && item?.tmdbId
      ? (isSeries
          ? buildVidFastTvUrl(item.tmdbId, selectedSeason?.seasonNumber || 1, selectedEpisode?.episodeNumber || 1)
          : buildVidFastMovieUrl(item.tmdbId))
      : '';
    const vidfastUrl = explicitVidFast || autoVidFast;

    if (vidfastUrl && !addedUrls.has(vidfastUrl)) {
      list.push({ label: 'VidFast', url: vidfastUrl, id: 'vidfast' });
      addedUrls.add(vidfastUrl);
    }

    const explicitEmbedMaster = data?.embedmaster ? normalizeEmbedMasterInput(data.embedmaster) : '';
    const autoEmbedMaster = !explicitEmbedMaster && item?.tmdbId
      ? (isSeries
          ? buildEmbedMasterTvUrl(item.tmdbId, selectedSeason?.seasonNumber || 1, selectedEpisode?.episodeNumber || 1)
          : buildEmbedMasterMovieUrl(item.tmdbId))
      : '';
    const embedmasterUrl = explicitEmbedMaster || autoEmbedMaster;

    if (embedmasterUrl && !addedUrls.has(embedmasterUrl)) {
      list.push({ label: 'EmbedMaster', url: embedmasterUrl, id: 'embedmaster' });
      addedUrls.add(embedmasterUrl);
    }

    const explicitVidSrc = data?.vidsrc ? normalizeVidSrcInput(data.vidsrc) : '';
    const autoVidSrc = !explicitVidSrc && item?.tmdbId
      ? (isSeries
          ? buildVidSrcTvUrl(item.tmdbId, selectedSeason?.seasonNumber || 1, selectedEpisode?.episodeNumber || 1)
          : buildVidSrcMovieUrl(item.tmdbId))
      : '';
    const vidsrcUrl = explicitVidSrc || autoVidSrc;

    if (vidsrcUrl && !addedUrls.has(vidsrcUrl)) {
      list.push({ label: 'VidSrc', url: vidsrcUrl, id: 'vidsrc' });
      addedUrls.add(vidsrcUrl);
    }

    const explicitVidaeasy = data?.vidaeasy ? normalizeVidaeasyInput(data.vidaeasy) : '';
    const autoVidaeasy = !explicitVidaeasy && item?.tmdbId
      ? (isSeries
          ? buildVidaeasyTvUrl(item.tmdbId, selectedSeason?.seasonNumber || 1, selectedEpisode?.episodeNumber || 1)
          : buildVidaeasyMovieUrl(item.tmdbId))
      : '';
    const vidaeasyUrl = explicitVidaeasy || autoVidaeasy;

    if (vidaeasyUrl && !addedUrls.has(vidaeasyUrl)) {
      list.push({ label: 'Vidaeasy', url: vidaeasyUrl, id: 'vidaeasy' });
      addedUrls.add(vidaeasyUrl);
    }

    const explicitVidNest = data?.vidnest ? normalizeVidNestInput(data.vidnest) : '';
    const autoVidNest = !explicitVidNest && item?.tmdbId
      ? (isSeries
          ? buildVidNestTvUrl(item.tmdbId, selectedSeason?.seasonNumber || 1, selectedEpisode?.episodeNumber || 1)
          : buildVidNestMovieUrl(item.tmdbId))
      : '';
    const vidnestUrl = explicitVidNest || autoVidNest;

    if (vidnestUrl && !addedUrls.has(vidnestUrl)) {
      list.push({ label: 'VidNest', url: vidnestUrl, id: 'vidnest' });
      addedUrls.add(vidnestUrl);
    }

    if (data) {
      if (data.player2) {
        const p2 = isVidyUrl(data.player2)
          ? normalizeVidyEmbedInput(data.player2)
          : isVidFastUrl(data.player2)
            ? normalizeVidFastEmbedInput(data.player2)
            : isEmbedMasterUrl(data.player2)
              ? normalizeEmbedMasterInput(data.player2)
              : isVidSrcUrl(data.player2)
                ? normalizeVidSrcInput(data.player2)
                : isVidaeasyUrl(data.player2)
                  ? normalizeVidaeasyInput(data.player2)
                  : isVidNestUrl(data.player2)
                    ? normalizeVidNestInput(data.player2)
                    : data.player2;
        if (!addedUrls.has(p2)) {
          list.push({
            label: isVidyUrl(p2)
              ? 'Vidy'
              : isVidFastUrl(p2)
                ? 'VidFast'
                : isEmbedMasterUrl(p2)
                  ? 'EmbedMaster'
                  : isVidSrcUrl(p2)
                    ? 'VidSrc'
                    : isVidaeasyUrl(p2)
                      ? 'Vidaeasy'
                      : isVidNestUrl(p2)
                        ? 'VidNest'
                        : (list.length === 0 ? 'Server 1 (No Ads)' : `Server ${list.length + 1} (Ads)`),
            url: p2,
            id: '2',
          });
          addedUrls.add(p2);
        }
      }
      if (data.player3) {
        const p3 = isVidyUrl(data.player3)
          ? normalizeVidyEmbedInput(data.player3)
          : isVidFastUrl(data.player3)
            ? normalizeVidFastEmbedInput(data.player3)
            : isEmbedMasterUrl(data.player3)
              ? normalizeEmbedMasterInput(data.player3)
              : isVidSrcUrl(data.player3)
                ? normalizeVidSrcInput(data.player3)
                : isVidaeasyUrl(data.player3)
                  ? normalizeVidaeasyInput(data.player3)
                  : isVidNestUrl(data.player3)
                    ? normalizeVidNestInput(data.player3)
                    : data.player3;
        if (!addedUrls.has(p3)) {
          list.push({
            label: isVidyUrl(p3)
              ? 'Vidy'
              : isVidFastUrl(p3)
                ? 'VidFast'
                : isEmbedMasterUrl(p3)
                  ? 'EmbedMaster'
                  : isVidSrcUrl(p3)
                    ? 'VidSrc'
                    : isVidaeasyUrl(p3)
                      ? 'Vidaeasy'
                      : isVidNestUrl(p3)
                        ? 'VidNest'
                        : (list.length === 0 ? 'Server 1 (No Ads)' : `Server ${list.length + 1} (Ads)`),
            url: p3,
            id: '3',
          });
          addedUrls.add(p3);
        }
      }
      if (data.player4) {
        const p4 = isVidyUrl(data.player4)
          ? normalizeVidyEmbedInput(data.player4)
          : isVidFastUrl(data.player4)
            ? normalizeVidFastEmbedInput(data.player4)
            : isEmbedMasterUrl(data.player4)
              ? normalizeEmbedMasterInput(data.player4)
              : isVidSrcUrl(data.player4)
                ? normalizeVidSrcInput(data.player4)
                : isVidaeasyUrl(data.player4)
                  ? normalizeVidaeasyInput(data.player4)
                  : isVidNestUrl(data.player4)
                    ? normalizeVidNestInput(data.player4)
                    : data.player4;
        if (!addedUrls.has(p4)) {
          list.push({
            label: isVidyUrl(p4)
              ? 'Vidy'
              : isVidFastUrl(p4)
                ? 'VidFast'
                : isEmbedMasterUrl(p4)
                  ? 'EmbedMaster'
                  : isVidSrcUrl(p4)
                    ? 'VidSrc'
                    : isVidaeasyUrl(p4)
                      ? 'Vidaeasy'
                      : isVidNestUrl(p4)
                        ? 'VidNest'
                        : (list.length === 0 ? 'Server 1 (No Ads)' : `Server ${list.length + 1} (Ads)`),
            url: p4,
            id: '4',
          });
          addedUrls.add(p4);
        }
      }
    }
    return list;
  }, [isSeries, selectedSeason, selectedEpisode, item, videoUrls]);

  const currentVideoUrl = useMemo(() => {
    const selectedServer = activeServerId
      ? playersData.find((p) => p.id === activeServerId)
      : null;
    let url =
      playingMode === "trailer"
        ? item?.trailerUrl
        : (activeServerUrl || selectedServer?.url || videoUrls[selectedVideoIndex] || playersData[0]?.url || null);
    if (url) {
      const iframeMatch = url.match(/<iframe[\s\S]*?\bsrc\s*=\s*["']([^"']+)["']/i);
      if (iframeMatch && iframeMatch[1]) {
        url = iframeMatch[1].trim();
      }
      
      if (url.includes("youtube.com/watch?v=")) {
        url = url.replace("watch?v=", "embed/");
        const ampersandIndex = url.indexOf("&");
        if (ampersandIndex !== -1) {
          url = url.substring(0, ampersandIndex);
        }
      } else if (url.includes("youtu.be/")) {
        url = url.replace("youtu.be/", "youtube.com/embed/");
        const questionIndex = url.indexOf("?");
        if (questionIndex !== -1) {
          url = url.substring(0, questionIndex);
        }
      } else if (isVidyUrl(url)) {
        url = isPlaying ? withVidyAutoplay(url) : normalizeVidyEmbedInput(url);
      } else if (isVidFastUrl(url)) {
        url = isPlaying ? withVidFastAutoplay(url) : normalizeVidFastEmbedInput(url);
      } else if (isEmbedMasterUrl(url)) {
        url = isPlaying ? withEmbedMasterAutoplay(url) : normalizeEmbedMasterInput(url);
      } else if (isVidSrcUrl(url)) {
        url = isPlaying ? withVidSrcAutoplay(url) : normalizeVidSrcInput(url);
      } else if (isVidaeasyUrl(url)) {
        url = isPlaying ? withVidaeasyAutoplay(url) : normalizeVidaeasyInput(url);
      } else if (isVidNestUrl(url)) {
        url = isPlaying ? withVidNestAutoplay(url) : normalizeVidNestInput(url);
      }
    }
    return url;
  }, [playingMode, item, videoUrls, selectedVideoIndex, activeServerUrl, activeServerId, playersData, isPlaying]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const candidateUrls = [currentVideoUrl, playersData[0]?.url].filter(Boolean) as string[];
    const seenOrigins = new Set<string>();
    const addedLinks: HTMLLinkElement[] = [];

    for (const candidate of candidateUrls) {
      try {
        const parsed = new URL(candidate);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") continue;
        const origin = parsed.origin;
        if (seenOrigins.has(origin)) continue;
        seenOrigins.add(origin);

        if (!document.head.querySelector(`link[rel="preconnect"][href="${origin}"]`)) {
          const preconnect = document.createElement("link");
          preconnect.rel = "preconnect";
          preconnect.href = origin;
          preconnect.crossOrigin = "anonymous";
          document.head.appendChild(preconnect);
          addedLinks.push(preconnect);
        }
      } catch {
        // Ignore non-URL embed strings
      }
    }

    return () => {
      for (const link of addedLinks) {
        link.remove();
      }
    };
  }, [currentVideoUrl, playersData]);

  useEffect(() => {
    setIsIframeLoaded(false);
  }, [currentVideoUrl, isPlaying]);

  const handleAdClick = () => {
    if (settings?.adDirectLink) {
      const newWin = window.open(settings.adDirectLink, '_blank');
      if (newWin) {
        newWin.blur();
        window.focus();
      }
    }
  };

  const subtitleVttTextRaw = playingMode === "trailer" ? null : (isSeries
    ? selectedEpisode?.subtitle_vtt
    : item?.subtitle_vtt);

  const [dynamicSubtitleUrl, setDynamicSubtitleUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!subtitleVttTextRaw) {
      setDynamicSubtitleUrl(null);
      return;
    }

    let active = true;
    let objectUrl: string | null = null;

    const prepareSubtitle = async () => {
      let text = subtitleVttTextRaw;
      if (!subtitleVttTextRaw.trimStart().startsWith("WEBVTT")) {
        try {
          const LZString = (await import("lz-string")).default;
          const decompressed = LZString.decompressFromUTF16(subtitleVttTextRaw);
          if (decompressed) text = decompressed;
        } catch {
          text = subtitleVttTextRaw;
        }
      }
      if (!active) return;
      const blob = new Blob([text], { type: 'text/vtt' });
      objectUrl = URL.createObjectURL(blob);
      setDynamicSubtitleUrl(objectUrl);
    };

    prepareSubtitle();

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [subtitleVttTextRaw]);

  const currentSubtitleUrl = playingMode === "trailer" ? null : 
    (dynamicSubtitleUrl || (isSeries ? selectedEpisode?.subtitleUrl : item?.subtitleUrl));

  const prevItemIdRef = useRef<string | undefined>(item?.id);
  useEffect(() => {
    if (!item) return;
    const itemChanged = prevItemIdRef.current !== item.id;
    prevItemIdRef.current = item.id;

    if (itemChanged) {
      setSelectedSeason(item.seasons?.[0]);
      setSelectedEpisode(item.seasons?.[0]?.episodes?.[0]);
      setBrowsingSeasonNumber(item.seasons?.[0]?.seasonNumber || null);
      setIsPlaying(false);
    } else if (!selectedSeason && item.seasons && item.seasons.length > 0) {
      const firstSeason = item.seasons[0];
      setSelectedSeason(firstSeason);
      setSelectedEpisode(firstSeason.episodes?.[0]);
      setBrowsingSeasonNumber(firstSeason.seasonNumber || null);
    }
  }, [item, selectedSeason]);

  useEffect(() => {
    if (selectedSeason) {
      setBrowsingSeasonNumber(selectedSeason.seasonNumber);
    }
  }, [selectedSeason]);

  // Subtitles and Skip Intro transitions are now managed directly inside the custom lightweight video player.
  const handleSubtitleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    let text = await file.text();
    
    // Convert simple SRT to VTT if needed for browser native parsing support
    if (file.name.endsWith('.srt') || text.trim().match(/^\d+$/m)) {
      text = 'WEBVTT\n\n' + text.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    }

    const blob = new Blob([text], { type: 'text/vtt' });
    const url = URL.createObjectURL(blob);
    
    setLocalSubtitle({ url, label: file.name });
    
    // reset input
    e.target.value = '';
  };

  const handlePlay = () => {
    handleAdClick();
    setPlayingMode("video");
    if (
      videoUrls[selectedVideoIndex] ||
      (isSeries && selectedEpisode?.videoUrl) ||
      item?.videoUrl ||
      playersData.length > 0
    ) {
      setIsPlaying(true);
    } else {
      alert("No video URL available for this item.");
    }
  };

  const handleAddToWatchlist = async () => {
    if (!item) return;
    setIsAdding(true);
    try {
      const added = await toggleWatchlist(item);
      if (added) {
        toast.success(`Saved "${item.title}" to My List!`, { icon: '🔖' });
      } else {
        toast.success(`Removed "${item.title}" from My List`);
      }
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Please sign in to save titles to your personal Watchlist.");
    } finally {
      setIsAdding(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason) {
      alert("Please select a reason");
      return;
    }
    setIsSubmittingReport(true);
    try {
      await saveReport(item.id, reportReason);
      alert("Report submitted successfully. We will review it shortly.");
      setIsReportModalOpen(false);
      setReportReason("");
    } catch (error: any) {
      console.error(error);
      alert("Failed to submit report.");
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const handleSkipIntro = () => {
    // Handled internally within CustomVideoPlayer
  };

  const handleNextEpisode = () => {
    if (!isSeries || !item?.seasons || !selectedSeason || !selectedEpisode) return;
    
    const seasonIndex = item.seasons.findIndex(s => s.seasonNumber === selectedSeason.seasonNumber);
    if (seasonIndex === -1) return;
    
    const season = item.seasons[seasonIndex];
    if (!season.episodes) return;
    const epIndex = season.episodes.findIndex(e => e.episodeNumber === selectedEpisode.episodeNumber);
    
    if (epIndex >= 0 && epIndex < season.episodes.length - 1) {
      // Next episode in current season
      const nextEp = season.episodes[epIndex + 1];
      setSelectedEpisode(nextEp);
      setIsPlaying(Boolean(
        nextEp.videoUrl ||
        nextEp.players?.vidy ||
        nextEp.players?.vidfast ||
        nextEp.players?.embedmaster ||
        nextEp.players?.vidsrc ||
        nextEp.players?.vidaeasy ||
        nextEp.players?.vidnest ||
        nextEp.players?.player2 ||
        nextEp.players?.player3 ||
        nextEp.players?.player4 ||
        item?.tmdbId
      ));
    } else if (seasonIndex < item.seasons.length - 1) {
      // First episode of next season
      const nextSeason = item.seasons[seasonIndex + 1];
      if (nextSeason.episodes && nextSeason.episodes.length > 0) {
        const nextEp = nextSeason.episodes[0];
        setSelectedSeason(nextSeason);
        setSelectedEpisode(nextEp);
        setIsPlaying(Boolean(
          nextEp.videoUrl ||
          nextEp.players?.vidy ||
          nextEp.players?.vidfast ||
          nextEp.players?.embedmaster ||
          nextEp.players?.vidsrc ||
          nextEp.players?.vidaeasy ||
          nextEp.players?.vidnest ||
          nextEp.players?.player2 ||
          nextEp.players?.player3 ||
          nextEp.players?.player4 ||
          item?.tmdbId
        ));
      } else {
        alert("Next season has no episodes available yet.");
      }
    } else {
      alert("You have reached the final episode!");
    }
  };

  if (loading) {
    return (
      <div className="flex-grow flex items-center justify-center min-h-[50vh]">
        <SEO />
        <div className="w-8 h-8 border-4 border-[#2a2a2a] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="flex-grow flex flex-col items-center justify-center text-center p-8 gap-4 min-h-[50vh]">
        <SEO title="Media Not Found" />
        <h2 className="text-2xl font-bold text-white">Media Not Found</h2>
        <p className="text-gray-400">The requested movie or show could not be found.</p>
        <button onClick={() => router.push('/')} className="px-6 py-2 bg-red-700 text-white font-medium rounded">Return Home</button>
      </div>
    );
  }


  const playerBackdropSrc = optimizeImageUrl(item.bannerUrl || item.heroUrl || item.imageUrl, "hero");
  const detailsPosterSrc = optimizeImageUrl(item.imageUrl, "poster");

  return (
    <>
      <SEO item={item} type={item.type === 'MOVIE' ? 'video.movie' : 'video.tv_show'} />
      {isShareModalOpen && (
        <ShareModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          url={`https://moviezen.me/${item.type === 'MOVIE' ? 'movie' : 'tv'}/${item.slug || item.id}`}
          title={item.title}
        />
      )}

      <div className="p-6 md:p-10 max-w-[1600px] mx-auto w-full flex-grow flex flex-col items-center">
        {/* Breadcrumb Navigation */}
        <Breadcrumbs 
          items={[
            { label: item.type === 'MOVIE' ? 'Movies' : 'TV Shows', path: item.type === 'MOVIE' ? '/movies' : '/tv-series' },
            ...(isSeries && selectedSeason ? [
              { label: item.title, path: `/${item.type === 'MOVIE' ? 'movie' : 'tv'}/${item.slug || item.id}` },
              { label: `Season ${selectedSeason.seasonNumber}` }
            ] : [
              { label: item.title }
            ])
          ]}
        />

        <div className="w-full max-w-6xl flex flex-col gap-6">
        {/* Action bar above player */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Series Only */}
          {isSeries ? (
            <div className="flex gap-4">
              <button
                onClick={onBack}
                aria-label="Go Back"
                className="bg-red-700/80 hover:bg-red-600 w-10 h-10 rounded flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="text-white w-5 h-5" />
              </button>
              <button className="bg-red-700 hover:bg-red-600 text-white px-6 py-2 rounded font-semibold text-sm transition-colors">
                Series Home
              </button>
            </div>
          ) : <div />}
        </div>

        {/* Top Banner Ad Slot */}
        <AdBannerSlot slot="watchTop" settings={settings} />

        {/* Video Player Area */}
        <div 
          className="w-full bg-black border border-[#2a2a2a] rounded-xl relative overflow-hidden flex items-center justify-center group"
          style={{
            aspectRatio: aspectRatio === "auto" || aspectRatio === "stretch" ? "16/9" : aspectRatio.replace(":", "/"),
          }}
        >
          <VideoPlayerErrorBoundary fallbackUrl={currentVideoUrl || undefined}>
            {/* Hidden File Input for Subtitles */}
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleSubtitleUpload} 
              accept=".srt,.vtt" 
              className="hidden" 
            />
            {isPlaying && currentVideoUrl ? (
              <>
                {(
                  currentVideoUrl.toLowerCase().includes('.mp4') || 
                  currentVideoUrl.toLowerCase().includes('.m3u8') || 
                  currentVideoUrl.toLowerCase().includes('.mkv') || 
                  currentVideoUrl.toLowerCase().includes('.webm') || 
                  currentVideoUrl.includes('firebasestorage.googleapis.com') ||
                  currentVideoUrl.includes('herokuapp.com/stream') ||
                  currentVideoUrl.includes('/stream/')
                ) ? (
                  <CustomVideoPlayer
                    videoUrl={currentVideoUrl}
                    videoUrls={videoUrls}
                    selectedVideoIndex={selectedVideoIndex}
                    setSelectedVideoIndex={setSelectedVideoIndex}
                    subtitleUrl={currentSubtitleUrl}
                    localSubtitle={localSubtitle}
                    onSubtitleUpload={handleSubtitleUpload}
                    isSeries={isSeries}
                    onNextEpisode={isSeries ? handleNextEpisode : undefined}
                    onSkipIntro={handleSkipIntro}
                    title={item.title + (isSeries && selectedEpisode ? ` - S${selectedSeason?.seasonNumber || 1} E${selectedEpisode?.episodeNumber || 1}` : "")}
                    onBack={onBack}
                    aspectRatio={aspectRatio}
                    setAspectRatio={setAspectRatio}
                    subtitleSize={subtitleSize}
                    setSubtitleSize={setSubtitleSize}
                    subtitleColor={subtitleColor}
                    setSubtitleColor={setSubtitleColor}
                  />
                ) : (
                  <>
                    {!isIframeLoaded && (
                      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/90 pointer-events-none gap-3">
                        <div className="w-10 h-10 border-4 border-red-600/30 border-t-red-600 rounded-full animate-spin" />
                        <span className="text-xs font-medium text-gray-300 tracking-wide">Connecting to stream...</span>
                      </div>
                    )}
                    <iframe
                      key={currentVideoUrl}
                      src={currentVideoUrl}
                      loading="eager"
                      onLoad={() => setIsIframeLoaded(true)}
                      className="absolute inset-0 w-full h-full border-0 z-10 bg-black"
                      allowFullScreen
                      allow="encrypted-media *; autoplay *; fullscreen *; accelerometer; clipboard-write; gyroscope; picture-in-picture *"
                      referrerPolicy="origin"
                      title={
                        isVidyUrl(currentVideoUrl)
                          ? `${item.title} - Vidy Embed Player`
                          : isVidFastUrl(currentVideoUrl)
                            ? `${item.title} - VidFast Embed Player`
                            : isEmbedMasterUrl(currentVideoUrl)
                              ? `${item.title} - EmbedMaster Embed Player`
                              : isVidSrcUrl(currentVideoUrl)
                                ? `${item.title} - VidSrc Embed Player`
                                : isVidaeasyUrl(currentVideoUrl)
                                  ? `${item.title} - Vidaeasy Embed Player`
                                  : isVidNestUrl(currentVideoUrl)
                                    ? `${item.title} - VidNest Embed Player`
                                    : "Video Player"
                      }
                    />
                  </>
                )}
              </>
            ) : (
              <>
                {isOptimizableImageSrc(playerBackdropSrc) && (
                  <Image
                    src={playerBackdropSrc}
                    alt={`${item.title} Full ${item.type === 'MOVIE' ? 'Movie' : 'TV Series'} Backdrop`}
                    fill
                    priority
                    loading="eager"
                    sizes="(max-width: 768px) 100vw, 1152px"
                    referrerPolicy="no-referrer"
                    className="object-cover opacity-45"
                  />
                )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/45"></div>

              <div className="relative z-10 flex flex-col items-center gap-6">
                {item.isUpcoming && !currentVideoUrl ? (
                  <div className="flex flex-col items-center gap-4 bg-black/60 px-8 py-6 rounded-2xl border border-yellow-500/30 backdrop-blur-md shadow-[0_0_50px_rgba(234,179,8,0.15)] max-w-sm text-center">
                    <span className="text-yellow-500 font-bold uppercase tracking-widest text-sm">UPCOMING</span>
                    <p className="text-white font-black text-2xl">This {item.type === "MOVIE" ? "Movie" : "Series"} is Upcoming</p>
                    <p className="text-gray-400 text-sm">
                      Check back later when it's officially released!
                    </p>
                  </div>
                ) : (
                  <>
                    <button
                      onClick={handlePlay}
                      aria-label="Play Video"
                      className="w-20 h-20 bg-white hover:bg-gray-200 rounded-full flex items-center justify-center transition-transform hover:scale-110 shadow-[0_0_30px_rgba(255,255,255,0.3)]"
                    >
                      <Play className="fill-black w-8 h-8 ml-1" />
                    </button>
                    
                    {videoUrls.length > 1 && (
                      <div className="flex items-center gap-3 bg-black/60 px-4 py-2 rounded-lg border border-white/10 backdrop-blur-sm flex-wrap justify-center">
                        <span className="text-gray-300 font-medium text-sm">Quality:</span>
                        <div className="flex gap-2">
                          {videoUrls.map((url: string, idx: number) => {
                            let label = `Source ${idx + 1}`;
                            if (url.toLowerCase().includes('1080')) label = '1080p';
                            else if (url.toLowerCase().includes('720')) label = '720p';
                            else if (url.toLowerCase().includes('480')) label = '480p';
                            else if (url.toLowerCase().includes('4k')) label = '4K';
                            
                            return (
                              <button 
                                key={idx} 
                                onClick={() => setSelectedVideoIndex(idx)}
                                className={`px-3 py-1.5 rounded font-bold text-sm transition-colors border ${selectedVideoIndex === idx ? 'bg-red-600 text-white border-red-600' : 'bg-[#1a1a1a] text-gray-300 border-[#2a2a2a] hover:border-gray-500 hover:text-white'}`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}
          </VideoPlayerErrorBoundary>
        </div>

        {/* Player Selection */}
        <div className="w-full flex-col md:flex-row flex items-start md:items-center justify-between gap-4 py-4 px-2 bg-black/40 border border-[#2a2a2a] rounded-lg mt-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-gray-400 text-sm font-medium">Having trouble? Try another server.</span>
            <div className="flex flex-wrap gap-2">
              {playersData.map((player, index) => {
                const isActive =
                  activeServerUrl === player.url ||
                  (!activeServerUrl && activeServerId === player.id) ||
                  (!activeServerUrl && !activeServerId && index === 0);
                const isEmbedServer =
                  player.id === 'vidy' ||
                  player.id === 'vidfast' ||
                  player.id === 'embedmaster' ||
                  player.id === 'vidsrc' ||
                  player.id === 'vidaeasy' ||
                  player.id === 'vidnest' ||
                  isVidyUrl(player.url) ||
                  isVidFastUrl(player.url) ||
                  isEmbedMasterUrl(player.url) ||
                  isVidSrcUrl(player.url) ||
                  isVidaeasyUrl(player.url) ||
                  isVidNestUrl(player.url);
                return (
                  <button
                    key={player.id}
                    onClick={() => {
                      if (player.label.includes('(Ads)')) {
                        handleAdClick();
                      }
                      setPlayingMode("video");
                      setActiveServerId(player.id);
                      setActiveServerUrl(player.url);
                      setIsPlaying(true);
                    }}
                    className={`px-4 py-1.5 rounded-lg font-bold text-sm transition-all border flex items-center gap-1.5 ${
                      isActive
                        ? isEmbedServer
                          ? 'bg-red-600 text-white border-red-500 shadow-[0_0_15px_rgba(220,38,38,0.35)]'
                          : 'bg-green-600 text-white border-green-500 shadow-[0_0_15px_rgba(34,197,94,0.3)]'
                        : 'bg-[#1a1a1a] text-gray-300 border-[#2a2a2a] hover:border-gray-500 hover:text-white'
                    }`}
                  >
                    {isEmbedServer && <Play className="w-3.5 h-3.5 fill-current" />}
                    {player.label}
                  </button>
                );
              })}
              {playersData.length === 0 && (
                <span className="text-gray-500 text-sm">Main Player Only</span>
              )}
            </div>
          </div>
        </div>

        {/* Social Media Movie Alert Channels */}
        <SocialAlertLinks settings={settings} />

        {/* Below Player Banner Ad Slot */}
        <AdBannerSlot slot="watchBottom" settings={settings} className="my-2" />

        {/* Below Player Actions */}
        <div className="flex justify-between items-center py-2 mb-4">
          <button 
            onClick={() => setIsReportModalOpen(true)}
            className="bg-red-900/60 hover:bg-red-900/80 hover:shadow-[0_0_15px_rgba(220,38,38,0.3)] text-white font-medium px-4 py-2 rounded flex items-center gap-2 transition-all duration-300 text-sm hover:scale-[1.05]"
          >
            <Flag className="w-4 h-4" /> Report
          </button>

          <div className="flex gap-2">
            <button 
              onClick={handleShare}
              className="bg-[#1a1a1a] hover:bg-[#2a2a2a] border border-[#2a2a2a] hover:border-blue-500/50 hover:shadow-[0_0_15px_rgba(59,130,246,0.2)] text-white px-4 py-2 rounded flex items-center gap-2 text-sm font-medium transition-all duration-300 hover:scale-[1.05]"
            >
              <Share2 className="w-4 h-4" /> Share
            </button>
          </div>
        </div>

        {/* Unified Details Hero Card */}
        <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-6 md:p-8 flex flex-col md:flex-row gap-8 mb-8">
          <div className="w-40 sm:w-56 aspect-[2/3] shrink-0 relative rounded-lg overflow-hidden shadow-lg shadow-black/50 mx-auto md:mx-0 bg-[#141414]">
            {isOptimizableImageSrc(detailsPosterSrc) && (
              <Image
                src={detailsPosterSrc}
                alt={`${item.title} Full ${item.type === 'MOVIE' ? 'Movie' : 'TV Series'} Poster`}
                fill
                sizes="(max-width: 640px) 160px, 224px"
                referrerPolicy="no-referrer"
                loading="lazy"
                className="object-cover rounded-lg"
              />
            )}
          </div>
          <div className="flex flex-col max-w-3xl w-full">
            <div className="flex items-center gap-4 mb-2 flex-wrap">
              <h1 className="text-4xl text-white font-bold">
                {item.title}{" "}
                <span className="text-gray-400 text-3xl">({item.year})</span>
              </h1>
              {isPlaying && (
                <span className="flex items-center gap-2 bg-[#222222] text-white text-[10px] sm:text-xs font-bold px-3 py-1.5 rounded outline outline-1 outline-red-500/50 shadow-[0_0_15px_rgba(220,38,38,0.4)] uppercase tracking-wider">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                  </span>
                  Playing
                </span>
              )}
            </div>
            {item.network && (
              <p className="text-red-600 font-semibold text-sm mb-4">
                {item.network}
              </p>
            )}

            <div className="flex items-center gap-4 text-xs font-semibold text-gray-300 mb-6 flex-wrap">
              <div className="flex gap-2">
                <span className="bg-yellow-500 text-black px-1.5 rounded-sm">
                  IMDb
                </span>
                <span>{item.rating || "N/A"}</span>
              </div>
              {((item.genres && item.genres.length > 0) || item.genre) && (
                <span className="flex items-center gap-2 flex-wrap">
                  <span className="text-gray-400">Genre:</span>{" "}
                  {item.genres && item.genres.length > 0 
                    ? item.genres.map((g, i) => (
                        <React.Fragment key={g}>
                          <Link href={`/discover?q=${encodeURIComponent(g)}`} className="text-white hover:text-red-500 transition-colors underline decoration-transparent hover:decoration-red-500">
                            {g}
                          </Link>
                          {i < (item.genres?.length || 0) - 1 ? <span className="text-gray-400">,</span> : null}
                        </React.Fragment>
                      ))
                    : item.genre?.split(',').map((g, i, arr) => (
                        <React.Fragment key={g}>
                          <Link href={`/discover?q=${encodeURIComponent(g.trim())}`} className="text-white hover:text-red-500 transition-colors underline decoration-transparent hover:decoration-red-500">
                            {g.trim()}
                          </Link>
                          {i < arr.length - 1 ? <span className="text-gray-400">,</span> : null}
                        </React.Fragment>
                      ))}
                </span>
              )}
              {item.duration && (
                <span>
                  <span className="text-gray-400">Duration:</span>{" "}
                  {item.duration}
                </span>
              )}
              {item.country && (
                <span className="flex items-center gap-2 flex-wrap">
                  <span className="text-gray-400">Country:</span>{" "}
                  {item.country.split(',').map((c, i, arr) => (
                    <React.Fragment key={c}>
                      <Link href={`/discover?q=${encodeURIComponent(c.trim())}`} className="text-white hover:text-red-500 transition-colors underline decoration-transparent hover:decoration-red-500">
                        {c.trim()}
                      </Link>
                      {i < arr.length - 1 ? <span className="text-gray-400">,</span> : null}
                    </React.Fragment>
                  ))}
                </span>
              )}
              {item.releaseDate && (
                <span>
                  <span className="text-gray-400">Released:</span>{" "}
                  {item.releaseDate}
                </span>
              )}
              <span>
                <span className="text-gray-400">Type:</span>{" "}
                {item.type === "MOVIE" ? "Movie" : "TV Series"}
              </span>
            </div>

            <div className="flex flex-wrap gap-3 sm:gap-4 mb-8">
              <button 
                onClick={() => {
                  handleAdClick();
                  if (item.trailerUrl) {
                    setPlayingMode("trailer");
                    setIsPlaying(true);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  } else {
                    alert("No trailer available for this item.");
                  }
                }}
                className="bg-[#1a1a1a] hover:bg-black border border-[#2a2a2a] hover:border-gray-500 hover:shadow-[0_0_15px_rgba(255,255,255,0.1)] text-white px-6 py-2 rounded flex items-center gap-2 text-sm font-medium transition-all duration-300 hover:scale-[1.05]"
              >
                <Play className="w-4 h-4" /> Trailer
              </button>
              <button className="bg-[#1a1a1a] hover:bg-black border border-[#2a2a2a] hover:border-pink-500/50 hover:shadow-[0_0_15px_rgba(236,72,153,0.2)] text-white px-6 py-2 rounded flex items-center gap-2 text-sm font-medium transition-all duration-300 hover:scale-[1.05]">
                <svg
                  className="w-4 h-4 fill-white flex-shrink-0 group-hover:fill-pink-500 transition-colors duration-300"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
                Like
              </button>
              <button
                onClick={handleAddToWatchlist}
                disabled={isAdding}
                className={`border text-white px-6 py-2 rounded flex items-center gap-2 text-sm font-medium transition-all duration-300 hover:scale-[1.05] ${
                  isAdded
                    ? "bg-red-700 hover:bg-red-600 border-red-600 shadow-[0_0_15px_rgba(220,38,38,0.4)]"
                    : "bg-[#1a1a1a] hover:bg-black border-[#2a2a2a] hover:border-red-500/50 hover:shadow-[0_0_15px_rgba(220,38,38,0.2)]"
                }`}
                title={isAdded ? "Remove from My List" : "Add to My List"}
              >
                {isAdded ? (
                  <Check className="w-4 h-4 text-white stroke-[2.5]" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                {isAdded ? "In Watchlist" : "Watchlist"}
              </button>
              <button
                onClick={handleShare}
                className="bg-[#1a1a1a] hover:bg-black border border-[#2a2a2a] hover:border-blue-500/50 hover:shadow-[0_0_15px_rgba(59,130,246,0.2)] text-white px-6 py-2 rounded flex items-center gap-2 text-sm font-medium transition-all duration-300 hover:scale-[1.05]"
              >
                <Share2 className="w-4 h-4" /> Share
              </button>
            </div>

            <div>
              <div 
                id="movie-description-container" 
                className={`text-sm leading-relaxed text-gray-300 relative ${!isArticleExpanded && item.articleBody ? 'max-h-[150px] overflow-hidden' : ''}`}
              >
                {item.description && (
                  <p className={item.articleBody ? "mb-6 text-gray-200" : ""}>{item.description}</p>
                )}
                {item.articleBody ? (
                  <div className="markdown-body">
                    <Markdown>{item.articleBody}</Markdown>
                  </div>
                ) : (
                  !item.description && "No description available."
                )}
                {!isArticleExpanded && item.articleBody && (
                  <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-[#1a1a1a] to-transparent pointer-events-none"></div>
                )}
              </div>
              {item.articleBody && (
                <button 
                  onClick={() => setIsArticleExpanded(!isArticleExpanded)}
                  className="mt-2 text-red-600 hover:text-red-400 text-sm font-semibold focus:outline-none transition-colors"
                >
                  {isArticleExpanded ? "Show Less" : "Read More..."}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Cast section - common for both */}
        {item.cast && item.cast.length > 0 && (
          <div className="w-full mb-8 bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-6 md:p-8">
            <h2 className="text-white font-bold text-xl mb-6">Cast</h2>
            <div className="flex gap-6 overflow-x-auto pb-4 scrollbar-hide">
              {item.cast.map((actor, i) => (
                <CastMember key={i} name={actor} />
              ))}
            </div>
          </div>
        )}

        {/* Series Episodes block */}
        {isSeries && (
          <div className="flex flex-col gap-4 w-full mb-8">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="flex items-center gap-3">
                <svg viewBox="0 0 24 24" className="w-6 h-6 fill-white" aria-hidden="true">
                  <path d="M2 11h20v2H2zm0-4h20v2H2zm0 8h20v2H2z" />
                </svg>
                <h2 className="text-2xl font-bold text-white">
                  Episodes
                </h2>
              </div>

              {item.seasons && item.seasons.length > 0 && (
                <select
                  aria-label="Select season"
                  className="bg-[#1a1a1a] border border-[#2a2a2a] text-white px-4 py-2 rounded-lg cursor-pointer hover:border-gray-500 transition-colors focus:outline-none focus:border-[#2a2a2a]"
                  value={browsingSeasonNumber || undefined}
                  onChange={(e) => setBrowsingSeasonNumber(Number(e.target.value))}
                >
                  {item.seasons.map((s) => (
                    <option key={s.seasonNumber} value={s.seasonNumber}>
                      Season {s.seasonNumber}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {item.seasons && item.seasons.length > 0 ? (
              <div className="flex flex-col gap-4">
                {item.seasons
                  .filter((season) => season.seasonNumber === browsingSeasonNumber)
                  .map((season) => (
                  <div
                    key={season.seasonNumber}
                    className="flex flex-col gap-4"
                  >
                    {season.episodes.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-4">
                        {season.episodes.map((ep) => (
                          <div
                            key={ep.episodeNumber}
                            onClick={() => {
                              handleAdClick();
                              setSelectedSeason(season);
                              setSelectedEpisode(ep);
                              setIsPlaying(Boolean(
                                ep.videoUrl ||
                                ep.players?.vidy ||
                                ep.players?.vidfast ||
                                ep.players?.embedmaster ||
                                ep.players?.vidsrc ||
                                ep.players?.vidaeasy ||
                                ep.players?.vidnest ||
                                ep.players?.player2 ||
                                ep.players?.player3 ||
                                ep.players?.player4 ||
                                item?.tmdbId
                              ));
                            }}
                            className={`relative overflow-hidden p-4 min-h-[100px] rounded-xl flex flex-col justify-end gap-2 border cursor-pointer transition-all duration-300 transform hover:-translate-y-1 ${selectedEpisode?.episodeNumber === ep.episodeNumber && selectedSeason?.seasonNumber === season.seasonNumber ? "bg-red-900/20 border-red-600/50 shadow-[0_4px_20px_rgba(220,38,38,0.2)]" : "bg-gradient-to-t from-black/80 to-[#1a1a1a]/40 border-white/5 hover:border-white/20"}`}
                          >
                            <div className="absolute inset-0 bg-black/40 pointer-events-none" />
                            <div className="relative z-10 flex justify-between items-start gap-2">
                              <span className="text-[10px] text-gray-400 font-bold tracking-wider uppercase shrink-0 bg-black/60 px-2 py-1 rounded inline-block">
                                {ep.releaseDate || `EPISODE ${ep.episodeNumber}`}
                              </span>
                              {selectedEpisode?.episodeNumber === ep.episodeNumber && selectedSeason?.seasonNumber === season.seasonNumber && (
                                <span className="flex h-3 w-3 relative">
                                  {isPlaying && (
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75"></span>
                                  )}
                                  <span className="relative inline-flex rounded-full h-3 w-3 bg-red-600"></span>
                                </span>
                              )}
                            </div>
                            <h3 className="relative z-10 text-white font-bold text-sm leading-snug line-clamp-2 mt-auto">
                              {ep.title || `Episode ${ep.episodeNumber}`}
                            </h3>
                          </div>
                        ))} 
                      </div>
                    ) : (
                      <div className="text-gray-500 text-sm py-4">
                        No episodes available in this season.
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-gray-500 text-sm py-4">
                No seasons and episodes available.
              </div>
            )}
          </div>
        )}

        {/* In-Feed Banner Ad Slot above Related Items */}
        <AdBannerSlot slot="inFeed" settings={settings} className="mt-6 mb-2" />

        {/* Related Items Section */}
        {relatedItems.length > 0 && (
          <div className="w-full mt-12 bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-6 md:p-8">
            <h2 className="text-white font-bold text-xl mb-6">You May Also Like</h2>
            <div className="flex overflow-x-auto gap-4 pb-4 hide-scrollbar">
              {relatedItems.map((relatedItem) => (
                <div key={relatedItem.id} className="w-[120px] sm:w-[160px] md:w-[200px] lg:w-[220px] shrink-0">
                  <MovieCard
                    item={relatedItem}
                    onClick={() => {
                      if (onSelectMedia) {
                        onSelectMedia(relatedItem);
                      } else {
                        router.push(`/${relatedItem.type === 'MOVIE' ? 'movie' : 'tv'}/${relatedItem.slug || relatedItem.id}`);
                      }
                      // Smooth scroll to top when changing videos
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Report Modal */}
      {isReportModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#111111] border border-[#2a2a2a] rounded-xl w-full max-w-md p-6 flex flex-col gap-6 animate-in zoom-in-95">
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <Flag className="w-5 h-5 text-red-600" />
              Report Content
            </h3>
            <p className="text-sm text-gray-400">
              Please let us know why you are reporting this content.
            </p>

            <form onSubmit={handleReportSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                {[
                  "Broken video/audio",
                  "Inappropriate content",
                  "Spam or misleading",
                  "Copyright violation",
                  "Other",
                ].map((reason) => (
                  <label
                    key={reason}
                    className="flex items-center gap-3 p-3 rounded-lg border border-[#2a2a2a] cursor-pointer hover:bg-[#1a1a1a] transition-colors"
                  >
                    <input
                      type="radio"
                      name="reportReason"
                      value={reason}
                      checked={reportReason === reason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="accent-red-600"
                    />
                    <span className="text-white text-sm">{reason}</span>
                  </label>
                ))}
              </div>

              <div className="flex gap-3 justify-end mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setIsReportModalOpen(false);
                    setReportReason("");
                  }}
                  className="px-4 py-2 rounded font-medium text-gray-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!reportReason || isSubmittingReport}
                  className="bg-red-700 hover:bg-red-600 disabled:opacity-50 text-white px-6 py-2 rounded font-medium transition-colors"
                >
                  {isSubmittingReport ? "Submitting..." : "Submit Report"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    </>
  );
}
