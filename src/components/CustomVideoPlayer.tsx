'use client';

import React, { useRef, useState, useEffect, useMemo } from "react";
import { 
  Play, 
  Pause, 
  Volume2, 
  Volume1, 
  VolumeX, 
  Maximize, 
  Minimize, 
  Settings, 
  SkipForward, 
  ChevronLeft, 
  Languages, 
  Upload, 
  RotateCcw,
  RotateCw,
  AlertCircle,
  Smartphone
} from "lucide-react";
import Hls from "hls.js";
import { useSiteSettings } from "../firebase";

interface CustomVideoPlayerProps {
  videoUrl: string | null;
  videoUrls: string[];
  selectedVideoIndex: number;
  setSelectedVideoIndex: (idx: number) => void;
  subtitleUrl: string | null;
  localSubtitle: { url: string; label: string } | null;
  onSubtitleUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isSeries: boolean;
  onNextEpisode?: () => void;
  onSkipIntro?: () => void;
  title?: string;
  onBack?: () => void;
  aspectRatio: "auto" | "16:9" | "21:9" | "4:3" | "stretch";
  setAspectRatio: (ar: "auto" | "16:9" | "21:9" | "4:3" | "stretch") => void;
  subtitleSize: "small" | "normal" | "large";
  setSubtitleSize: (sz: "small" | "normal" | "large") => void;
  subtitleColor: "white" | "yellow" | "cyan";
  setSubtitleColor: (col: "white" | "yellow" | "cyan") => void;
}

