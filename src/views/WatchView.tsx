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
import { saveToWatchlist, saveReport, db } from "../firebase";
import { doc, getDoc, collection, query, where, limit, getDocs } from "firebase/firestore";
import { Plyr } from "plyr-react";
import Hls from "hls.js";
import "plyr/dist/plyr.css";
import VideoPlayerErrorBoundary from "../components/VideoPlayerErrorBoundary";
import SEO from "../components/SEO";
import Breadcrumbs from "../components/Breadcrumbs";
import { useParams, useNavigate, Link } from "react-router-dom";
import toast from "react-hot-toast";
import ShareModal from "../components/ShareModal";
import MovieCard from "../components/MovieCard";
import Markdown from 'react-markdown';
import { ChevronDown } from "lucide-react";

interface WatchViewProps {
  item: MediaItem | null;
  onBack: () => void;
  onSelectMedia?: (item: MediaItem) => void;
}

import CastMember from "../components/CastMember";

export default function WatchView({ item: propItem, onBack, onSelectMedia }: WatchViewProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [item, setItem] = useState<MediaItem | null>(propItem);
  const [loading, setLoading] = useState(!propItem);

  useEffect(() => {
    if (propItem) {
      setItem(propItem);
      setLoading(false);
    } else if (id) {
      // Fetch from API or Firestore
      setLoading(true);
      const fetchItem = async () => {
        try {
          if (id.length === 20) {
            const docRef = doc(db, "media", id);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
              setItem({ id: docSnap.id, ...docSnap.data() } as MediaItem);
              return;
            }
          }
          
          // Try fetching by slug
          const slugQuery = query(collection(db, "media"), where("slug", "==", id), limit(1));
          const slugSnap = await getDocs(slugQuery);
          if (!slugSnap.empty) {
            setItem({ id: slugSnap.docs[0].id, ...slugSnap.docs[0].data() } as MediaItem);
          } else {
            console.error("No such document!");
          }
        } catch (error) {
          console.error("Error fetching media:", error);
        } finally {
          setLoading(false);
        }
      };
      
      fetchItem();
    }
  }, [propItem, id]);

  const [isAdding, setIsAdding] = useState(false);
  const [isAdded, setIsAdded] = useState(false);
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
  const [relatedItems, setRelatedItems] = useState<MediaItem[]>([]);

  useEffect(() => {
    if (item) {
      const fetchRelated = async () => {
        try {
          // 1. Try fetching by genre and type
          const q1 = query(
            collection(db, "media"),
            where("type", "==", item.type),
            where("genre", "==", item.genre),
            where("status", "==", "Published"),
            limit(15)
          );
          const snap1 = await getDocs(q1);
          let related = snap1.docs
            .map((doc) => ({ id: doc.id, ...doc.data() } as MediaItem))
            .filter((i) => i.id !== item.id);
            
          // 2. If not enough, fetch more by type
          if (related.length < 5) {
            const q2 = query(
              collection(db, "media"),
              where("type", "==", item.type),
              where("status", "==", "Published"),
              limit(15)
            );
            const snap2 = await getDocs(q2);
            const more = snap2.docs
              .map((doc) => ({ id: doc.id, ...doc.data() } as MediaItem))
              .filter((i) => i.id !== item.id);
              
            const existingIds = new Set(related.map(r => r.id));
            for (const m of more) {
              if (!existingIds.has(m.id)) {
                related.push(m);
                existingIds.add(m.id);
              }
            }
          }

          setRelatedItems(related.slice(0, 10));
        } catch (error) {
          console.error("Error fetching related items:", error);
        }
      };
      
      fetchRelated();
    }
  }, [item]);

  const plyrRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [localSubtitle, setLocalSubtitle] = useState<{ url: string, label: string } | null>(null);

  const [aspectRatio, setAspectRatio] = useState<"auto" | "16:9" | "21:9" | "4:3" | "stretch">("auto");
  const [subtitleSize, setSubtitleSize] = useState<"small" | "normal" | "large">("normal");
  const [subtitleColor, setSubtitleColor] = useState<"white" | "yellow" | "cyan">("white");

  const settingsStateRef = useRef({ aspectRatio, subtitleSize, subtitleColor });
  
  useEffect(() => {
    settingsStateRef.current = { aspectRatio, subtitleSize, subtitleColor };
  }, [aspectRatio, subtitleSize, subtitleColor]);
  
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      // Find the main settings menu container (by finding the speed button)
      const speedBtn = document.querySelector('button[data-plyr="speed"]') as HTMLElement;
      if (speedBtn && speedBtn.parentNode && !document.querySelector('.plyr-custom-settings-added')) {
        speedBtn.classList.add('plyr-custom-settings-added'); // Mark as added
        
        const settingsMenu = speedBtn.parentNode;

        // Aspect Ratio
        const arBtn = document.createElement('button');
        arBtn.className = 'plyr__control';
        arBtn.type = 'button';
        arBtn.role = 'menuitem';
        arBtn.innerHTML = `<span style="display:flex; width:100%; justify-content:space-between; align-items:center;">Aspect Ratio <span class="plyr__menu__value" id="custom-ar-val" style="background:rgba(255,255,255,0.1); padding:2px 6px; border-radius:4px; font-size:12px; margin-left:auto;"></span></span>`;
        
        arBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          const current = settingsStateRef.current.aspectRatio;
          const next = current === "auto" ? "16:9" : current === "16:9" ? "21:9" : current === "21:9" ? "4:3" : current === "4:3" ? "stretch" : "auto";
          setAspectRatio(next);
        };
        settingsMenu.appendChild(arBtn);

        // Subtitle Size
        const szBtn = document.createElement('button');
        szBtn.className = 'plyr__control';
        szBtn.type = 'button';
        szBtn.role = 'menuitem';
        szBtn.innerHTML = `<span style="display:flex; width:100%; justify-content:space-between; align-items:center;">Subtitle Size <span class="plyr__menu__value" id="custom-sz-val" style="background:rgba(255,255,255,0.1); padding:2px 6px; border-radius:4px; font-size:12px; margin-left:auto;"></span></span>`;
        
        szBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          const current = settingsStateRef.current.subtitleSize;
          const next = current === "small" ? "normal" : current === "normal" ? "large" : "small";
          setSubtitleSize(next);
        };
        settingsMenu.appendChild(szBtn);

        // Subtitle Color
        const colBtn = document.createElement('button');
        colBtn.className = 'plyr__control';
        colBtn.type = 'button';
        colBtn.role = 'menuitem';
        colBtn.innerHTML = `<span style="display:flex; width:100%; justify-content:space-between; align-items:center;">Subtitle Color <span class="plyr__menu__value" id="custom-col-val" style="background:rgba(255,255,255,0.1); padding:2px 6px; border-radius:4px; font-size:12px; margin-left:auto;"></span></span>`;
        
        colBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          const current = settingsStateRef.current.subtitleColor;
          const next = current === "white" ? "yellow" : current === "yellow" ? "cyan" : "white";
          setSubtitleColor(next);
        };
        settingsMenu.appendChild(colBtn);
      }

      // Update innerHTML based on current state (so it stays in sync)
      const arVal = document.getElementById('custom-ar-val');
      if (arVal) {
        let displayAr: string = settingsStateRef.current.aspectRatio;
        if (displayAr === 'auto') displayAr = 'Auto';
        else if (displayAr === 'stretch') displayAr = 'Stretch';
        arVal.innerText = displayAr;
      }

      const szVal = document.getElementById('custom-sz-val');
      if (szVal) {
        let displaySz: string = settingsStateRef.current.subtitleSize;
        if (displaySz === 'small') displaySz = 'Small';
        else if (displaySz === 'normal') displaySz = 'Normal';
        else if (displaySz === 'large') displaySz = 'Large';
        szVal.innerText = displaySz;
      }

      const colVal = document.getElementById('custom-col-val');
      if (colVal) {
        let displayCol: string = settingsStateRef.current.subtitleColor;
        if (displayCol === 'white') displayCol = 'White';
        else if (displayCol === 'yellow') displayCol = 'Yellow';
        else if (displayCol === 'cyan') displayCol = 'Cyan';
        colVal.innerText = displayCol;
      }

    }, 500);

    return () => clearInterval(interval);
  }, [isPlaying]);

  const rawVideoUrl = isSeries ? selectedEpisode?.videoUrl : item?.videoUrl;
  const videoUrls = rawVideoUrl ? rawVideoUrl.split(',').map((u: string) => u.trim()).filter(Boolean) : [];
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

  useEffect(() => {
    setSelectedVideoIndex(0);
    setPlayingMode("video");
  }, [item, selectedEpisode]);

  const currentVideoUrl = useMemo(() => {
    let url = playingMode === "trailer" ? item?.trailerUrl : (videoUrls[selectedVideoIndex] || null);
    if (url) {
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
      }
    }
    return url;
  }, [playingMode, item, videoUrls, selectedVideoIndex]);

  const subtitleVttText = playingMode === "trailer" ? null : (isSeries
    ? selectedEpisode?.subtitle_vtt
    : item?.subtitle_vtt);

  const [dynamicSubtitleUrl, setDynamicSubtitleUrl] = useState<string | null>(null);

  useEffect(() => {
    if (subtitleVttText) {
      const blob = new Blob([subtitleVttText], { type: 'text/vtt' });
      const url = URL.createObjectURL(blob);
      setDynamicSubtitleUrl(url);
      
      return () => {
        URL.revokeObjectURL(url);
      };
    } else {
      setDynamicSubtitleUrl(null);
    }
  }, [subtitleVttText]);

  const currentSubtitleUrl = playingMode === "trailer" ? null : 
    (dynamicSubtitleUrl || (isSeries ? selectedEpisode?.subtitleUrl : item?.subtitleUrl));

  useEffect(() => {
    if (item) {
        setSelectedSeason(item.seasons?.[0]);
        setSelectedEpisode(item.seasons?.[0]?.episodes?.[0]);
        setBrowsingSeasonNumber(item.seasons?.[0]?.seasonNumber || null);
        setIsPlaying(false);
    }
  }, [item]);

  useEffect(() => {
    if (selectedSeason) {
      setBrowsingSeasonNumber(selectedSeason.seasonNumber);
    }
  }, [selectedSeason]);

  useEffect(() => {
    if (isPlaying && currentVideoUrl && currentVideoUrl.includes('.m3u8')) {
      const interval = setInterval(() => {
        if (plyrRef.current?.plyr?.media) {
           clearInterval(interval);
           const video = plyrRef.current.plyr.media as HTMLVideoElement;
           if (Hls.isSupported() && !video.canPlayType('application/vnd.apple.mpegurl')) {
             const hls = new Hls();
             hls.loadSource(currentVideoUrl);
             hls.attachMedia(video);
             hls.on(Hls.Events.MANIFEST_PARSED, () => {
               plyrRef.current.plyr.play().catch(() => {});
             });
           }
        }
      }, 100);
      return () => clearInterval(interval);
    }
  }, [isPlaying, currentVideoUrl]);

  useEffect(() => {
    if (plyrRef.current?.plyr) {
      if (typeof plyrRef.current.plyr.muted !== 'undefined') {
        plyrRef.current.plyr.muted = false;
      }
      if (typeof plyrRef.current.plyr.volume !== 'undefined') {
        plyrRef.current.plyr.volume = 1;
      }

      const handlePlay = () => {
        if (plyrRef.current?.plyr) {
          plyrRef.current.plyr.muted = false;
        }
      };

      const handleEnded = () => {
        if (isSeries && item?.seasons && selectedSeason && selectedEpisode) {
          const currentSeasonIndex = item.seasons.findIndex(s => s.seasonNumber === selectedSeason.seasonNumber);
          if (currentSeasonIndex !== -1) {
            const currentEpisodeIndex = selectedSeason.episodes?.findIndex(e => e.episodeNumber === selectedEpisode.episodeNumber) ?? -1;
            if (currentEpisodeIndex !== -1 && selectedSeason.episodes) {
              if (currentEpisodeIndex < selectedSeason.episodes.length - 1) {
                // Next episode in the same season
                const nextEp = selectedSeason.episodes[currentEpisodeIndex + 1];
                setSelectedEpisode(nextEp);
                setIsPlaying(!!nextEp.videoUrl);
              } else if (currentSeasonIndex < item.seasons.length - 1) {
                // First episode of next season
                const nextSeason = item.seasons[currentSeasonIndex + 1];
                if (nextSeason.episodes && nextSeason.episodes.length > 0) {
                  const nextEp = nextSeason.episodes[0];
                  setSelectedSeason(nextSeason);
                  setSelectedEpisode(nextEp);
                  setIsPlaying(!!nextEp.videoUrl);
                }
              }
            }
          }
        }
      };

      if (typeof plyrRef.current.plyr.on === 'function') {
        plyrRef.current.plyr.on('play', handlePlay);
        plyrRef.current.plyr.on('ended', handleEnded);
      }
      return () => {
        if (plyrRef.current?.plyr && typeof plyrRef.current.plyr.off === 'function') {
          plyrRef.current.plyr.off('play', handlePlay);
          plyrRef.current.plyr.off('ended', handleEnded);
        }
      };
    }
  }, [isPlaying, currentVideoUrl, isSeries, item, selectedSeason, selectedEpisode]);


  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      const offButton = document.querySelector('button[data-plyr="language"][value="-1"]') as HTMLElement;
      if (offButton && !document.querySelector('.plyr-upload-subtitle-btn')) {
        const btn = document.createElement('button');
        btn.className = 'plyr__control plyr-upload-subtitle-btn';
        btn.type = 'button';
        btn.role = 'menuitem';
        // Plyr standard badge format if needed, but we'll just style it to match
        btn.innerHTML = `<span style="display:flex; width:100%; justify-content:space-between; align-items:center;">Upload Subtitle<span class="plyr__menu__value" style="background:rgba(255,255,255,0.1); padding:2px 6px; border-radius:4px; font-size:12px; margin-left:auto;">+</span></span>`;
        
        btn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (fileInputRef.current) {
            fileInputRef.current.click();
          }
        };

        offButton.parentNode?.insertBefore(btn, offButton);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isPlaying]);

  const handleSubtitleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    let text = await file.text();
    
    // convert simple SRT to VTT if needed
    if (file.name.endsWith('.srt') || text.trim().match(/^\d+$/m)) {
      text = 'WEBVTT\n\n' + text.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    }

    const blob = new Blob([text], { type: 'text/vtt' });
    const url = URL.createObjectURL(blob);
    
    if (plyrRef.current?.plyr) {
      const currentTime = plyrRef.current.plyr.currentTime;
      const wasPlaying = plyrRef.current.plyr.playing;

      setLocalSubtitle({ url, label: file.name });

      // After source reloads, restore playback and time
      const restoreInterval = setInterval(() => {
        if (plyrRef.current?.plyr?.ready) { 
           plyrRef.current.plyr.currentTime = currentTime;
           if (wasPlaying) plyrRef.current.plyr.play();
           
           // Also switch to the new subtitle track!
           // The uploaded subtitle will ideally be index 1 or 2 depending on if there was an original one.
           // Waiting slightly before setting the language usually works.
           setTimeout(() => {
             // Language code for our local is 'local' or we can just try to find the track and enable it.
             if (plyrRef.current?.plyr) {
               plyrRef.current.plyr.language = 'local';
             }
           }, 500);

           clearInterval(restoreInterval);
        }
      }, 100);
      setTimeout(() => clearInterval(restoreInterval), 5000);
    }
    
    // reset input
    e.target.value = '';
  };

  const handlePlay = () => {
    setPlayingMode("video");
    if (videoUrls[selectedVideoIndex] || (isSeries && selectedEpisode?.videoUrl) || item?.videoUrl) {
      setIsPlaying(true);
    } else {
      alert("No video URL available for this item.");
    }
  };

  const handleAddToWatchlist = async () => {
    setIsAdding(true);
    try {
      await saveToWatchlist(item.id);
      setIsAdded(true);
      alert("Added to watchlist!");
    } catch (error: any) {
      console.error(error);
      alert(error.message || "Failed to add to watchlist. Are you logged in?");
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
    if (plyrRef.current?.plyr) {
      plyrRef.current.plyr.currentTime += 85; 
    }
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
      setIsPlaying(!!nextEp.videoUrl);
    } else if (seasonIndex < item.seasons.length - 1) {
      // First episode of next season
      const nextSeason = item.seasons[seasonIndex + 1];
      if (nextSeason.episodes && nextSeason.episodes.length > 0) {
        const nextEp = nextSeason.episodes[0];
        setSelectedSeason(nextSeason);
        setSelectedEpisode(nextEp);
        setIsPlaying(!!nextEp.videoUrl);
      } else {
        alert("Next season has no episodes available yet.");
      }
    } else {
      alert("You have reached the final episode!");
    }
  };

  const plyrOptions = useMemo(() => ({
    autoplay: true,
    controls: [
      "play-large",
      "play",
      "progress",
      "current-time",
      "mute",
      "volume",
      "captions",
      "settings",
      "pip",
      "airplay",
      "fullscreen",
    ],
    settings: ["captions", "quality", "speed", "loop"],
    speed: { selected: 1, options: [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] },
  }), []);

  const plyrSource = useMemo(() => {
    return {
      type: "video" as const,
      sources: [
        {
          src: currentVideoUrl || "",
          type: currentVideoUrl?.match(/\.mkv/i) ? "video/webm" : currentVideoUrl?.match(/\.m3u8/i) ? "application/x-mpegURL" : "video/mp4",
        },
      ],
      tracks: [
        ...(currentSubtitleUrl
          ? [
              {
                kind: "captions" as const,
                label: "English",
                srcLang: "en",
                src: currentSubtitleUrl,
                default: !localSubtitle,
              },
            ]
          : []),
        ...(localSubtitle 
          ? [
              {
                kind: "captions" as const,
                label: "Uploaded",
                srcLang: "local",
                src: localSubtitle.url,
                default: true,
              }
            ]
          : [])
      ],
    };
  }, [currentVideoUrl, currentSubtitleUrl, localSubtitle]);

  if (loading) {
    return (
      <div className="flex-grow flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 border-4 border-[#2a2a2a] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="flex-grow flex flex-col items-center justify-center text-center p-8 gap-4 min-h-[50vh]">
        <h2 className="text-2xl font-bold text-white">Media Not Found</h2>
        <p className="text-gray-400">The requested movie or show could not be found.</p>
        <button onClick={() => navigate('/')} className="px-6 py-2 bg-red-700 text-white font-medium rounded">Return Home</button>
      </div>
    );
  }

  return (
    <>
      <SEO item={item} type={item.type === 'MOVIE' ? 'video.movie' : 'video.tv_show'} />
      <ShareModal 
        isOpen={isShareModalOpen} 
        onClose={() => setIsShareModalOpen(false)} 
        url={window.location.href} 
        title={item.title} 
      />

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

        {/* Top filter bar */}
        <div className="flex flex-col md:flex-row justify-between items-center w-full max-w-6xl mb-8 gap-4">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4 w-full md:w-auto">
            <div className="relative">
              <select
                onChange={(e) => navigate('/discover', { state: { genre: e.target.value } })}
                className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-md px-4 py-2 text-sm text-gray-300 hover:bg-[#222222] appearance-none focus:outline-none cursor-pointer pr-8"
              >
                <option value="" disabled selected>Genres</option>
                {["Action", "Comedy", "Drama", "Romance", "Sci-Fi", "Horror", "Thriller"].map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500" />
            </div>
            
            <div className="relative">
              <select
                onChange={(e) => navigate('/discover', { state: { year: e.target.value } })}
                className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-md px-4 py-2 text-sm text-gray-300 hover:bg-[#222222] appearance-none focus:outline-none cursor-pointer pr-8"
              >
                <option value="" disabled selected>Years</option>
                {["2026", "2025", "2024", "2019", "2005"].map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500" />
            </div>
          </div>

        </div>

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

        {/* Video Player Area */}
        <div 
          className="w-full bg-black border border-[#2a2a2a] rounded-xl relative overflow-hidden flex items-center justify-center group [&_.plyr]:w-full [&_.plyr]:h-full [&_.plyr]:absolute [&_.plyr]:inset-0"
          style={{
            aspectRatio: aspectRatio === "auto" || aspectRatio === "stretch" ? "16/9" : aspectRatio.replace(":", "/"),
          }}
        >
          <style>{`
            ${aspectRatio === 'stretch' ? '.plyr video { object-fit: fill !important; }' : ''}
            .plyr__captions .plyr__caption {
              font-size: ${subtitleSize === 'small' ? '14px' : subtitleSize === 'large' ? '28px' : '18px'} !important;
              color: ${subtitleColor === 'yellow' ? '#ffff00' : subtitleColor === 'cyan' ? '#00ffff' : '#ffffff'} !important;
              ${subtitleColor !== 'white' ? 'text-shadow: 1px 1px 2px #000, 0 0 1em #000 !important;' : ''}
            }
          `}</style>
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
                  currentVideoUrl.includes('firebasestorage.googleapis.com')
                ) ? (
                  <Plyr
                    ref={plyrRef}
                    crossOrigin={(currentSubtitleUrl || localSubtitle) ? "anonymous" : undefined}
                    source={plyrSource as any}
                    options={plyrOptions}
                  />
                ) : (
                  <iframe
                    src={currentVideoUrl}
                    className="absolute inset-0 w-full h-full border-0 z-10 bg-black"
                    allowFullScreen
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    title="Video Player"
                  />
                )}

                <div className="absolute bottom-[20%] right-4 md:right-8 flex flex-col sm:flex-row gap-3 z-50 transition-opacity duration-300 opacity-0 group-hover:opacity-100 flex-wrap justify-end">
                  {videoUrls.length > 1 && (
                    <div className="flex gap-2 mr-0 sm:mr-4">
                      {videoUrls.map((url: string, idx: number) => {
                        let label = `Source ${idx + 1}`;
                        if (url.toLowerCase().includes('1080')) label = '1080p';
                        else if (url.toLowerCase().includes('720')) label = '720p';
                        else if (url.toLowerCase().includes('480')) label = '480p';
                        else if (url.toLowerCase().includes('4k')) label = '4K';
                        
                        return (
                          <button 
                            key={idx} 
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedVideoIndex(idx);
                            }}
                            className={`px-3 md:px-4 py-1.5 md:py-2 rounded font-semibold text-xs md:text-sm backdrop-blur-md transition-colors border ${selectedVideoIndex === idx ? 'bg-red-600/90 text-white border-red-600' : 'bg-black/60 hover:bg-black/80 text-white border-gray-600'}`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <button 
                    onClick={handleSkipIntro}
                    className="bg-black/60 hover:bg-black/80 text-white border border-gray-600 px-3 md:px-4 py-1.5 md:py-2 rounded font-semibold text-xs md:text-sm backdrop-blur-md transition-colors"
                  >
                    Skip Intro
                  </button>
                  {isSeries && (
                    <button 
                      onClick={handleNextEpisode}
                      className="bg-white/90 hover:bg-white text-black px-3 md:px-4 py-1.5 md:py-2 rounded font-semibold text-xs md:text-sm backdrop-blur-md transition-colors"
                    >
                      Next Episode
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <img
                src={item.imageUrl}
                alt={`${item.title} Full ${item.type === 'MOVIE' ? 'Movie' : 'TV Series'} Poster`}
                width="1920"
                height="1080"
                className="absolute inset-0 w-full h-full object-cover opacity-40 blur-sm"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-black/30"></div>

              <div className="relative z-10 flex flex-col items-center gap-6">
                {item.isUpcoming && !currentVideoUrl ? (
                  <div className="flex flex-col items-center gap-4 bg-black/60 px-8 py-6 rounded-2xl border border-yellow-500/30 backdrop-blur-md shadow-[0_0_50px_rgba(234,179,8,0.15)] max-w-sm text-center">
                    <span className="text-yellow-500 font-bold uppercase tracking-widest text-sm">UPCOMING</span>
                    <h3 className="text-white font-black text-2xl">This {item.type === "MOVIE" ? "Movie" : "Series"} is Upcoming</h3>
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
          <div className="w-40 sm:w-56 shrink-0 relative rounded-lg overflow-hidden shadow-lg shadow-black/50 mx-auto md:mx-0 bg-transparent flex items-start justify-center">
            <img
              src={item.imageUrl}
              alt={`${item.title} Full ${item.type === 'MOVIE' ? 'Movie' : 'TV Series'} Poster`}
              width="300"
              height="450"
              className="w-full max-h-[24rem] object-contain object-top rounded-lg"
              loading="lazy"
            />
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
                  <span className="text-gray-500">Genre:</span>{" "}
                  {item.genres && item.genres.length > 0 
                    ? item.genres.map((g, i) => (
                        <React.Fragment key={g}>
                          <Link to={`/discover?q=${encodeURIComponent(g)}`} className="text-white hover:text-red-500 transition-colors underline decoration-transparent hover:decoration-red-500">
                            {g}
                          </Link>
                          {i < (item.genres?.length || 0) - 1 ? <span className="text-gray-500">,</span> : null}
                        </React.Fragment>
                      ))
                    : item.genre?.split(',').map((g, i, arr) => (
                        <React.Fragment key={g}>
                          <Link to={`/discover?q=${encodeURIComponent(g.trim())}`} className="text-white hover:text-red-500 transition-colors underline decoration-transparent hover:decoration-red-500">
                            {g.trim()}
                          </Link>
                          {i < arr.length - 1 ? <span className="text-gray-500">,</span> : null}
                        </React.Fragment>
                      ))}
                </span>
              )}
              {item.duration && (
                <span>
                  <span className="text-gray-500">Duration:</span>{" "}
                  {item.duration}
                </span>
              )}
              {item.country && (
                <span className="flex items-center gap-2 flex-wrap">
                  <span className="text-gray-500">Country:</span>{" "}
                  {item.country.split(',').map((c, i, arr) => (
                    <React.Fragment key={c}>
                      <Link to={`/discover?q=${encodeURIComponent(c.trim())}`} className="text-white hover:text-red-500 transition-colors underline decoration-transparent hover:decoration-red-500">
                        {c.trim()}
                      </Link>
                      {i < arr.length - 1 ? <span className="text-gray-500">,</span> : null}
                    </React.Fragment>
                  ))}
                </span>
              )}
              <span>
                <span className="text-gray-500">Type:</span>{" "}
                {item.type === "MOVIE" ? "Movie" : "TV Series"}
              </span>
            </div>

            <div className="flex flex-wrap gap-3 sm:gap-4 mb-8">
              <button 
                onClick={() => {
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
                disabled={isAdding || isAdded}
                className="bg-[#1a1a1a] hover:bg-black border border-[#2a2a2a] hover:border-[#2a2a2a]/50 hover:shadow-[0_0_15px_rgba(220,38,38,0.2)] text-white px-6 py-2 rounded flex items-center gap-2 text-sm font-medium transition-all duration-300 disabled:opacity-75 hover:scale-[1.05]"
              >
                {isAdded ? (
                  <Check className="w-4 h-4 text-red-600" />
                ) : (
                  <Plus className="w-4 h-4 items-center" />
                )}
                {isAdded ? "Added" : "Add"}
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
            <h3 className="text-white font-bold text-xl mb-6">Cast</h3>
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
                <svg viewBox="0 0 24 24" className="w-6 h-6 fill-white">
                  <path d="M2 11h20v2H2zm0-4h20v2H2zm0 8h20v2H2z" />
                </svg>
                <h2 className="text-2xl font-bold text-white">
                  Episodes
                </h2>
              </div>

              {item.seasons && item.seasons.length > 0 && (
                <select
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
                      <div className="flex overflow-x-auto gap-4 pb-4 scrollbar-hide">
                        {season.episodes.map((ep) => (
                          <div
                            key={ep.episodeNumber}
                            onClick={() => {
                              setSelectedSeason(season);
                              setSelectedEpisode(ep);
                              setIsPlaying(!!ep.videoUrl);
                            }}
                            className={`min-w-[200px] md:min-w-[240px] flex-shrink-0 p-4 rounded-lg flex flex-col gap-2 border cursor-pointer transition-colors ${selectedEpisode?.episodeNumber === ep.episodeNumber && selectedSeason?.seasonNumber === season.seasonNumber ? "bg-[#1a1a1a] border-red-700 shadow-[0_0_15px_rgba(220,38,38,0.15)]" : "bg-[#111111] border-[#2a2a2a] hover:border-[#444]"}`}
                          >
                            <div className="flex justify-between items-start gap-2">
                              <span className="text-[10px] text-gray-500 font-bold uppercase shrink-0">
                                {ep.releaseDate || `EPISODE ${ep.episodeNumber}`}
                              </span>
                              {selectedEpisode?.episodeNumber === ep.episodeNumber && selectedSeason?.seasonNumber === season.seasonNumber && (
                                <span className="flex h-2 w-2 relative">
                                  {isPlaying && (
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                  )}
                                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#222222]"></span>
                                </span>
                              )}
                            </div>
                            <h3 className="text-white font-bold text-sm leading-tight line-clamp-2">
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

        {/* Related Items Section */}
        {relatedItems.length > 0 && (
          <div className="w-full mt-12 bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-6 md:p-8">
            <h3 className="text-white font-bold text-xl mb-6">You May Also Like</h3>
            <div className="flex overflow-x-auto gap-4 pb-4 hide-scrollbar">
              {relatedItems.map((relatedItem) => (
                <div key={relatedItem.id} className="w-[120px] sm:w-[160px] md:w-[200px] lg:w-[220px] shrink-0">
                  <MovieCard
                    item={relatedItem}
                    onClick={() => {
                      if (onSelectMedia) {
                        onSelectMedia(relatedItem);
                      } else {
                        navigate(`/${relatedItem.type === 'MOVIE' ? 'movie' : 'tv'}/${relatedItem.slug || relatedItem.id}`);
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
