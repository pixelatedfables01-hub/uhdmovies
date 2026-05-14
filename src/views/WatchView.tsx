import { MediaItem } from "../types";
import {
  Play,
  Flag,
  X as CloseIcon,
  ChevronLeft,
  Plus,
  MessageCircle,
  Send,
  Check,
  Share2,
} from "lucide-react";
import React, { useState, useRef, useEffect, useMemo } from "react";
import { saveToWatchlist, saveReport, db } from "../firebase";
import { doc, getDoc, collection, query, where, limit, getDocs } from "firebase/firestore";
import { Plyr } from "plyr-react";
import { GoogleGenAI, Type } from "@google/genai";
import Hls from "hls.js";
import "plyr/dist/plyr.css";
import SEO from "../components/SEO";
import { useParams, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import ShareModal from "../components/ShareModal";
import MovieCard from "../components/MovieCard";
import Markdown from 'react-markdown';
import PageSearchBar from "../components/PageSearchBar";
import { ChevronDown } from "lucide-react";

interface WatchViewProps {
  item: MediaItem | null;
  onBack: () => void;
  onSelectMedia?: (item: MediaItem) => void;
}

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

  const handleShare = () => {
    setIsShareModalOpen(true);
  };

  // For TV Shows, track selected episode
  const isSeries = item?.type === "TV";
  const defaultSeason = item?.seasons?.[0];
  const defaultEpisode = defaultSeason?.episodes?.[0];
  const [selectedSeason, setSelectedSeason] = useState(defaultSeason);
  const [selectedEpisode, setSelectedEpisode] = useState(defaultEpisode);
  const [isPlaying, setIsPlaying] = useState(false);
  const [relatedItems, setRelatedItems] = useState<MediaItem[]>([]);

  useEffect(() => {
    if (item && item.genre) {
      const fetchRelated = async () => {
        try {
          // 1. Try fetching by genre
          const q = query(
            collection(db, "media"),
            where("genre", "==", item.genre),
            where("status", "==", "Published"),
            limit(10)
          );
          const querySnapshot = await getDocs(q);
          const related = querySnapshot.docs
            .map((doc) => ({ id: doc.id, ...doc.data() } as MediaItem))
            .filter((i) => i.id !== item.id)
            .slice(0, 10);
            
          if (related.length >= 4) {
            setRelatedItems(related);
          } else {
            // 2. Use Gemini API fallback to find related items based on plot/description etc
            try {
              const allQ = query(
                collection(db, "media"),
                where("status", "==", "Published"),
                limit(50) // limit to 50 for cost and token constraints
              );
              const allQuerySnapshot = await getDocs(allQ);
              const allMedias = allQuerySnapshot.docs
                .map(doc => ({ id: doc.id, ...doc.data() } as MediaItem))
                .filter(i => i.id !== item.id);
              
              if (process.env.GEMINI_API_KEY && allMedias.length > 0) {
                const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
                const prompt = `I am currently viewing the ${item.type} titled "${item.title}" (Genre: ${item.genre}, Description: ${item.description}). 
I have a list of other available media items. Please recommend the IDs of the top 8 most similar or related items from the list below based on plot, theme, cast, series, or genre. 
List of available items:
${allMedias.map(m => `- ID: ${m.id}, Title: ${m.title}, Genre: ${m.genre}, Description: ${m.description || ''}`).join('\n')}

Respond with a JSON array of string IDs ONLY. No markdown formatting or extra text.`;

                const response = await ai.models.generateContent({
                  model: "gemini-3.1-flash-preview",
                  contents: prompt,
                  config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: "Array of related media IDs"
                    }
                  }
                });
                
                let recommendedIds: string[] = [];
                try {
                  recommendedIds = JSON.parse(response.text || "[]");
                } catch (e) {
                  // Ignore JSON parse error, fallback to related
                }
                
                const baseIds = new Set(related.map(r => r.id));
                const finalRelated = [...related];
                
                for (const rId of recommendedIds) {
                  if (!baseIds.has(rId)) {
                    const found = allMedias.find(m => m.id === rId);
                    if (found) {
                      finalRelated.push(found);
                      baseIds.add(rId);
                    }
                  }
                  if (finalRelated.length >= 10) break;
                }
                
                setRelatedItems(finalRelated);
              } else {
                setRelatedItems(related);
              }
            } catch (err) {
              console.error("Gemini API fallback error:", err);
              setRelatedItems(related);
            }
          }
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

  const rawVideoUrl = isSeries ? selectedEpisode?.videoUrl : item?.videoUrl;
  const videoUrls = rawVideoUrl ? rawVideoUrl.split(',').map((u: string) => u.trim()).filter(Boolean) : [];
  const [selectedVideoIndex, setSelectedVideoIndex] = useState(0);
  const [playingMode, setPlayingMode] = useState<"video" | "trailer">("video");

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

  const currentSubtitleUrl = playingMode === "trailer" ? null : (isSeries
    ? selectedEpisode?.subtitleUrl
    : item?.subtitleUrl);

  useEffect(() => {
    if (item) {
        setSelectedSeason(item.seasons?.[0]);
        setSelectedEpisode(item.seasons?.[0]?.episodes?.[0]);
        setIsPlaying(false);
    }
  }, [item]);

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
      plyrRef.current.plyr.config.muted = false;
      plyrRef.current.plyr.muted = false;
      plyrRef.current.plyr.volume = 1;

      const handlePlay = () => {
        if (plyrRef.current?.plyr) {
          plyrRef.current.plyr.muted = false;
        }
      };

      const handleEnded = () => {
        if (isSeries && item?.seasons && selectedSeason && selectedEpisode) {
          const currentSeasonIndex = item.seasons.findIndex(s => s.seasonNumber === selectedSeason.seasonNumber);
          if (currentSeasonIndex !== -1) {
            const currentEpisodeIndex = selectedSeason.episodes.findIndex(e => e.episodeNumber === selectedEpisode.episodeNumber);
            if (currentEpisodeIndex !== -1) {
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

      plyrRef.current.plyr.on('play', handlePlay);
      plyrRef.current.plyr.on('ended', handleEnded);
      return () => {
        if (plyrRef.current?.plyr) {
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
        btn.innerHTML = `<span class="plyr__menu__value" style="width:100%;text-align:left;padding-left:14px;display:inline-block;">Upload Subtitle</span>`;
        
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
             plyrRef.current.plyr.language = 'local';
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
    if (!isSeries || !item.seasons || !selectedSeason || !selectedEpisode) return;
    
    const seasonIndex = item.seasons.findIndex(s => s.seasonNumber === selectedSeason.seasonNumber);
    if (seasonIndex === -1) return;
    
    const season = item.seasons[seasonIndex];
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

  if (loading) {
    return (
      <div className="flex-grow flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 border-4 border-red-500 border-t-transparent rounded-full animate-spin"></div>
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
        {/* Top filter bar */}
        <div className="flex flex-col md:flex-row justify-between items-center w-full max-w-6xl mb-8 gap-4">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4 w-full md:w-auto">
            <div className="relative">
              <select
                onChange={(e) => navigate('/discover', { state: { genre: e.target.value } })}
                className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-md px-4 py-2 text-sm text-gray-300 hover:bg-[#222] appearance-none focus:outline-none cursor-pointer pr-8"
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
                className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-md px-4 py-2 text-sm text-gray-300 hover:bg-[#222] appearance-none focus:outline-none cursor-pointer pr-8"
              >
                <option value="" disabled selected>Years</option>
                {["2026", "2025", "2024", "2019", "2005"].map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500" />
            </div>
          </div>
          <div className="w-full md:w-auto flex-1 max-w-[400px]">
             <PageSearchBar onSelectMedia={onSelectMedia || (() => {})} className="w-full relative z-50 focus-within:z-50" />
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
                className="bg-red-700/80 hover:bg-red-700 w-10 h-10 rounded flex items-center justify-center transition-colors"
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
        <div className="w-full aspect-video bg-black border border-[#222] rounded-xl relative overflow-hidden flex items-center justify-center group [&_.plyr]:w-full [&_.plyr]:h-full [&_.plyr]:absolute [&_.plyr]:inset-0">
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
              {currentVideoUrl.match(/\.(mp4|m3u8|mkv|webm)(\?.*)?$/i) || currentVideoUrl.includes('firebasestorage.googleapis.com') ? (
                <Plyr
                  ref={plyrRef}
                  crossOrigin={(currentSubtitleUrl || localSubtitle) ? "anonymous" : undefined}
                  source={{
                    type: "video",
                    sources: [
                      {
                        src: currentVideoUrl,
                        type: currentVideoUrl.match(/\.mkv/i) ? "video/webm" : currentVideoUrl.match(/\.m3u8/i) ? "application/x-mpegURL" : "video/mp4",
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
                  }}
                  options={{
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
                  }}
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

              <div className="absolute bottom-[20%] right-4 md:right-8 flex flex-col sm:flex-row gap-3 z-50 transition-opacity duration-300 opacity-0 group-hover:opacity-100">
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
                alt={item.title}
                className="absolute inset-0 w-full h-full object-cover opacity-40 blur-sm"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-black/30"></div>

              <div className="relative z-10 flex flex-col items-center gap-6">
                <button
                  onClick={handlePlay}
                  className="w-20 h-20 bg-white hover:bg-gray-200 rounded-full flex items-center justify-center transition-transform hover:scale-110 shadow-[0_0_30px_rgba(255,255,255,0.3)]"
                >
                  <Play className="fill-black w-8 h-8 ml-1" />
                </button>
                
                {videoUrls.length > 1 && (
                  <div className="flex items-center gap-3 bg-black/60 px-4 py-2 rounded-lg border border-white/10 backdrop-blur-sm">
                    <span className="text-gray-300 font-medium text-sm">Quality:</span>
                    <select
                      value={selectedVideoIndex}
                      onChange={(e) => setSelectedVideoIndex(Number(e.target.value))}
                      className="bg-[#1a1a1a] border border-[#333] text-white rounded px-3 py-1.5 focus:outline-none focus:border-gray-500 cursor-pointer font-bold text-sm"
                    >
                      {videoUrls.map((url: string, idx: number) => {
                        let label = `Source ${idx + 1}`;
                        if (url.toLowerCase().includes('1080')) label = '1080p';
                        else if (url.toLowerCase().includes('720')) label = '720p';
                        else if (url.toLowerCase().includes('480')) label = '480p';
                        else if (url.toLowerCase().includes('4k')) label = '4K';
                        
                        return (
                          <option key={idx} value={idx}>
                            {label}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>
            </>
          )}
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
            <button className="w-10 h-10 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] hover:bg-black hover:border-gray-500 hover:shadow-[0_0_15px_rgba(255,255,255,0.1)] flex items-center justify-center transition-all duration-300 text-gray-400 hover:text-white hover:scale-[1.1]">
              <CloseIcon className="w-4 h-4" /> {/* X icon */}
            </button>
            <button className="w-10 h-10 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] hover:bg-[#222] flex items-center justify-center transition-colors text-gray-400 hover:text-red-500">
              <MessageCircle className="w-4 h-4" /> {/* WhatsApp fallback */}
            </button>
            <button className="w-10 h-10 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] hover:bg-[#222] flex items-center justify-center transition-colors text-gray-400 hover:text-blue-500">
              <Send className="w-4 h-4" /> {/* Telegram fallback */}
            </button>
          </div>
        </div>

        {/* Unified Details Hero Card */}
        <div className="bg-[#161616] border border-[#2a2a2a] rounded-xl p-6 md:p-8 flex flex-col md:flex-row gap-8 mb-8">
          <div className="w-40 sm:w-48 shrink-0 relative aspect-[2/3] rounded-lg overflow-hidden shadow-lg shadow-black/50 mx-auto md:mx-0">
            <img
              src={item.imageUrl}
              alt={item.title}
              className="w-full h-full object-cover"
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
                <span className="flex items-center gap-2 bg-red-600 text-white text-[10px] sm:text-xs font-bold px-3 py-1.5 rounded outline outline-1 outline-red-500/50 shadow-[0_0_15px_rgba(220,38,38,0.4)] uppercase tracking-wider">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                  </span>
                  Playing
                </span>
              )}
            </div>
            {item.network && (
              <p className="text-red-500 font-semibold text-sm mb-4">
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
              {item.genre && (
                <span>
                  <span className="text-gray-500">Genre:</span> {item.genre}
                </span>
              )}
              {item.duration && (
                <span>
                  <span className="text-gray-500">Duration:</span>{" "}
                  {item.duration}
                </span>
              )}
              {item.country && (
                <span>
                  <span className="text-gray-500">Country:</span>{" "}
                  {item.country}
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
                className="bg-[#1a1a1a] hover:bg-black border border-[#2a2a2a] hover:border-red-600/50 hover:shadow-[0_0_15px_rgba(220,38,38,0.2)] text-white px-6 py-2 rounded flex items-center gap-2 text-sm font-medium transition-all duration-300 disabled:opacity-75 hover:scale-[1.05]"
              >
                {isAdded ? (
                  <Check className="w-4 h-4 text-red-500" />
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

            <div 
              id="movie-description-container" 
              className="text-sm leading-relaxed text-gray-300"
            >
              {item.articleBody ? (
                <div className="markdown-body">
                  <Markdown>{item.articleBody}</Markdown>
                </div>
              ) : (
                item.description || "No description available."
              )}
            </div>
          </div>
        </div>

        {/* Cast section - common for both */}
        {item.cast && item.cast.length > 0 && (
          <div className="w-full mb-8 bg-[#161616] border border-[#2a2a2a] rounded-xl p-6 md:p-8">
            <h3 className="text-white font-bold text-xl mb-6">Cast</h3>
            <div className="flex gap-6 overflow-x-auto pb-4 scrollbar-hide">
              {item.cast.map((actor, i) => (
                <div
                  key={i}
                  className="flex flex-col items-center gap-3 shrink-0"
                >
                  <div className="w-20 h-20 rounded-full bg-gray-800 overflow-hidden shadow-lg border border-[#333]">
                    <img
                      src={`https://ui-avatars.com/api/?name=${encodeURIComponent(actor)}&background=random`}
                      alt={actor}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                  <span className="text-xs font-bold text-white text-center max-w-[80px]">
                    {actor}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Series Episodes block */}
        {isSeries && (
          <div className="flex flex-col gap-6 w-full mb-8">
            <div className="flex items-center gap-3">
              <svg viewBox="0 0 24 24" className="w-6 h-6 fill-white">
                <path d="M2 11h20v2H2zm0-4h20v2H2zm0 8h20v2H2z" />
              </svg>
              <h2 className="text-2xl font-bold text-white">
                {item.title} Seasons and Episodes
              </h2>
            </div>

            {item.seasons && item.seasons.length > 0 ? (
              <div className="flex flex-col gap-8">
                {item.seasons.map((season) => (
                  <div
                    key={season.seasonNumber}
                    className="flex flex-col gap-4"
                  >
                    <h3 className="text-lg font-bold text-white border-b border-[#2a2a2a] pb-2">
                      Season {season.seasonNumber}
                    </h3>
                    {season.episodes.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {season.episodes.map((ep) => (
                          <div
                            key={ep.episodeNumber}
                            onClick={() => {
                              setSelectedSeason(season);
                              setSelectedEpisode(ep);
                              setIsPlaying(!!ep.videoUrl);
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                            className={`p-4 rounded-lg flex flex-col gap-1 border cursor-pointer transition-colors ${selectedEpisode?.episodeNumber === ep.episodeNumber && selectedSeason?.seasonNumber === season.seasonNumber ? "bg-red-900/20 border-red-700" : "bg-[#111] border-[#2a2a2a] hover:border-[#444]"}`}
                          >
                            {ep.releaseDate && (
                              <span className="text-[10px] text-gray-500 font-bold uppercase">
                                {ep.releaseDate}
                              </span>
                            )}
                            <h3 className="text-white font-bold text-sm">
                              Season {season.seasonNumber} / Episode{" "}
                              {ep.episodeNumber}
                            </h3>
                            <p className="text-xs text-gray-400">{ep.title}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-gray-500 text-sm">
                        No episodes available.
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              // Mock fallback
              <>
                <div className="flex gap-3 mb-4">
                  <button className="bg-[#1a1a1a] hover:bg-[#222] text-gray-400 px-5 py-2 rounded md font-medium text-sm border border-[#2a2a2a]">
                    Season 1
                  </button>
                  <button className="bg-red-700 text-white px-5 py-2 rounded md font-medium text-sm">
                    Season 2
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((ep) => (
                    <div
                      key={ep}
                      className="bg-[#111] p-4 rounded-lg flex flex-col gap-1 border border-[#2a2a2a] hover:border-[#444] cursor-pointer transition-colors"
                    >
                      <span className="text-[10px] text-gray-500 font-bold uppercase">
                        06 MAY 2026
                      </span>
                      <h3 className="text-white font-bold text-sm">
                        Season 2 / Episode {ep}
                      </h3>
                      <p className="text-xs text-gray-400">
                        {
                          [
                            "Dating the Deadpool Killer",
                            "Primetime Predator",
                            "A Fatal Attraction",
                            "Ride or Die",
                          ][ep - 1]
                        }
                      </p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Related Items Section */}
        {relatedItems.length > 0 && (
          <div className="w-full mt-12 bg-[#161616] border border-[#2a2a2a] rounded-xl p-6 md:p-8">
            <h3 className="text-white font-bold text-xl mb-6">You May Also Like</h3>
            <div className="flex overflow-x-auto gap-4 pb-4 hide-scrollbar">
              {relatedItems.map((relatedItem) => (
                <div key={relatedItem.id} className="min-w-[150px] md:min-w-[180px] flex-shrink-0">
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
          <div className="bg-[#111] border border-[#2a2a2a] rounded-xl w-full max-w-md p-6 flex flex-col gap-6 animate-in zoom-in-95">
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <Flag className="w-5 h-5 text-red-500" />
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