export default function CustomVideoPlayer({
  videoUrl,
  videoUrls,
  selectedVideoIndex,
  setSelectedVideoIndex,
  subtitleUrl,
  localSubtitle,
  onSubtitleUpload,
  isSeries,
  onNextEpisode,
  onSkipIntro,
  title,
  onBack,
  aspectRatio,
  setAspectRatio,
  subtitleSize,
  setSubtitleSize,
  subtitleColor,
  setSubtitleColor,
}: CustomVideoPlayerProps) {
  const { settings } = useSiteSettings();
  
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // States
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isBuffering, setIsBuffering] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [showSettings, setShowSettings] = useState(false);
  const [activeMenu, setActiveMenu] = useState<"main" | "quality" | "speed" | "subtitle" | "aspect">("main");
  
  const [parsedCues, setParsedCues] = useState<{start: number, end: number, text: string}[]>([]);
  const [activeSubtitle, setActiveSubtitle] = useState<string>("");

  const trackingSubtitleTrack = useMemo(() => {
    return localSubtitle ? localSubtitle.url : subtitleUrl;
  }, [subtitleUrl, localSubtitle]);

  // Skip visual cue overlay states
  const [skipVisual, setSkipVisual] = useState<{ type: "forward" | "backward"; visible: boolean }>({
    type: "forward",
    visible: false,
  });

  // Hls instance ref
  const hlsRef = useRef<Hls | null>(null);

  // Reset and load source when currentVideoUrl changes
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;

    // Reset settings
    setIsBuffering(true);
    setHasError(false);
    setIsPlaying(false);

    video.removeAttribute("crossorigin");

    // Clean up existing Hls
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (videoUrl.includes(".m3u8")) {
      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
        });
        hlsRef.current = hls;
        hls.loadSource(videoUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          video.play().catch(() => {});
        });
        hls.on(Hls.Events.ERROR, (event, data) => {
          if (data.fatal) {
            console.error("Fatal HLS error:", data);
            setHasError(true);
          }
        });
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = videoUrl;
        video.play().catch(() => {});
      } else {
        setHasError(true);
      }
    } else {
      // Direct raw video source handled by JSX <source> tag
      // We just need to load and play
      video.load();
      video.play().catch(console.error);
    }

    // Attempt restoring volume levels
    video.volume = volume;
    video.muted = isMuted;

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [videoUrl]);

  // Programmatic subtitle tracking and synchronization (Custom VTT Parser)
  useEffect(() => {
    setParsedCues([]);
    setActiveSubtitle("");

    if (!trackingSubtitleTrack) return;

    fetch(trackingSubtitleTrack)
      .then(res => res.text())
      .then(text => {
        const cues: {start: number, end: number, text: string}[] = [];
        // Support both SRT and VTT formats roughly
        const cleanText = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        const blocks = cleanText.split(/\n{2,}/);

        for (const block of blocks) {
          if (block.startsWith('WEBVTT')) continue;
          
          const lines = block.split('\n');
          let timeLineIndex = 0;
          while (lines[timeLineIndex] && !lines[timeLineIndex].includes('-->')) {
            timeLineIndex++;
          }
          const timeLine = lines[timeLineIndex];
          if (!timeLine) continue;
          
          const timeRegex = /(?:(\d{2,}):)?(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(?:(\d{2,}):)?(\d{2}):(\d{2})[,.](\d{3})/;
          const match = timeLine.match(timeRegex);
          if (match) {
            const getSecs = (h: string, m: string, s: string, ms: string) => (parseInt(h||'0') * 3600) + (parseInt(m) * 60) + parseInt(s) + (parseInt(ms) / 1000);
            const start = getSecs(match[1], match[2], match[3], match[4]);
            const end = getSecs(match[5], match[6], match[7], match[8]);
            const textContent = lines.slice(timeLineIndex + 1).join('\n')
              .replace(/<[^>]+>/g, '')
              .trim();
            cues.push({ start, end, text: textContent });
          }
        }
        setParsedCues(cues);
      })
      .catch(err => {
        console.error("Failed to load or parse subtitles:", err);
      });

  }, [trackingSubtitleTrack, videoUrl]);

  // Volume synchronization
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume;
      videoRef.current.muted = isMuted;
    }
  }, [volume, isMuted]);

  // Speed synchronization
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  }, [speed]);

  // Hide native text tracks so they don't double up with our custom overlay
  useEffect(() => {
    if (videoRef.current && videoRef.current.textTracks) {
      for (let i = 0; i < videoRef.current.textTracks.length; i++) {
        videoRef.current.textTracks[i].mode = "hidden";
      }
    }
  }, [trackingSubtitleTrack]);

  // Timeout handler for controls visibility
  useEffect(() => {
    if (!isPlaying) {
      setControlsVisible(true);
      return;
    }

    const handleMouseMove = () => {
      setControlsVisible(true);
    };

    const container = containerRef.current;
    if (container) {
      container.addEventListener("mousemove", handleMouseMove);
      container.addEventListener("click", handleMouseMove);
    }

    const timer = setTimeout(() => {
      if (isPlaying && !showSettings) {
        setControlsVisible(false);
      }
    }, 3000);

    return () => {
      clearTimeout(timer);
      if (container) {
        container.removeEventListener("mousemove", handleMouseMove);
        container.removeEventListener("click", handleMouseMove);
      }
    };
  }, [isPlaying, controlsVisible, showSettings]);

  // Document fullscreen listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!document.fullscreenElement;
      setIsFullscreen(isCurrentlyFullscreen);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  // Keyboard controls listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is inside form inputs
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA" ||
        document.activeElement?.tagName === "SELECT"
      ) {
        return;
      }

      const video = videoRef.current;
      if (!video) return;

      switch (e.key.toLowerCase()) {
        case " ":
          e.preventDefault();
          togglePlay();
          break;
        case "arrowleft":
          e.preventDefault();
          skip(-10);
          break;
        case "arrowright":
          e.preventDefault();
          skip(10);
          break;
        case "arrowup":
          e.preventDefault();
          setVolume((v) => Math.min(1, v + 0.1));
          setIsMuted(false);
          break;
        case "arrowdown":
          e.preventDefault();
          setVolume((v) => Math.max(0, v - 0.1));
          break;
        case "f":
          e.preventDefault();
          toggleFullscreen();
          break;
        case "m":
          e.preventDefault();
          setIsMuted((m) => !m);
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPlaying]);

  // Helper formats
  const formatTime = (timeInSeconds: number) => {
    if (isNaN(timeInSeconds)) return "0:00";
    const hrs = Math.floor(timeInSeconds / 3600);
    const mins = Math.floor((timeInSeconds % 3600) / 60);
    const secs = Math.floor(timeInSeconds % 60);

    const formattedSecs = secs < 10 ? `0${secs}` : secs;

    if (hrs > 0) {
      const formattedMins = mins < 10 ? `0${mins}` : mins;
      return `${hrs}:${formattedMins}:${formattedSecs}`;
    }
    return `${mins}:${formattedSecs}`;
  };

  // Video Actions
  const togglePlay = () => {
    if (!isPlaying && settings?.adDirectLink) {
      const newWin = window.open(settings.adDirectLink, '_blank');
      if (newWin) {
        newWin.blur();
        window.focus();
      }
    }

    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
      setIsPlaying(false);
    } else {
      video.play().then(() => {
        setIsPlaying(true);
      }).catch(() => {
        setIsPlaying(false);
      });
    }
  };

  const skip = (seconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + seconds));
  };

  const handleVideoAreaClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Only toggle play/pause if clicking on the main content and not control panels
    const target = e.target as HTMLElement;
    if (target.closest(".play-controls-zone")) {
      togglePlay();
    }
  };

  const handleVideoAreaDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    // Detect click x position percentage
    const clickXPercent = (e.clientX - rect.left) / rect.width;
    const isRight = clickXPercent > 0.5;

    if (isRight) {
      skip(10);
      setSkipVisual({ type: "forward", visible: true });
    } else {
      skip(-10);
      setSkipVisual({ type: "backward", visible: true });
    }

    // Fade out double click visual indication
    setTimeout(() => {
      setSkipVisual((prev) => ({ ...prev, visible: false }));
    }, 600);
  };

  const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;
    const newTime = parseFloat(e.target.value);
    video.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseFloat(e.target.value);
    setVolume(newVolume);
    if (newVolume > 0) {
      setIsMuted(false);
    }
  };

  const toggleMute = () => {
    setIsMuted((prev) => !prev);
  };

  const toggleFullscreen = () => {
    const container = containerRef.current;
    if (!container) return;

    if (!isFullscreen) {
      if (container.requestFullscreen) {
        container.requestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };

  const toggleOrientation = async () => {
    try {
      if (typeof screen !== 'undefined' && screen.orientation && (screen.orientation as any).lock) {
        if (screen.orientation.type.startsWith('portrait')) {
          await (screen.orientation as any).lock('landscape');
        } else {
          await (screen.orientation as any).lock('portrait');
        }
      } else {
        // Fallback or warning if unsupported
        console.warn("Orientation lock not supported");
      }
    } catch (e) {
      console.warn("Orientation lock failed:", e);
    }
  };

  const handleReload = () => {
    setHasError(false);
    setIsBuffering(true);
    const video = videoRef.current;
    if (video) {
      video.load();
      video.play().catch(() => {});
    }
  };

  const handleVideoEnded = () => {
    setIsPlaying(false);
    if (onNextEpisode) {
      onNextEpisode();
    }
  };

  const onProgress = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.buffered.length > 0) {
      const durationVal = video.duration || 1;
      const bufferedVal = video.buffered.end(video.buffered.length - 1);
      setBufferedEnd(bufferedVal);
    }
  };

  useEffect(() => {
    // Basic DevTools prevention & high security setup
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };
    
    const handleKeyDownHighSecurity = (e: KeyboardEvent) => {
      // Prevent F12
      if (e.key === "F12") {
        e.preventDefault();
      }
      // Prevent Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+Shift+C
      if (e.ctrlKey && e.shiftKey && (e.key === "I" || e.key === "J" || e.key === "C" || e.key === "i" || e.key === "j" || e.key === "c")) {
        e.preventDefault();
      }
      // Prevent Ctrl+U (view source)
      if (e.ctrlKey && (e.key === "U" || e.key === "u")) {
        e.preventDefault();
      }
      // Prevent Ctrl+S (save)
      if (e.ctrlKey && (e.key === "S" || e.key === "s")) {
        e.preventDefault();
      }
    };

    document.addEventListener("contextmenu", handleContextMenu);
    window.addEventListener("keydown", handleKeyDownHighSecurity);

    return () => {
      document.removeEventListener("contextmenu", handleContextMenu);
      window.removeEventListener("keydown", handleKeyDownHighSecurity);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => e.preventDefault()}
      className="relative flex items-center justify-center bg-black overflow-hidden w-full h-full select-none text-white font-sans group"
      style={{
        aspectRatio: aspectRatio === "auto" || aspectRatio === "stretch" ? "16/9" : aspectRatio.replace(":", "/"),
      }}
    >
      {/* Dynamic Native Video Track Custom Styles directly injected */}
      <style>{`
        video::cue {
          font-size: ${subtitleSize === "small" ? "14px" : subtitleSize === "large" ? "28px" : "18px"} !important;
          color: ${subtitleColor === "yellow" ? "#ffff00" : subtitleColor === "cyan" ? "#00ffff" : "#ffffff"} !important;
          background: transparent !important;
          background-color: transparent !important;
          text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.9), 0px 0px 8px rgba(0, 0, 0, 0.8) !important;
        }
        
        /* Custom timeline track input styles */
        .timeline-slider::-webkit-slider-runnable-track {
          background: transparent;
        }
        .timeline-slider::-moz-range-track {
          background: transparent;
        }
        .timeline-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: #dc2626;
          cursor: pointer;
          transition: transform 0.1s ease;
          border: 2px solid white;
        }
        .timeline-slider::-moz-range-thumb {
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: #dc2626;
          cursor: pointer;
          transition: transform 0.1s ease;
          border: 2px solid white;
        }
        .group:hover .timeline-slider::-webkit-slider-thumb {
          transform: scale(1.2);
        }
        .group:hover .timeline-slider::-moz-range-thumb {
          transform: scale(1.2);
        }
      `}</style>

      {/* Actual Raw HTML5 Video Element */}
      <video
        ref={videoRef}
        key={videoUrl || "empty"}
        className="w-full h-full pointer-events-none"
        onContextMenu={(e) => e.preventDefault()}
        controlsList="nodownload noremoteplayback"
        disablePictureInPicture
        style={{
          objectFit: aspectRatio === "stretch" ? "fill" : "contain",
        }}
        onTimeUpdate={() => {
          if (videoRef.current) {
            const time = videoRef.current.currentTime;
            setCurrentTime(time);
            
            // Set active subtitle based on time
            if (parsedCues.length > 0) {
              const active = parsedCues.find(cue => time >= cue.start && time <= cue.end);
              setActiveSubtitle(active ? active.text : "");
            } else {
              setActiveSubtitle("");
            }
          }
        }}
        onDurationChange={() => videoRef.current && setDuration(videoRef.current.duration)}
        onProgress={onProgress}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => {
          setIsBuffering(false);
          setIsPlaying(true);
        }}
        onSeeking={() => setIsBuffering(true)}
        onSeeked={() => setIsBuffering(false)}
        onPause={() => setIsPlaying(false)}
        onCanPlay={() => setIsBuffering(false)}
        onLoadStart={() => {
          setIsBuffering(true);
          setHasError(false);
        }}
        onError={(e) => {
          console.error("Native video error event:", e);
          setHasError(true);
          setIsBuffering(false);
        }}
        onEnded={handleVideoEnded}
        onClick={togglePlay}
        playsInline
      >
        {videoUrl && !videoUrl.includes(".m3u8") && <source src={videoUrl} type="video/mp4" />}
        {trackingSubtitleTrack && (
          <track
            label="English"
            kind="subtitles"
            srcLang="en"
            src={trackingSubtitleTrack}
            default
          />
        )}
      </video>

      {/* Big Clickable Action/Sensing Area */}
      <div 
        className="absolute inset-0 z-10 play-controls-zone cursor-pointer"
        onClick={handleVideoAreaClick}
        onDoubleClick={handleVideoAreaDoubleClick}
      />

      {/* Netflix / YouTube Video Buffering Spinner */}
      {isBuffering && !hasError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-20 pointer-events-none">
          <div className="flex flex-col items-center text-center p-4">
            <div className="w-12 h-12 sm:w-20 sm:h-20 border-[4px] sm:border-[6px] border-zinc-800 border-r-red-600 border-b-red-600 border-l-red-900 rounded-full animate-spin mb-4 sm:mb-8"></div>
            <h3 className="text-sm sm:text-xl font-bold tracking-[0.1em] sm:tracking-[0.15em] text-zinc-300 mb-2 sm:mb-4 drop-shadow-md">
              WAKING UP SERVER DYNO...
            </h3>
            <p className="text-[10px] sm:text-[15px] text-zinc-400 max-w-md mx-auto leading-relaxed">
              Initial cold start streams might require 5-10 seconds to spin up.<br/>
              Please stand by.
            </p>
          </div>
        </div>
      )}

      {/* Custom Subtitles Display */}
      {activeSubtitle && (
        <div 
          className="absolute bottom-16 sm:bottom-24 w-full flex justify-center px-8 z-20 pointer-events-none transition-opacity duration-200"
          style={{
            bottom: controlsVisible && !isFullscreen ? "96px" : controlsVisible && isFullscreen ? "120px" : isFullscreen ? "60px" : "40px"
          }}
        >
          <div 
            className="text-center font-bold px-4"
            style={{
              fontSize: subtitleSize === "small" ? "14px" : subtitleSize === "large" ? "28px" : "18px",
              color: subtitleColor === "yellow" ? "#ffff00" : subtitleColor === "cyan" ? "#00ffff" : "#ffffff",
              textShadow: "2px 2px 4px rgba(0,0,0,0.9), 0px 0px 8px rgba(0,0,0,0.8)"
            }}
          >
            {activeSubtitle.split('\n').map((line, i) => (
              <p key={i} className="m-0 leading-tight">{line}</p>
            ))}
          </div>
        </div>
      )}

      {/* Double Tap Skip Forward / Backward Cue overlays */}
      {skipVisual.visible && (
        <div 
          className={`absolute inset-y-0 w-1/3 flex items-center justify-center z-20 pointer-events-none transition-all duration-300 bg-white/5 backdrop-blur-[1px] ${
            skipVisual.type === "forward" ? "right-0 rounded-l-full" : "left-0 rounded-r-full"
          }`}
        >
          <div className="flex flex-col items-center gap-2 text-white">
            <span className="p-3 bg-black/50 rounded-full animate-ping">
              {skipVisual.type === "forward" ? <RotateCw className="w-8 h-8 text-red-500" /> : <RotateCcw className="w-8 h-8 text-red-500" />}
            </span>
            <span className="font-extrabold text-sm drop-shadow-lg tracking-wider">
              {skipVisual.type === "forward" ? "+10 SECONDS" : "-10 SECONDS"}
            </span>
          </div>
        </div>
      )}

      {/* Video Sleep/Crash Error Message */}
      {hasError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950 p-6 text-center z-30">
          <div className="p-4 bg-red-600/10 border border-red-600/30 rounded-full text-red-600 mb-4 animate-bounce">
            <AlertCircle className="w-12 h-12" />
          </div>
          <h3 className="text-white text-xl font-black mb-2 tracking-wide">
            Streaming Error / Server Cold Start
          </h3>
          <p className="text-zinc-400 max-w-md text-sm mb-6 leading-relaxed">
            The video source container may be waking up (Heroku Eco eco-dyno cold boot) or overloaded. Please wait and refresh.
          </p>
          <button 
            onClick={handleReload} 
            className="flex items-center gap-2 px-6 py-2.5 bg-red-600 hover:bg-red-700 font-bold rounded-lg text-white text-sm transition-all shadow-[0_0_20px_rgba(220,38,38,0.3)] active:scale-95 cursor-pointer"
          >
            <RotateCw className="w-4 h-4" /> Try Reloading Video
          </button>
        </div>
      )}

      {/* Custom Title Overlay on Top Left (visible on hover) */}
      <div 
        className={`absolute top-0 inset-x-0 bg-gradient-to-b from-black/90 via-black/40 to-transparent p-2 sm:p-5 pt-3 sm:pt-5 pb-8 sm:pb-12 z-20 transition-all duration-300 flex items-start sm:items-center justify-between pointer-events-none ${
          controlsVisible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4"
        }`}
      >
        <div className="flex items-start sm:items-center gap-2 sm:gap-4 pointer-events-auto mt-1 sm:mt-0">
          {onBack && (
            <button 
              onClick={onBack} 
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-black/60 hover:bg-black/95 flex items-center justify-center border border-zinc-800 transition-colors cursor-pointer shrink-0 mt-0.5 sm:mt-0"
              aria-label="Back"
            >
              <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5 text-zinc-300" />
            </button>
          )}
          {title && (
            <div className="flex flex-col overflow-hidden">
              <span className="text-[10px] sm:text-xs uppercase font-extrabold tracking-widest text-red-500 drop-shadow-md">
                Now Streaming
              </span>
              <h2 className="text-sm sm:text-lg font-bold text-white drop-shadow-lg truncate pr-2 max-w-[65vw] sm:max-w-md md:max-w-2xl">
                {title}
              </h2>
            </div>
          )}
        </div>
      </div>

      {/* CUSTOM LOWER CONTROLS BAR */}
      <div 
        className={`absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/95 via-black/85 to-transparent px-2 sm:px-4 py-2 sm:py-6 pb-2 sm:pb-8 z-20 transition-all duration-300 flex flex-col gap-1.5 sm:gap-3 pointer-events-auto ${
          controlsVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
        }`}
      >
        {/* Custom Progress Timeline Scrubber container */}
        <div className="flex flex-col gap-1 w-full relative">
          <div className="relative w-full h-2 rounded bg-white/20 select-none overflow-hidden cursor-pointer group/timeline">
            {/* Buffering bar back layer */}
            <div 
              className="absolute left-0 top-0 h-full bg-white/15 transition-all duration-150"
              style={{ width: `${(bufferedEnd / (duration || 1)) * 100}%` }}
            />
            {/* Current progress indicator front layer */}
            <div 
              className="absolute left-0 top-0 h-full bg-red-600 transition-all duration-100"
              style={{ width: `${(currentTime / (duration || 1)) * 100}%` }}
            />
          </div>
          {/* Transparent click seeker bar mapping exact progress */}
          <input 
            type="range"
            min="0"
            max={duration || 100}
            value={currentTime}
            onChange={handleSeekChange}
            className="timeline-slider absolute top-[-6px] left-0 w-full h-4 opacity-1 appearance-none cursor-pointer bg-transparent focus:outline-none"
            style={{ zIndex: 12 }}
          />
        </div>

        {/* Action Controls row */}
        <div className="flex items-center justify-between flex-wrap gap-3 mt-1" style={{ zIndex: 15 }}>
          {/* Left Buttons Area */}
          <div className="flex items-center gap-4">
            <button 
              onClick={togglePlay} 
              className="p-1 text-white hover:text-red-500 transition-colors focus:outline-none cursor-pointer"
              title={isPlaying ? "Pause (Space)" : "Play (Space)"}
            >
              {isPlaying ? <Pause className="fill-white w-6 h-6" /> : <Play className="fill-white w-6 h-6" />}
            </button>

            <button 
              onClick={() => skip(-10)} 
              className="p-1 text-zinc-300 hover:text-white transition-colors focus:outline-none cursor-pointer hidden sm:block"
              title="Rewind 10s"
            >
              <RotateCcw className="w-5 h-5" />
            </button>

            <button 
              onClick={() => skip(10)} 
              className="p-1 text-zinc-300 hover:text-white transition-colors focus:outline-none cursor-pointer hidden sm:block"
              title="Fast Forward 10s"
            >
              <RotateCw className="w-5 h-5" />
            </button>

            {/* Volume Area */}
            <div className="flex items-center gap-2 group/volume">
              <button 
                onClick={toggleMute} 
                className="p-1 text-zinc-300 hover:text-white transition-colors focus:outline-none cursor-pointer"
                title="Mute/Unmute"
              >
                {isMuted || volume === 0 ? <VolumeX className="w-5 h-5" /> : volume < 0.5 ? <Volume1 className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
              <input 
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="w-0 overflow-hidden opacity-0 group-hover/volume:w-20 group-hover/volume:opacity-100 transition-all duration-300 h-1 accent-red-600 bg-zinc-600 rounded cursor-pointer"
              />
            </div>

            {/* Time Indicator */}
            <div className="text-xs font-semibold text-zinc-400 font-mono tracking-wider">
              <span className="text-zinc-200">{formatTime(currentTime)}</span>
              {" / "}
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Right Buttons Area */}
          <div className="flex items-center gap-4 relative">
            {isSeries && onNextEpisode && (
              <button 
                onClick={onNextEpisode}
                className="hidden sm:inline-flex items-center gap-1 bg-white hover:bg-zinc-200 text-black px-3 py-1 rounded font-extrabold text-xs transition-all active:scale-95 cursor-pointer"
              >
                Next <SkipForward className="w-3 h-3 fill-black inline" />
              </button>
            )}

            {/* Dynamic Multi Source Indicator */}
            {videoUrls.length > 1 && (
              <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1">
                <span className="text-[10px] uppercase font-bold text-zinc-500">Source:</span>
                <select 
                  value={selectedVideoIndex} 
                  onChange={(e) => setSelectedVideoIndex(parseInt(e.target.value))}
                  className="bg-zinc-900 text-white font-extrabold text-xs focus:outline-none appearance-none pr-1 select-none cursor-pointer"
                >
                  {videoUrls.map((_, idx) => (
                    <option key={idx} value={idx}>
                      #{idx + 1}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Settings Trigger Popover */}
            <div className="relative">
              <button 
                onClick={() => {
                  setShowSettings(!showSettings);
                  setActiveMenu("main");
                }}
                className={`p-2 rounded-full backdrop-blur-sm transition-all duration-300 focus:outline-none cursor-pointer flex items-center justify-center ${showSettings ? 'bg-red-600/20 text-red-500 rotate-90 scale-110 shadow-[0_0_15px_rgba(220,38,38,0.4)]' : 'bg-black/40 text-zinc-300 hover:bg-white/20 hover:text-white hover:rotate-45 hover:scale-105'}`}
                title="Player Settings"
              >
                <Settings className="w-5 h-5" />
              </button>

              {/* Cinematic Popover Box */}
              {showSettings && (
                <div className="absolute right-0 bottom-10 w-60 bg-zinc-950/95 border border-zinc-800/80 rounded-xl p-2.5 backdrop-blur-md shadow-2xl z-50 flex flex-col gap-1 transition-all duration-300">
                  
                  {/* MAIN MENU */}
                  {activeMenu === "main" && (
                    <>
                      <div className="text-zinc-500 text-[10px] tracking-widest font-black uppercase px-2 mb-1.5">
                        Playback Tuning
                      </div>
                      <button 
                        onClick={() => setActiveMenu("subtitle")} 
                        className="flex items-center justify-between w-full text-left text-xs font-bold text-zinc-200 hover:bg-white/10 rounded px-2 py-2 transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2"><Languages className="w-4 h-4 text-zinc-400" /> Subtitle Settings</span>
                        <span className="text-[10px] text-zinc-500 uppercase">{subtitleSize} / {subtitleColor}</span>
                      </button>
                      <button 
                        onClick={() => setActiveMenu("speed")} 
                        className="flex items-center justify-between w-full text-left text-xs font-bold text-zinc-200 hover:bg-white/10 rounded px-2 py-2 transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2"><Settings className="w-4 h-4 text-zinc-400" /> Speed Rate</span>
                        <span className="text-[10px] bg-red-600/20 text-red-400 px-1.5 py-0.5 rounded">{speed}x</span>
                      </button>
                      <button 
                        onClick={() => setActiveMenu("aspect")} 
                        className="flex items-center justify-between w-full text-left text-xs font-bold text-zinc-200 hover:bg-white/10 rounded px-2 py-2 transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2"><Maximize className="w-4 h-4 text-zinc-400" /> Aspect Ratio</span>
                        <span className="text-[10px] text-zinc-500 uppercase">{aspectRatio}</span>
                      </button>
                      <div className="border-t border-zinc-900/60 my-1"></div>
                      <button 
                        onClick={() => {
                          if (fileInputRef.current) fileInputRef.current.click();
                        }} 
                        className="flex items-center gap-2 w-full text-left text-xs font-bold text-[#dc2626] hover:bg-[#dc2626]/10 rounded px-2 py-2 transition-colors cursor-pointer"
                      >
                        <Upload className="w-4 h-4 text-[#dc2626]" /> Upload Subtitle (.vtt)
                      </button>
                    </>
                  )}

                  {/* SUBTITLE MENU */}
                  {activeMenu === "subtitle" && (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between px-1 mb-1">
                        <span className="text-zinc-500 text-[10px] tracking-widest font-black uppercase">Subtitles Style</span>
                        <button onClick={() => setActiveMenu("main")} className="text-xs text-red-500 font-bold hover:underline cursor-pointer">Back</button>
                      </div>
                      
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] text-zinc-500 font-bold px-1 uppercase">Font Size</span>
                        <div className="grid grid-cols-3 gap-1 bg-zinc-900 p-1 rounded-lg">
                          {(["small", "normal", "large"] as const).map((sz) => (
                            <button 
                              key={sz} 
                              onClick={() => setSubtitleSize(sz)}
                              className={`text-[10px] font-black capitalize py-1 rounded transition-colors cursor-pointer ${subtitleSize === sz ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'}`}
                            >
                              {sz}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1 mt-1">
                        <span className="text-[10px] text-zinc-500 font-bold px-1 uppercase">Font Color</span>
                        <div className="grid grid-cols-3 gap-1 bg-zinc-900 p-1 rounded-lg">
                          {(["white", "yellow", "cyan"] as const).map((col) => (
                            <button 
                              key={col} 
                              onClick={() => setSubtitleColor(col)}
                              className={`text-[10px] font-black capitalize py-1 rounded transition-colors cursor-pointer ${subtitleColor === col ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'}`}
                            >
                              {col}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SPEED RATE MENU */}
                  {activeMenu === "speed" && (
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between px-1 mb-1">
                        <span className="text-zinc-500 text-[10px] tracking-widest font-black uppercase">Playback Speed</span>
                        <button onClick={() => setActiveMenu("main")} className="text-xs text-red-500 font-bold hover:underline cursor-pointer">Back</button>
                      </div>
                      <div className="grid grid-cols-4 gap-1 p-1">
                        {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((s) => (
                          <button
                            key={s}
                            onClick={() => {
                              setSpeed(s);
                              setActiveMenu("main");
                            }}
                            className={`text-xs font-black py-1.5 rounded transition-all cursor-pointer ${speed === s ? 'bg-red-600 text-white scale-105' : 'bg-zinc-900 text-zinc-400 hover:text-white'}`}
                          >
                            {s}x
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ASPECT RATIO MENU */}
                  {activeMenu === "aspect" && (
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between px-1 mb-1">
                        <span className="text-zinc-500 text-[10px] tracking-widest font-black uppercase">Aspect Ratio</span>
                        <button onClick={() => setActiveMenu("main")} className="text-xs text-red-500 font-bold hover:underline cursor-pointer">Back</button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 p-1">
                        {(["auto", "16:9", "21:9", "4:3", "stretch"] as const).map((ar) => (
                          <button
                            key={ar}
                            onClick={() => {
                              setAspectRatio(ar);
                              setActiveMenu("main");
                            }}
                            className={`text-xs font-bold py-1.5 rounded transition-all uppercase cursor-pointer ${aspectRatio === ar ? 'bg-red-600 text-white scale-105' : 'bg-zinc-900 text-zinc-400 hover:text-white'}`}
                          >
                            {ar}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                </div>
              )}
            </div>

            {/* Mobile/Tablet Orientation Rotate button */}
            <button 
              onClick={toggleOrientation} 
              className="p-1 text-zinc-300 hover:text-white transition-colors focus:outline-none cursor-pointer md:hidden"
              title="Rotate Screen"
            >
              <Smartphone className="w-5 h-5" />
            </button>

            {/* Fill Screen Full Toggle button */}
            <button 
              onClick={toggleFullscreen} 
              className="p-1 text-zinc-300 hover:text-white transition-colors focus:outline-none cursor-pointer"
              title="Toggle Fullscreen (F)"
            >
              {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Hidden Subtitle File Input element */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={onSubtitleUpload} 
        accept=".srt,.vtt" 
        className="hidden" 
      />
    </div>
  );
}
