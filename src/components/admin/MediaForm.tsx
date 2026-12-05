'use client';

import React, { useState, useEffect } from "react";
import { MediaItem } from "../../types";
import {
  saveMediaItem,
  updateMediaItem,
  uploadSubtitleFile,
  uploadImageFile,
  checkDuplicateMedia
} from "../../firebase";
import {
  ArrowLeft,
  Save,
  Trash2,
  Plus,
  ChevronDown,
  Loader2,
  Sparkles,
  Database,
  Loader,
  Bot,
  Globe,
  FileText,
  Tag,
  AlignLeft,
  Code,
  Search,
} from "lucide-react";
import toast from "react-hot-toast";
import LZString from "lz-string";

function translateSchemaForOpenRouter(schema: any): any {
  if (!schema) return schema;
  const newSchema = { ...schema };
  
  if (typeof newSchema.type === "string") {
    newSchema.type = newSchema.type.toLowerCase();
  }
  
  if (newSchema.properties) {
    for (const key in newSchema.properties) {
      newSchema.properties[key] = translateSchemaForOpenRouter(newSchema.properties[key]);
    }
  }
  
  if (newSchema.items) {
    newSchema.items = translateSchemaForOpenRouter(newSchema.items);
  }
  
  return newSchema;
}

export async function callGeminiApi(prompt: string, schema: any) {
  let keysStr = localStorage.getItem("AI_API_KEYS");
  if (!keysStr) {
    // Fallback migration check
    const oldOpenRouter = localStorage.getItem("OPENROUTER_API_KEY");
    const oldGemini = localStorage.getItem("GEMINI_API_KEY");
    if (oldGemini) keysStr = oldGemini;
    else if (oldOpenRouter) keysStr = oldOpenRouter;
    
    if (!keysStr) {
      throw new Error("AI API Key is missing. Please add it in the Settings panel.");
    }
  }

  const keys = keysStr.split(',').map(k => k.trim()).filter(k => k);
  if (keys.length === 0) {
    throw new Error("AI API Key is missing. Please add it in the Settings panel.");
  }

  let targetModel = localStorage.getItem("AI_MODEL") || "gemini-2.5-flash";
  let lastKeyIndexStr = localStorage.getItem("AI_KEY_INDEX") || "0";
  let lastKeyIndex = parseInt(lastKeyIndexStr, 10);
  if (isNaN(lastKeyIndex)) lastKeyIndex = 0;

  let currentAttempt = 0;
  let lastError = null;

  while (currentAttempt < keys.length) {
    const currentKeyIndex = (lastKeyIndex + currentAttempt) % keys.length;
    const currentKey = keys[currentKeyIndex];
    
    try {
      if (currentKey.startsWith("sk-or-")) {
        const openRouterSchema = translateSchemaForOpenRouter(schema);
        const fullPrompt = `${prompt}\n\nYou MUST return ONLY valid JSON matching this schema structure. Do not wrap in markdown tags like \`\`\`json. Return a pure JSON object:\n${JSON.stringify(openRouterSchema, null, 2)}`;
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${currentKey}`,
            "HTTP-Referer": window.location.origin,
            "X-Title": "MovieZen"
          },
          body: JSON.stringify({
            model: targetModel,
            messages: [{ role: "user", content: fullPrompt }],
            response_format: { type: "json_object" }
          })
        });

        if (!response.ok) {
          const text = await response.text();
          let errorMessage = text;
          try {
            const parsed = JSON.parse(text);
            if (parsed.error && parsed.error.metadata && parsed.error.metadata.raw) {
              errorMessage = typeof parsed.error.metadata.raw === 'string' ? parsed.error.metadata.raw : JSON.stringify(parsed.error.metadata.raw);
            } else if (parsed.error && parsed.error.message) {
              errorMessage = parsed.error.message;
            }
          } catch(e) {}
          throw new Error(`OpenRouter API Error: ${errorMessage}`);
        }

        const data = await response.json();
        if (data.choices && data.choices.length > 0) {
          let content = data.choices[0].message.content;
          content = content.replace(/^```json\s*/i, '').replace(/\s*```$/i, '');
          return content;
        }
        throw new Error("No response returned from OpenRouter");
      } else {
        let nativeModelName = targetModel;
        if (nativeModelName.startsWith("google/")) {
          nativeModelName = nativeModelName.replace("google/", "");
        }
        
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${nativeModelName}:generateContent?key=${currentKey}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              responseSchema: schema
            }
          })
        });

        if (!response.ok) {
          const text = await response.text();
          let errorMessage = text;
          try {
            const parsed = JSON.parse(text);
            if (parsed.error && parsed.error.message) {
              errorMessage = parsed.error.message;
            }
          } catch(e) {}
          throw new Error(`Gemini API Error: ${errorMessage}`);
        }

        const data = await response.json();
        if (data.candidates && data.candidates.length > 0) {
          let content = data.candidates[0].content.parts[0].text;
          content = content.replace(/^```json\s*/i, '').replace(/\s*```$/i, '');
          return content;
        }
        throw new Error("No response returned from Gemini");
      }
    } catch (error: any) {
      lastError = error;
      const errorStr = error.message || String(error);
      const isQuotaError = errorStr.includes("429") || errorStr.includes("quota") || errorStr.toLowerCase().includes("exhausted") || errorStr.includes("credit");
      
      currentAttempt++;
      if (isQuotaError && currentAttempt < keys.length) {
        console.warn(`Key at index ${currentKeyIndex} failed due to quota/limits. Trying next key...`);
        localStorage.setItem("AI_KEY_INDEX", ((lastKeyIndex + currentAttempt) % keys.length).toString());
        continue;
      }
      
      // If it's not a quota error or we ran out of keys, throw immediately
      throw error;
    }
  }
  
  throw lastError;
}

interface MediaFormProps {
  initialData?: MediaItem | null;
  onClose: () => void;
  defaultType?: "MOVIE" | "TV";
  onRefresh?: () => void;
}

export default function MediaForm({
  initialData,
  onClose,
  defaultType = "MOVIE",
  onRefresh,
}: MediaFormProps) {
  const [formData, setFormData] = useState({
    title: "",
    type: defaultType,
    imageUrl: "",
    bannerUrl: "",
    videoUrl: "",
    trailerUrl: "",
    language: "",
    subtitleUrl: "",
    subtitle_vtt: "",
    rating: "",
    year: new Date().getFullYear().toString(),
    quality: "HD",
    genres: ["", "", ""],
    country: "",
    network: "",
    description: "",
    duration: "",
    castString: "",
    featured: false,
    trending: false,
    isUpcoming: false,
    status: "Published",
    seoTitle: "",
    metaDescription: "",
    keywordsString: "",
    articleBody: "",
    schemaMarkup: "",
    players: {
      player1: "",
      player2: "",
      player3: "",
      player4: "",
    },
    downloads: {
      telegram: "",
      direct: "",
      torrent: "",
    },
  });

  const [seasons, setSeasons] = useState<
    {
      seasonNumber: number;
      episodes: {
        title: string;
        episodeNumber: number;
        releaseDate: string;
        videoUrl: string;
        subtitleUrl?: string;
        subtitle_vtt?: string;
        players?: {
          player1?: string;
          player2?: string;
          player3?: string;
          player4?: string;
        };
        downloads?: {
          telegram?: string;
          direct?: string;
          torrent?: string;
        };
      }[];
    }[]
  >([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialData) {
      setFormData({
        title: initialData.title || "",
        type: initialData.type || "MOVIE",
        imageUrl: initialData.imageUrl || "",
        bannerUrl: initialData.bannerUrl || "",
        videoUrl: initialData.videoUrl || "",
        trailerUrl: initialData.trailerUrl || "",
        language: initialData.language || "",
        subtitleUrl: initialData.subtitleUrl || "",
        subtitle_vtt: initialData.subtitle_vtt || "",
        rating: initialData.rating || "",
        year: initialData.year || new Date().getFullYear().toString(),
        quality: initialData.quality || "HD",
        genres: initialData.genres && initialData.genres.length > 0 
          ? [initialData.genres[0] || "", initialData.genres[1] || "", initialData.genres[2] || ""] 
          : [initialData.genre || "", "", ""],
        country: initialData.country || "",
        network: initialData.network || "",
        description: initialData.description || "",
        duration: initialData.duration || "",
        castString: initialData.cast ? initialData.cast.join(", ") : "",
        featured: initialData.featured || false,
        trending: initialData.trending || false,
        isUpcoming: initialData.isUpcoming || false,
        status: initialData.status || "Published",
        seoTitle: initialData.seoTitle || "",
        metaDescription: initialData.metaDescription || "",
        keywordsString: initialData.keywords ? initialData.keywords.join(", ") : "",
        articleBody: initialData.articleBody || "",
        schemaMarkup: initialData.schemaMarkup || "",
        players: {
          player1: initialData.players?.player1 || "",
          player2: initialData.players?.player2 || "",
          player3: initialData.players?.player3 || "",
          player4: initialData.players?.player4 || "",
        },
        downloads: {
          telegram: initialData.downloads?.telegram || "",
          direct: initialData.downloads?.direct || "",
          torrent: initialData.downloads?.torrent || "",
        },
      });
      if (initialData.type === "TV" && initialData.seasons) {
        setSeasons(
          initialData.seasons.map((s) => ({
            ...s,
            episodes: s.episodes.map((ep) => ({
              title: ep.title || "",
              episodeNumber: ep.episodeNumber || 1,
              releaseDate: ep.releaseDate || "",
              videoUrl: ep.videoUrl || "",
              subtitleUrl: ep.subtitleUrl || "",
              subtitle_vtt: ep.subtitle_vtt || "",
              players: {
                player1: ep.players?.player1 || "",
                player2: ep.players?.player2 || "",
                player3: ep.players?.player3 || "",
                player4: ep.players?.player4 || "",
              },
              downloads: {
                telegram: ep.downloads?.telegram || "",
                direct: ep.downloads?.direct || "",
                torrent: ep.downloads?.torrent || "",
              },
            })),
          })),
        );
      }
    }
  }, [initialData]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value, type } = e.target;
    if (type === "checkbox") {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData((prev) => ({ ...prev, [name]: checked }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleGenreChange = (index: number, value: string) => {
    setFormData((prev) => {
      const newGenres = [...prev.genres];
      newGenres[index] = value;
      return { ...prev, genres: newGenres };
    });
  };

  const handlePlayerChange = (playerKey: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      players: {
        ...prev.players,
        [playerKey]: value,
      },
    }));
  };

  const handleDownloadChange = (downloadKey: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      downloads: {
        ...prev.downloads,
        [downloadKey]: value,
      },
    }));
  };

  const handleAddSeason = () => {
    setSeasons((prev) => [
      ...prev,
      { seasonNumber: prev.length + 1, episodes: [] },
    ]);
  };

  const handleAddEpisode = (seasonIndex: number) => {
    setSeasons((prev) => {
      const newSeasons = prev.map((s, idx) => {
        if (idx !== seasonIndex) return s;
        return {
          ...s,
          episodes: [
            ...s.episodes,
            {
              title: `Episode ${s.episodes.length + 1}`,
              episodeNumber: s.episodes.length + 1,
              releaseDate: "",
              videoUrl: "",
              subtitleUrl: "",
              subtitle_vtt: "",
              players: {
                player1: "",
                player2: "",
                player3: "",
                player4: "",
              },
              downloads: {
                telegram: "",
                direct: "",
                torrent: "",
              },
            }
          ]
        };
      });
      return newSeasons;
    });
  };

  const handleRemoveSeason = (seasonIndex: number) => {
    setSeasons((prev) => prev.filter((_, i) => i !== seasonIndex));
  };

  const handleRemoveEpisode = (seasonIndex: number, episodeIndex: number) => {
    setSeasons((prev) => {
      return prev.map((s, sIdx) => {
        if (sIdx !== seasonIndex) return s;
        const newEpisodes = s.episodes
          .filter((_, i) => i !== episodeIndex)
          .map((ep, idx) => ({ ...ep, episodeNumber: idx + 1 }));
        return { ...s, episodes: newEpisodes };
      });
    });
  };

  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isTMDBFetching, setIsTMDBFetching] = useState(false);

  const handleTMDBFetch = async () => {
    if (!formData.title) {
      toast.error('Please enter a title first to fetch from TMDB');
      return;
    }

    let tmdbApiKey = localStorage.getItem("tmdbApiKey");
    if (!tmdbApiKey) {
      toast.error("TMDB API Key is missing. Please add it in the Settings panel.");
      return;
    }

    setIsTMDBFetching(true);
    const toastId = toast.loading('Fetching details from TMDB...');

    try {
      const type = formData.type === "MOVIE" ? "movie" : "tv";
      const searchRes = await fetch(`https://api.themoviedb.org/3/search/${type}?query=${encodeURIComponent(formData.title)}&api_key=${tmdbApiKey}`);
      const searchData = await searchRes.json();

      if (searchData.status_message) {
        throw new Error(searchData.status_message);
      }

      if (!searchData.results || searchData.results.length === 0) {
        throw new Error("No results found for this title");
      }

      const itemInfo = searchData.results[0];
      const detailsRes = await fetch(`https://api.themoviedb.org/3/${type}/${itemInfo.id}?append_to_response=credits&api_key=${tmdbApiKey}`);
      const detailsData = await detailsRes.json();

      setFormData(prev => {
        const newData = { ...prev };
        if (detailsData.title || detailsData.name) newData.title = detailsData.title || detailsData.name;
        if (detailsData.release_date || detailsData.first_air_date) {
          newData.year = (detailsData.release_date || detailsData.first_air_date).substring(0,4);
        }
        if (detailsData.vote_average) newData.rating = detailsData.vote_average.toFixed(1);
        if (detailsData.genres && detailsData.genres.length > 0) {
          const fetchedGenres = detailsData.genres.map((g: any) => g.name);
          newData.genres = [
            fetchedGenres[0] || "",
            fetchedGenres[1] || "",
            fetchedGenres[2] || ""
          ];
        }
        if (detailsData.production_countries && detailsData.production_countries.length > 0) {
          newData.country = detailsData.production_countries.map((c: any) => c.iso_3166_1).join(", ");
        }
        if (detailsData.runtime || (detailsData.episode_run_time && detailsData.episode_run_time.length > 0)) {
          const runTimeMins = detailsData.runtime || detailsData.episode_run_time[0];
          const hours = Math.floor(runTimeMins / 60);
          const mins = runTimeMins % 60;
          newData.duration = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
        }
        if (detailsData.overview) newData.description = detailsData.overview;
        if (detailsData.poster_path) newData.imageUrl = `https://image.tmdb.org/t/p/w500${detailsData.poster_path}`;
        if (detailsData.backdrop_path) newData.bannerUrl = `https://image.tmdb.org/t/p/w1280${detailsData.backdrop_path}`;
        if (detailsData.credits && detailsData.credits.cast && detailsData.credits.cast.length > 0) {
          newData.castString = detailsData.credits.cast.slice(0, 7).map((c: any) => c.name).join(", ");
        }
        return newData;
      });

      toast.success('TMDB details and images fetched successfully!', { id: toastId });
    } catch (err: any) {
      console.error(err);
      toast.error('Failed to fetch from TMDB: ' + err.message, { id: toastId });
    } finally {
      setIsTMDBFetching(false);
    }
  };

  const handleAIEnhance = async () => {
    if (!formData.title) {
      toast.error('Please enter a title first to use AI Auto-complete');
      return;
    }
    
    setIsEnhancing(true);
    const toastId = toast.loading('Generating details with AI...');
    
    try {
      const prompt = `Provide the details for the ${formData.type === "MOVIE" ? "movie" : "TV show"} titled "${formData.title}". Return only a JSON object matching the requested schema. Do not return markdown formatted code block. Just return pure JSON string`;
      
      const textResult = await callGeminiApi(prompt, {
        type: "OBJECT",
        properties: {
          year: { type: "STRING", description: "Release year as a string" },
          rating: { type: "STRING", description: "IMDb rating as a string. (e.g. '8.5')" },
          genres: { type: "ARRAY", items: { type: "STRING" }, description: "Up to 3 genres as array of strings." },
          country: { type: "STRING", description: "Country of origin. (e.g. 'USA', 'UK')" },
          network: { type: "STRING", description: "Original Network (e.g. 'Netflix', 'HBO', 'AMC'). Optional." },
          duration: { type: "STRING", description: "Duration (e.g. '2h 15m' or '45m/ep')" },
          castString: { type: "STRING", description: "Comma-separated list of 5 main cast members" },
          description: { type: "STRING", description: "A compelling summary of the plot (up to 300 characters)" }
        }
      });
      
      let aiDataStr = textResult || "{}";
      const aiData = JSON.parse(aiDataStr);
      
      setFormData(prev => {
        const newData = { ...prev };
        if (aiData.year && aiData.year !== "") newData.year = aiData.year;
        if (aiData.rating && aiData.rating !== "") newData.rating = aiData.rating;
        if (aiData.genres && Array.isArray(aiData.genres)) {
          newData.genres = [
            aiData.genres[0] || "",
            aiData.genres[1] || "",
            aiData.genres[2] || ""
          ];
        }
        if (aiData.country && aiData.country !== "") newData.country = aiData.country;
        if (aiData.network && aiData.network !== "") newData.network = aiData.network;
        if (aiData.duration && aiData.duration !== "") newData.duration = aiData.duration;
        if (aiData.castString && aiData.castString !== "") newData.castString = aiData.castString;
        if (aiData.description && aiData.description !== "") newData.description = aiData.description;
        return newData;
      });
      
      toast.success('Fields populated with AI!', { id: toastId });
    } catch (err: any) {
      console.error(err);
      toast.error('Failed to generate AI data: ' + err.message, { id: toastId });
    } finally {
      setIsEnhancing(false);
    }
  };

  const [isGeneratingSEO, setIsGeneratingSEO] = useState(false);
  const [targetKeyword, setTargetKeyword] = useState("");
  const [isGeneratingSchema, setIsGeneratingSchema] = useState(false);

  const handleSchemaGenerate = async () => {
    if (!formData.title) {
      toast.error('Please enter a title first to generate Schema Markup');
      return;
    }
    
    setIsGeneratingSchema(true);
    const toastId = toast.loading('Generating Schema Markup with Gemini...');
    
    try {
      const primaryGenre = formData.genres[0] || "";
      const prompt = `Generate a valid JSON-LD schema markup for the ${formData.type === "MOVIE" ? "movie" : "TV show"} titled "${formData.title}"${primaryGenre ? ` with genre "${primaryGenre}"` : ''}. Return a JSON object with a single property 'schemaString' containing the JSON-LD string.`;
      
      const textResult = await callGeminiApi(prompt, {
        type: "OBJECT",
        properties: {
          schemaString: { type: "STRING", description: "The full JSON-LD schema object as a JSON string." }
        }
      });
      
      let schemaDataStr = "{}";
      try {
        const parsedWrapper = JSON.parse(textResult || "{}");
        if (parsedWrapper.schemaString) {
          schemaDataStr = parsedWrapper.schemaString;
        }
        // ensure it's pretty formatted
        schemaDataStr = JSON.stringify(JSON.parse(schemaDataStr), null, 2);
      } catch (e) {
        // ignore parse error, keep string
        if (schemaDataStr === "{}") schemaDataStr = textResult || "{}";
      }
      
      setFormData(prev => ({
        ...prev,
        schemaMarkup: schemaDataStr
      }));
      
      toast.success('Schema Markup generated successfully!', { id: toastId });
    } catch (err: any) {
      console.error(err);
      toast.error('Failed to generate Schema Markup: ' + err.message, { id: toastId });
    } finally {
      setIsGeneratingSchema(false);
    }
  };

  const handleSEOGenerate = async () => {
    if (!formData.title) {
      toast.error('Please enter a title first to generate SEO data');
      return;
    }
    
    setIsGeneratingSEO(true);
    const toastId = toast.loading('Generating SEO data with Gemini...');
    
    try {
      const prompt = `Act as an Elite Tier-1 SEO Content Writer and Google Search Ranking Expert.
I need an engaging, fiercely SEO-optimized article and metadata for a movie/TV streaming website designed to dominate the #1 spot on Google.

Topic Details:
- Movie/Show Name: "${formData.title}" ${formData.year ? `(${formData.year})` : ''}
- Primary Keyword: ${targetKeyword.trim() || `where to watch ${formData.title} free`}
- Secondary Keywords: release date, cast, ending explained, ${formData.genres[0] ? formData.genres[0] : 'streaming'}, 1080p, online, streaming, full movie HD, subtitles

Please provide the content matching the requested JSON schema. Follow this strict structure for the articleBody to ensure a beautiful and structured Markdown output:

1. **# Main Title**: An H1 click-worthy title incorporating the Primary Keyword (e.g., "# Where to Watch...").
2. **Engaging Introduction**: Hook the reader immediately. Build hype and naturally include the Primary Keyword in the first 100 words. Use a blockquote (\`> \`) to highlight a captivating tagline or synopsis excerpt.
3. **## Plot Summary**: A brief, exciting overview of the storyline. Keep paragraphs short and impactful. Integrate secondary keywords naturally.
4. **## Cast & Crew**: Highlight the main actors and the director using a neatly formatted bulleted list (\`- **Actor Name** as Role\`). 
5. **## Why You Should Watch It**: Add an engaging section describing why this title is a must-watch. Use bold text for emphasis on key elements (e.g., **breathtaking visuals**, **stellar performances**).
6. **## Trailer & Streaming Info**: Provide a section with a clear, persuasive Call to Action (CTA). Use a styled CTA format (e.g., "🎬 **[Watch ${formData.title} Now]**"). Mentions of streaming quality like **1080p HD** must be bold.
7. **## Frequently Asked Questions (FAQ)**: Add 3-4 FAQ items about the movie/show using standard markdown bold text for the question (e.g., **Is ${formData.title} on Netflix?**, **Does ${formData.title} have a post-credits scene?**). Answer them concisely. This is critical for capturing Google "People Also Ask" featured snippets.
8. **Formatting Rules**: Use rich Markdown formatting: bold text for keywords, italics for movie titles. **CRITICAL INSTRUCTION:** You MUST NOT use standard newlines (\\n) in the article body to separate paragraphs. Instead, use the EXACT literal string \`[NEWLINE]\` to separate EVERY heading and paragraph.

The tone should be enthusiastic, conversational, and authoritative (like Screen Rant, IGN, or Collider). Length should be 800-1000 words. Optimize it aggressively but naturally for the search intent: "watch ${formData.title} online free".

For the SEO Meta Information fields to rank highly on Google:
- seoTitle: Provide 1 irresistible, click-magnet SEO Title (max 60 chars). Include power words like "Watch", "Free", "1080p", or "Full Movie/Episode". Put the primary keyword closer to the beginning.
- metaDescription: Provide 1 highly persuasive Meta Description (max 150 chars). Include secondary keywords, emotional triggers, and a strong CTA like "Watch now in HD" or "Stream for free".
- keywords: Provide exactly 15 high-volume, low-competition, long-tail LSI keywords (e.g., "watch ${formData.title} online free", "${formData.title} full movie 1080p hd", "where to stream ${formData.title}").

For schemaMarkup: Provide a fully valid, detailed JSON-LD Schema (type '${formData.type === "MOVIE" ? 'Movie' : 'TVSeries'}'). Include aggregateRating, director, actor, and an FAQPage nested schema if possible. Return as a proper JSON object.`;
      
      const textResult = await callGeminiApi(prompt, {
        type: "OBJECT",
        properties: {
          seoTitle: { type: "STRING", description: "Highly optimized, click-bait style SEO title tag (under 60 characters) starting with the primary keyword." },
          metaDescription: { type: "STRING", description: "Highly persuasive meta description for high CTR (under 150 chars), including 'Watch Free/1080p'." },
          keywords: { type: "ARRAY", items: { type: "STRING" }, description: "Array of exactly 15 high-volume, low-competition long-tail streaming search queries." },
          articleBody: { type: "STRING", description: "A detailed, SEO-optimized 800-1000 word article body in Markdown format." },
          schemaMarkup: { 
            type: "STRING", 
            description: "Valid JSON-LD schema (Movie or TVSeries) represented as a JSON string." 
          }
        }
      });
      
      let seoDataStr = textResult || "{}";
      const seoData = JSON.parse(seoDataStr);
      
      setFormData(prev => {
        let schemaStr = prev.schemaMarkup;
        if (seoData.schemaMarkup) {
          if (typeof seoData.schemaMarkup === 'string') {
            try {
              schemaStr = JSON.stringify(JSON.parse(seoData.schemaMarkup), null, 2);
            } catch (e) {
              schemaStr = seoData.schemaMarkup;
            }
          } else {
            schemaStr = JSON.stringify(seoData.schemaMarkup, null, 2);
          }
        }
        
        let parsedArticleBody = seoData.articleBody || prev.articleBody;
        if (typeof parsedArticleBody === 'string') {
          // Replace our custom [NEWLINE] separator with actual markdown double newlines
          parsedArticleBody = parsedArticleBody.replace(/\[NEWLINE\]/g, '\n\n');
          // Also handle escaped newlines just in case
          parsedArticleBody = parsedArticleBody.replace(/\\n/g, '\n');
        }

        return {
          ...prev,
          seoTitle: seoData.seoTitle || prev.seoTitle,
          metaDescription: seoData.metaDescription || prev.metaDescription,
          keywordsString: seoData.keywords ? seoData.keywords.join(", ") : prev.keywordsString,
          articleBody: parsedArticleBody,
          schemaMarkup: schemaStr
        };
      });
      
      toast.success('SEO data generated successfully!', { id: toastId });
    } catch (err: any) {
      console.error(err);
      toast.error('Failed to generate SEO data: ' + err.message, { id: toastId });
    } finally {
      setIsGeneratingSEO(false);
    }
  };

  const [uploadingImage, setUploadingImage] = useState<"imageUrl" | "bannerUrl" | null>(null);

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: "imageUrl" | "bannerUrl"
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadingImage(field);
      const toastId = toast.loading("Compressing and converting to WebP...");
      try {
        const url = await uploadImageFile(file);
        setFormData((prev) => ({ ...prev, [field]: url }));
        toast.success("Image auto-compressed and uploaded in WebP format!", { id: toastId });
      } catch (err: any) {
        toast.error(err?.message || "Failed to upload image.", { id: toastId });
      } finally {
        setUploadingImage(null);
        e.target.value = "";
      }
    }
  };

  const [uploadingSubtitleFor, setUploadingSubtitleFor] = useState<string | null>(null);

  const handleSubtitleUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    callback: (compressedText: string) => void,
    id: string = 'movie'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".srt") && !file.name.endsWith(".vtt")) {
      toast.error("Only .srt and .vtt files are supported for subtitles");
      return;
    }

    setUploadingSubtitleFor(id);
    const toastId = toast.loading("Processing and compressing subtitle file...");

    try {
      let vttText = "";
      if (file.name.endsWith(".srt")) {
        const text = await file.text();
        vttText = "WEBVTT\n\n" + text.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
      } else {
        const text = await file.text();
        if (!text.trim().startsWith("WEBVTT")) {
          vttText = "WEBVTT\n\n" + text;
        } else {
          vttText = text;
        }
      }

      // Compress using LZString to heavily reduce document size overhead
      const compressedText = LZString.compressToUTF16(vttText);
      callback(compressedText);
      
      toast.success("Subtitle compressed and loaded successfully!", { id: toastId });
    } catch (error) {
      console.error(error);
      toast.error("Failed to process subtitle.", { id: toastId });
    } finally {
      setUploadingSubtitleFor(null);
      e.target.value = "";
    }
  };

  const handleEpisodeChange = (
    seasonIndex: number,
    episodeIndex: number,
    field: string,
    value: string,
  ) => {
    setSeasons((prev) => {
      return prev.map((s, sIdx) => {
        if (sIdx !== seasonIndex) return s;
        return {
          ...s,
          episodes: s.episodes.map((ep, eIdx) => {
            if (eIdx !== episodeIndex) return ep;
            return { ...ep, [field]: value };
          })
        };
      });
    });
  };

  const handleEpisodeNestedChange = (
    seasonIndex: number,
    episodeIndex: number,
    parentField: 'players' | 'downloads',
    childField: string,
    value: string
  ) => {
    setSeasons((prev) => {
      return prev.map((s, sIdx) => {
        if (sIdx !== seasonIndex) return s;
        return {
          ...s,
          episodes: s.episodes.map((ep, eIdx) => {
            if (eIdx !== episodeIndex) return ep;
            return {
              ...ep,
              [parentField]: {
                ...(ep[parentField] || {}),
                [childField]: value,
              },
            };
          })
        };
      });
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.imageUrl) {
      toast.error("Title and Image URL are required.");
      return;
    }

    setIsSubmitting(true);

    try {
      if (!initialData?.id) {
        // Check for duplicate before adding
        const isDuplicate = await checkDuplicateMedia(formData.type!, formData.title!, formData.year!);
        if (isDuplicate) {
          toast.error(`A ${formData.type === "MOVIE" ? "Movie" : "TV Show"} with this title and year already exists.`);
          setIsSubmitting(false);
          return;
        }
      }

      const slug = `${formData.title} ${formData.year || ''} ${formData.quality || ''}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

      const itemToSave = Object.fromEntries(
        Object.entries(formData).filter(
          ([key, value]) => key !== "castString" && key !== "keywordsString" && key !== "genres",
        ),
      ) as any;
      
      // Explicitly map these to prevent undefined values or loss during extraction
      itemToSave.videoUrl = formData.videoUrl || "";
      itemToSave.subtitleUrl = formData.subtitleUrl || "";
      itemToSave.subtitle_vtt = formData.subtitle_vtt || "";
      itemToSave.trailerUrl = formData.trailerUrl || "";
      itemToSave.language = formData.language || "";
      itemToSave.slug = slug;
      
      const filteredGenres = formData.genres.map(g => g.trim()).filter(Boolean);
      itemToSave.genre = filteredGenres[0] || ""; // For backward combatibility queries
      itemToSave.genres = filteredGenres;

      if (formData.castString.trim()) {
        itemToSave.cast = formData.castString
          .split(",")
          .map((s) => s.trim())
          .filter((s) => s !== "");
      }

      if (formData.keywordsString.trim()) {
        itemToSave.keywords = formData.keywordsString
          .split(",")
          .map((s) => s.trim())
          .filter((s) => s !== "");
      }

      if (formData.type === "TV") {
        itemToSave.seasons = seasons;
        if (seasons.some(s => s.episodes.some(e => e.videoUrl?.trim()))) {
          itemToSave.isUpcoming = false;
        }
      } else {
        if (formData.videoUrl?.trim()) {
          itemToSave.isUpcoming = false;
        }
      }

      if (initialData?.id) {
        await updateMediaItem(initialData.id, itemToSave);
        toast.success("Media item updated successfully!");
      } else {
        await saveMediaItem(itemToSave);
        toast.success("Media item added successfully!");
      }
      if (onRefresh) onRefresh();
      onClose();
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to save media item.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    "w-full bg-white/5 border border-white/10 rounded-lg text-white px-4 py-3 text-sm focus:outline-none focus:border-[#2a2a2a] focus:bg-white/10 transition-colors";
  const labelClass =
    "text-xs font-bold text-gray-500 uppercase tracking-widest mb-2 block";

  return (
    <div className="flex flex-col w-full max-w-4xl mx-auto pb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-full transition-colors text-white"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h2 className="text-2xl font-bold text-white">
            {initialData ? "Edit Media Item" : "Add New Media"}
          </h2>
        </div>
        <button
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="flex items-center gap-2 bg-[#222222] hover:bg-[#222222] disabled:opacity-50 text-white px-6 py-2.5 rounded-full font-bold text-sm transition-colors shadow-lg shadow-red-900/20"
        >
          <Save className="w-4 h-4" />
          {isSubmitting ? "Saving..." : "Save Changes"}
        </button>
      </div>

      <div className="bg-white/5 backdrop-blur-md border border-white/10 p-6 md:p-8 rounded-2xl shadow-xl">
        <form className="flex flex-col gap-8">
          {/* Quick Toggles */}
          <div className="flex flex-wrap gap-6 p-4 bg-white/5 rounded-xl border border-white/5">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                name="featured"
                checked={formData.featured}
                onChange={handleChange}
                className="w-5 h-5 accent-red-600 rounded bg-white/10 border-white/20"
              />
              <span className="text-sm font-bold text-white">Featured</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                name="trending"
                checked={formData.trending}
                onChange={handleChange}
                className="w-5 h-5 accent-red-600 rounded bg-white/10 border-white/20"
              />
              <span className="text-sm font-bold text-white">Trending</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                name="isUpcoming"
                checked={formData.isUpcoming}
                onChange={handleChange}
                className="w-5 h-5 accent-yellow-500 rounded bg-white/10 border-white/20"
              />
              <span className="text-sm font-bold text-white">Upcoming</span>
            </label>
            <div className="h-6 w-px bg-white/10"></div>
            <label className="flex items-center gap-3">
              <span className="text-sm font-bold text-white">Status:</span>
              <div className="relative">
                <select
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                  className="appearance-none bg-white/10 border border-white/20 rounded pl-3 pr-8 py-1 font-bold text-sm outline-none text-white focus:border-[#2a2a2a]"
                >
                  <option value="Published">Published</option>
                  <option value="Draft">Draft</option>
                </select>
                <ChevronDown className="w-4 h-4 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="flex flex-col md:col-span-2">
              <label className={labelClass}>Title *</label>
              <div className="flex gap-3">
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  className={`${inputClass} flex-grow`}
                  placeholder="e.g. Inception"
                  required
                />
                <button
                  type="button"
                  onClick={handleAIEnhance}
                  disabled={isEnhancing || !formData.title}
                  className="bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white px-5 rounded-lg font-bold text-sm transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 border border-purple-500/50"
                  title="Generate details automatically with AI based on the Title"
                >
                  {isEnhancing ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Sparkles className="w-5 h-5" />
                  )}
                  {isEnhancing ? "Loading..." : "AI Auto-fill"}
                </button>
                <button
                  type="button"
                  onClick={handleTMDBFetch}
                  disabled={isTMDBFetching || !formData.title}
                  className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white px-5 rounded-lg font-bold text-sm transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 border border-blue-500/50"
                  title="Fetch details and high-quality images from TMDB"
                >
                  {isTMDBFetching ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Database className="w-5 h-5" />
                  )}
                  {isTMDBFetching ? "Loading..." : "TMDB Auto-fetch"}
                </button>
              </div>
            </div>

            <div className="flex flex-col">
              <label className={labelClass}>Type *</label>
              <div className="relative">
                <select
                  name="type"
                  value={formData.type}
                  onChange={handleChange}
                  className={`${inputClass} appearance-none pr-10`}
                  required
                  disabled={!!initialData}
                >
                  <option value="MOVIE">Movie</option>
                  <option value="TV">TV Series</option>
                </select>
                <ChevronDown className="w-5 h-5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="flex flex-col">
              <label className={labelClass}>
                Thumbnail Image URL * (Portrait)
              </label>
              <div className="relative flex items-center">
                <input
                  type="text"
                  name="imageUrl"
                  value={formData.imageUrl}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="https://..."
                  required
                />
                <label className={`absolute right-2 bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded cursor-pointer text-xs font-bold transition-colors ${uploadingImage === "imageUrl" ? "opacity-50 pointer-events-none" : ""}`}>
                  {uploadingImage === "imageUrl" ? <Loader2 className="w-4 h-4 animate-spin inline mr-1" /> : null}
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload(e, "imageUrl")}
                    disabled={!!uploadingImage}
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-col">
              <label className={labelClass}>Banner Image URL (Landscape)</label>
              <div className="relative flex items-center">
                <input
                  type="text"
                  name="bannerUrl"
                  value={formData.bannerUrl}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="https://..."
                />
                <label className={`absolute right-2 bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded cursor-pointer text-xs font-bold transition-colors ${uploadingImage === "bannerUrl" ? "opacity-50 pointer-events-none" : ""}`}>
                  {uploadingImage === "bannerUrl" ? <Loader2 className="w-4 h-4 animate-spin inline mr-1" /> : null}
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload(e, "bannerUrl")}
                    disabled={!!uploadingImage}
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-col md:col-span-2">
              <label className={labelClass}>Trailer Video URL (YouTube)</label>
              <div className="relative flex items-center">
                <input
                  type="text"
                  name="trailerUrl"
                  value={formData.trailerUrl}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="https://youtube.com/watch?v=..."
                />
              </div>
            </div>

            <div className="flex flex-col">
              <label className={labelClass}>Year</label>
              <div className="relative">
                <select
                  name="year"
                  value={formData.year}
                  onChange={handleChange}
                  className={`${inputClass} appearance-none pr-10`}
                >
                  <option value="">Select Year...</option>
                  {Array.from(
                    { length: 50 },
                    (_, i) => new Date().getFullYear() - i,
                  ).map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-5 h-5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="flex flex-col">
              <label className={labelClass}>Rating (IMDb)</label>
              <div className="relative">
                <select
                  name="rating"
                  value={formData.rating}
                  onChange={handleChange}
                  className={`${inputClass} appearance-none pr-10`}
                >
                  <option value="">Select Rating...</option>
                  {Array.from({ length: 91 }, (_, i) =>
                    (10 - i * 0.1).toFixed(1),
                  ).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-5 h-5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="flex flex-col md:col-span-2">
              <label className={labelClass}>Genres (Up to 3)</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[0, 1, 2].map((idx) => (
                  <div key={idx} className="relative">
                    <select
                      value={formData.genres[idx] || ""}
                      onChange={(e) => handleGenreChange(idx, e.target.value)}
                      className={`${inputClass} appearance-none pr-10`}
                    >
                      <option value="">{idx === 0 ? "Select Primary Genre..." : "Select Genre..."}</option>
                      {[
                        "Action",
                        "Adventure",
                        "Animation",
                        "Comedy",
                        "Crime",
                        "Documentary",
                        "Drama",
                        "Family",
                        "Fantasy",
                        "History",
                        "Horror",
                        "Music",
                        "Mystery",
                        "Romance",
                        "Sci-Fi",
                        "Thriller",
                        "War",
                        "Western",
                      ].map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-5 h-5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col">
              <label className={labelClass}>Quality</label>
              <div className="relative">
                <select
                  name="quality"
                  value={formData.quality}
                  onChange={handleChange}
                  className={`${inputClass} appearance-none pr-10`}
                >
                  <option value="HD">HD</option>
                  <option value="CAM">CAM</option>
                  <option value="4K">4K</option>
                </select>
                <ChevronDown className="w-5 h-5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="flex flex-col">
              <label className={labelClass}>Country</label>
              <div className="relative">
                <select
                  name="country"
                  value={formData.country}
                  onChange={handleChange}
                  className={`${inputClass} appearance-none pr-10`}
                >
                  <option value="">Select Country...</option>
                  {[
                    "USA",
                    "UK",
                    "Canada",
                    "Australia",
                    "Japan",
                    "South Korea",
                    "India",
                    "France",
                    "Germany",
                    "Spain",
                    "Italy",
                    "China",
                    "Brazil",
                    "Mexico",
                    "Other",
                  ].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-5 h-5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="flex flex-col">
              <label className={labelClass}>Network</label>
              <div className="relative">
                <select
                  name="network"
                  value={formData.network}
                  onChange={handleChange}
                  className={`${inputClass} appearance-none pr-10`}
                >
                  <option value="">Select Network...</option>
                  {[
                    "Netflix",
                    "HBO",
                    "Amazon Prime",
                    "Hulu",
                    "Disney+",
                    "Apple TV+",
                    "AMC",
                    "BBC",
                    "Paramount+",
                    "Peacock",
                    "Showtime",
                    "Starz",
                    "The CW",
                    "Other",
                  ].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-5 h-5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="flex flex-col">
              <label className={labelClass}>Language</label>
              <div className="relative">
                <select
                  name="language"
                  value={formData.language}
                  onChange={handleChange}
                  className={`${inputClass} appearance-none pr-10`}
                >
                  <option value="">Select Language...</option>
                  {[
                    "English",
                    "Hindi",
                    "Korean",
                    "Chinese",
                    "Japanese",
                    "Thai",
                    "Telugu",
                    "Tamil",
                    "Kannada",
                    "Malayalam",
                    "Sinhala",
                    "Other",
                  ].map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-5 h-5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="flex flex-col md:col-span-2">
              <label className={labelClass}>
                Duration (e.g. 2h 30m / 120 min)
              </label>
              <input
                type="text"
                name="duration"
                value={formData.duration}
                onChange={handleChange}
                className={inputClass}
                placeholder="e.g. 1h 45m"
              />
            </div>

            <div className="flex flex-col md:col-span-2">
              <label className={labelClass}>Cast (Comma Separated)</label>
              <input
                type="text"
                name="castString"
                value={formData.castString}
                onChange={handleChange}
                className={inputClass}
                placeholder="e.g. Leonardo DiCaprio, Joseph Gordon-Levitt"
              />
            </div>

            <div className="flex flex-col md:col-span-2">
              <label className={labelClass}>Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                className={`${inputClass} min-h-[120px] resize-y`}
                placeholder="Movie or TV Show description..."
              />
            </div>

            <div className="flex flex-col md:col-span-2 p-6 bg-gradient-to-br from-blue-900/40 to-purple-900/40 border border-blue-500/20 rounded-xl space-y-6 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                <Sparkles className="w-32 h-32 text-blue-400" />
              </div>
              
              <div className="flex justify-between items-start md:items-center flex-col md:flex-row gap-4 relative z-10 w-full">
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-white flex items-center gap-2">
                    <Search className="w-5 h-5 text-blue-400" />
                    Advanced SEO Configuration
                  </h3>
                  <p className="text-slate-400 text-sm mt-1">Optimize metadata to rank #1 on Google.</p>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
                  <input
                    type="text"
                    value={targetKeyword}
                    onChange={(e) => setTargetKeyword(e.target.value)}
                    placeholder={`e.g. where to watch ${formData.title || 'movie'} free`}
                    className="bg-[#111111] border border-blue-500/30 rounded-lg text-white px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 min-w-[250px]"
                  />
                  <button
                    type="button"
                    onClick={handleSEOGenerate}
                    disabled={isGeneratingSEO || !formData.title}
                    className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white px-6 py-2.5 rounded-lg font-bold text-sm transition-all shadow-[0_0_20px_rgba(79,70,229,0.3)] hover:shadow-[0_0_25px_rgba(79,70,229,0.5)] flex items-center justify-center gap-2 transform hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
                  >
                    {isGeneratingSEO ? <Loader className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    {isGeneratingSEO ? "Generating AI SEO..." : "Generate SEO"}
                  </button>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-blue-300 uppercase tracking-widest mb-2 block flex items-center gap-1.5"><Globe className="w-3.5 h-3.5" /> SEO Title</label>
                  <input
                    type="text"
                    name="seoTitle"
                    value={formData.seoTitle}
                    onChange={handleChange}
                    className="w-full bg-[#111111] border border-blue-500/30 rounded-lg text-white px-4 py-3 text-sm focus:outline-none focus:border-blue-500 focus:bg-[#1a1a1a] transition-colors"
                    placeholder="e.g. Watch Inception (2010) Full Movie Online Free"
                  />
                  <div className="mt-1 flex justify-end">
                    <span className={`text-xs ${formData.seoTitle?.length > 60 ? 'text-red-400' : 'text-slate-500'}`}>
                      {formData.seoTitle?.length || 0} / 60 chars optimal
                    </span>
                  </div>
                </div>
                
                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-blue-300 uppercase tracking-widest mb-2 block flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" /> Meta Description</label>
                  <textarea
                    name="metaDescription"
                    value={formData.metaDescription}
                    onChange={handleChange}
                    className="w-full bg-[#111111] border border-blue-500/30 rounded-lg text-white px-4 py-3 text-sm focus:outline-none focus:border-blue-500 focus:bg-[#1a1a1a] transition-colors min-h-[80px]"
                    placeholder="Persuasive description including secondary keywords..."
                  />
                  <div className="mt-1 flex justify-end">
                    <span className={`text-xs ${formData.metaDescription?.length > 160 ? 'text-red-400' : 'text-slate-500'}`}>
                      {formData.metaDescription?.length || 0} / 160 chars optimal
                    </span>
                  </div>
                </div>
                
                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-blue-300 uppercase tracking-widest mb-2 block flex items-center gap-1.5"><Tag className="w-3.5 h-3.5" /> Keywords (Comma Separated)</label>
                  <input
                    type="text"
                    name="keywordsString"
                    value={formData.keywordsString}
                    onChange={handleChange}
                    className="w-full bg-[#111111] border border-blue-500/30 rounded-lg text-white px-4 py-3 text-sm focus:outline-none focus:border-blue-500 focus:bg-[#1a1a1a] transition-colors"
                    placeholder="watch free, 1080p hd, streaming..."
                  />
                </div>
                
                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-blue-300 uppercase tracking-widest mb-2 block flex items-center gap-1.5"><AlignLeft className="w-3.5 h-3.5" /> Article Body / Synopsis (SEO Markdown)</label>
                  <textarea
                    name="articleBody"
                    value={formData.articleBody}
                    onChange={handleChange}
                    className="w-full bg-[#111111] border border-purple-500/30 rounded-lg text-white px-4 py-3 text-sm focus:outline-none focus:border-purple-500 focus:bg-[#111111] transition-colors min-h-[250px] font-mono"
                    placeholder="Detailed Markdown content designed to rank highly..."
                  />
                </div>

                <div className="md:col-span-2">
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-bold text-purple-300 uppercase tracking-widest flex items-center gap-1.5"><Code className="w-3.5 h-3.5" /> Schema Markup (JSON-LD)</label>
                    <button
                      type="button"
                      onClick={handleSchemaGenerate}
                      disabled={isGeneratingSchema || !formData.title}
                      className="text-purple-400 hover:text-purple-300 text-xs font-bold transition-colors flex items-center gap-1.5 bg-purple-500/10 hover:bg-purple-500/20 px-3 py-1.5 rounded"
                    >
                      {isGeneratingSchema ? <Loader className="w-3 h-3 animate-spin" /> : <Bot className="w-3 h-3" />}
                      {isGeneratingSchema ? "Generating..." : "Auto-Generate Schema Only"}
                    </button>
                  </div>
                  <textarea
                    name="schemaMarkup"
                    value={formData.schemaMarkup}
                    onChange={handleChange}
                    className="w-full bg-[#111111] border border-purple-500/30 rounded-lg text-green-400 px-4 py-3 text-xs focus:outline-none focus:border-purple-500 focus:bg-[#111111] transition-colors min-h-[200px] font-mono leading-relaxed"
                    spellCheck={false}
                    placeholder={`{ "@context": "https://schema.org", ... }`}
                  />
                </div>
              </div>
            </div>

            {formData.type === "MOVIE" && (
              <div className="flex flex-col md:col-span-2 p-6 bg-white/5 border border-white/10 rounded-xl space-y-4">
                <div>
                  <label className={labelClass}>Main Video URL (Movie Only)</label>
                  <textarea
                    name="videoUrl"
                    value={formData.videoUrl}
                    onChange={handleChange}
                    className={`${inputClass} min-h-[40px]`}
                    placeholder="https://..."
                  />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Player 2 URL</label>
                    <input
                      type="text"
                      value={formData.players.player2}
                      onChange={(e) => handlePlayerChange('player2', e.target.value)}
                      className={inputClass}
                      placeholder="https://..."
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Player 3 URL</label>
                    <input
                      type="text"
                      value={formData.players.player3}
                      onChange={(e) => handlePlayerChange('player3', e.target.value)}
                      className={inputClass}
                      placeholder="https://..."
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Player 4 URL</label>
                    <input
                      type="text"
                      value={formData.players.player4}
                      onChange={(e) => handlePlayerChange('player4', e.target.value)}
                      className={inputClass}
                      placeholder="https://..."
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-white/10">
                  <div>
                    <label className={labelClass}>Telegram Download URL</label>
                    <input
                      type="text"
                      value={formData.downloads.telegram}
                      onChange={(e) => handleDownloadChange('telegram', e.target.value)}
                      className={inputClass}
                      placeholder="https://t.me/..."
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Direct Download URL</label>
                    <input
                      type="text"
                      value={formData.downloads.direct}
                      onChange={(e) => handleDownloadChange('direct', e.target.value)}
                      className={inputClass}
                      placeholder="https://..."
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Torrent File URL</label>
                    <input
                      type="text"
                      value={formData.downloads.torrent}
                      onChange={(e) => handleDownloadChange('torrent', e.target.value)}
                      className={inputClass}
                      placeholder="magnet:?xt=..."
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>
                    Subtitle URL (.vtt / .srt)
                  </label>
                  <div className="relative flex items-center">
                    <textarea
                      name="subtitleUrl"
                      value={formData.subtitleUrl}
                      onChange={handleChange}
                      className={`${inputClass} min-h-[80px] pr-24`}
                      placeholder="https://..."
                    />
                    <label
                      className={`absolute right-2 top-2 bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded cursor-pointer text-xs font-bold transition-colors ${uploadingSubtitleFor === 'movie' ? "opacity-50 pointer-events-none" : ""}`}
                    >
                      {uploadingSubtitleFor === 'movie' ? (
                        <Loader2 className="w-4 h-4 animate-spin inline mr-1" />
                      ) : null}
                      Upload
                      <input
                        type="file"
                        accept=".srt,.vtt"
                        className="hidden"
                        onChange={(e) =>
                          handleSubtitleUpload(e, (compressedText) =>
                            setFormData((prev) => ({
                              ...prev,
                              subtitle_vtt: compressedText,
                              subtitleUrl: "",
                            })),
                            'movie'
                          )
                        }
                        disabled={uploadingSubtitleFor === 'movie'}
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          {formData.type === "TV" && (
            <div className="mt-8 border-t border-white/10 pt-8">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h4 className="text-xl font-bold text-white mb-1">
                    Seasons & Episodes
                  </h4>
                  <p className="text-sm text-gray-400">
                    Manage structure and video URLs for episodes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddSeason}
                  className="flex items-center gap-2 font-bold bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-full transition"
                >
                  <Plus className="w-4 h-4" />
                  ADD SEASON
                </button>
              </div>

              <div className="flex flex-col gap-8">
                {seasons.map((season, sIdx) => (
                  <div
                    key={sIdx}
                    className="bg-gray-900/50 border border-white/5 rounded-xl p-6 shadow-lg"
                  >
                    <div className="flex items-center justify-between mb-6 border-b border-white/5 pb-4">
                      <h5 className="text-lg font-bold text-white">
                        Season {season.seasonNumber}
                      </h5>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleAddEpisode(sIdx)}
                          className="flex items-center gap-2 text-xs font-bold bg-[#222222]/20 text-red-400 hover:bg-[#222222]/30 px-3 py-1.5 rounded-full transition"
                        >
                          <Plus className="w-3 h-3" />
                          ADD EPISODE
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveSeason(sIdx)}
                          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-[#222222]/10 rounded-full transition-colors"
                          title="Remove Season"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {season.episodes.length > 0 ? (
                      <div className="flex flex-col gap-4">
                        {season.episodes.map((ep, eIdx) => (
                          <div
                            key={eIdx}
                            className="flex flex-col md:flex-row gap-4 items-start md:items-center bg-white/5 p-4 rounded-lg border border-white/5"
                          >
                            <div className="w-12 shrink-0 text-sm font-bold text-gray-500">
                              E{ep.episodeNumber}
                            </div>
                            <div className="flex-grow grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
                              <input
                                type="text"
                                value={ep.title}
                                onChange={(e) =>
                                  handleEpisodeChange(
                                    sIdx,
                                    eIdx,
                                    "title",
                                    e.target.value,
                                  )
                                }
                                className={inputClass}
                                placeholder="Episode Title"
                              />
                              <input
                                type="text"
                                value={ep.releaseDate || ""}
                                onChange={(e) =>
                                  handleEpisodeChange(
                                    sIdx,
                                    eIdx,
                                    "releaseDate",
                                    e.target.value,
                                  )
                                }
                                className={inputClass}
                                placeholder="Release Date"
                              />
                              <input
                                type="text"
                                value={ep.videoUrl || ""}
                                onChange={(e) =>
                                  handleEpisodeChange(
                                    sIdx,
                                    eIdx,
                                    "videoUrl",
                                    e.target.value,
                                  )
                                }
                                className={inputClass}
                                placeholder="Video URL"
                              />
                              <div className="relative flex items-center justify-between col-span-full md:col-span-1 lg:col-span-1">
                                <div className="relative flex-grow flex items-center">
                                  <input
                                    type="text"
                                    value={ep.subtitleUrl || ""}
                                    onChange={(e) =>
                                      handleEpisodeChange(
                                        sIdx,
                                        eIdx,
                                        "subtitleUrl",
                                        e.target.value,
                                      )
                                    }
                                    className={`${inputClass} pr-20`}
                                    placeholder="Subtitle URL"
                                  />
                                  <label
                                    className={`absolute right-2 bg-white/10 hover:bg-white/20 text-white px-2 py-1 rounded cursor-pointer text-[10px] uppercase font-bold transition-colors ${uploadingSubtitleFor === `${sIdx}-${eIdx}` ? "opacity-50 pointer-events-none" : ""}`}
                                  >
                                    {uploadingSubtitleFor === `${sIdx}-${eIdx}` ? (
                                      <Loader2 className="w-3 h-3 animate-spin inline mr-1" />
                                    ) : null}
                                    Upload
                                    <input
                                      type="file"
                                      accept=".srt,.vtt"
                                      className="hidden"
                                      onChange={(e) =>
                                        handleSubtitleUpload(e, (compressedText) => {
                                          handleEpisodeChange(
                                            sIdx,
                                            eIdx,
                                            "subtitleUrl",
                                            "",
                                          );
                                          handleEpisodeChange(
                                            sIdx,
                                            eIdx,
                                            "subtitle_vtt",
                                            compressedText,
                                          );
                                        }, `${sIdx}-${eIdx}`)
                                      }
                                      disabled={uploadingSubtitleFor === `${sIdx}-${eIdx}`}
                                    />
                                  </label>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveEpisode(sIdx, eIdx)}
                                  className="ml-4 shrink-0 p-2 text-gray-500 hover:text-red-600 hover:bg-[#222222]/10 rounded-md transition-colors"
                                  title="Remove Episode"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                              
                              {/* Players & Downloads for Episode */}
                              <div className="col-span-full grid grid-cols-1 md:grid-cols-4 gap-2 mt-2 pt-2 border-t border-white/5">
                                <input
                                  type="text"
                                  value={ep.players?.player2 || ""}
                                  onChange={(e) => handleEpisodeNestedChange(sIdx, eIdx, "players", "player2", e.target.value)}
                                  className={`${inputClass} text-xs py-2`}
                                  placeholder="Player 2 URL"
                                />
                                <input
                                  type="text"
                                  value={ep.players?.player3 || ""}
                                  onChange={(e) => handleEpisodeNestedChange(sIdx, eIdx, "players", "player3", e.target.value)}
                                  className={`${inputClass} text-xs py-2`}
                                  placeholder="Player 3 URL"
                                />
                                <input
                                  type="text"
                                  value={ep.players?.player4 || ""}
                                  onChange={(e) => handleEpisodeNestedChange(sIdx, eIdx, "players", "player4", e.target.value)}
                                  className={`${inputClass} text-xs py-2`}
                                  placeholder="Player 4 URL"
                                />
                                <input
                                  type="text"
                                  value={ep.downloads?.telegram || ""}
                                  onChange={(e) => handleEpisodeNestedChange(sIdx, eIdx, "downloads", "telegram", e.target.value)}
                                  className={`${inputClass} text-xs py-2`}
                                  placeholder="Telegram URL"
                                />
                                <input
                                  type="text"
                                  value={ep.downloads?.direct || ""}
                                  onChange={(e) => handleEpisodeNestedChange(sIdx, eIdx, "downloads", "direct", e.target.value)}
                                  className={`${inputClass} text-xs py-2`}
                                  placeholder="Direct URL"
                                />
                                <input
                                  type="text"
                                  value={ep.downloads?.torrent || ""}
                                  onChange={(e) => handleEpisodeNestedChange(sIdx, eIdx, "downloads", "torrent", e.target.value)}
                                  className={`${inputClass} text-xs py-2 md:col-span-2`}
                                  placeholder="Torrent URL"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-sm text-gray-500 italic p-4 text-center border border-dashed border-white/10 rounded-lg">
                        No episodes added to this season yet.
                      </div>
                    )}
                  </div>
                ))}
                {seasons.length === 0 && (
                  <div className="text-center p-8 text-gray-500 font-medium">
                    No seasons created yet. Click "Add Season" to start.
                  </div>
                )}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
