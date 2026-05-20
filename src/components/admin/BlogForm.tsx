import React, { useState } from "react";
import { BlogPost, MediaItem } from "../../types";
import { Save, X, Sparkles, Loader, Search } from "lucide-react";
import { doc, setDoc, addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "../../firebase";
import toast from "react-hot-toast";
import { callGeminiApi } from "./MediaForm";

interface BlogFormProps {
  initialData: BlogPost | null;
  onClose: () => void;
  mediaItems: MediaItem[];
}

export default function BlogForm({ initialData, onClose, mediaItems }: BlogFormProps) {
  const [formData, setFormData] = useState<Partial<BlogPost>>(
    initialData || {
      title: "",
      slug: "",
      content: "",
      excerpt: "",
      imageUrl: "",
      author: "Admin",
      status: "Draft",
      seoTitle: "",
      metaDescription: "",
      keywords: [],
      relatedMediaIds: [],
    }
  );

  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [targetKeyword, setTargetKeyword] = useState("");

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSlugify = () => {
    if (formData.title) {
      setFormData(prev => ({
        ...prev,
        slug: prev.title!.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')
      }));
    }
  };

  const handleToggleMedia = (id: string) => {
    setFormData(prev => {
      const current = prev.relatedMediaIds || [];
      if (current.includes(id)) {
        return { ...prev, relatedMediaIds: current.filter(x => x !== id) };
      } else {
        return { ...prev, relatedMediaIds: [...current, id] };
      }
    });
  };

  const handleGenerateContent = async () => {
    if (!targetKeyword.trim()) {
      toast.error("Please enter a Target Keyword to generate content.");
      return;
    }
    
    setIsGenerating(true);
    try {
      const selectedMediaStr = formData.relatedMediaIds?.length 
        ? mediaItems.filter(m => formData.relatedMediaIds!.includes(m.id)).map(m => m.title).join(", ")
        : "popular movies and shows";

      const prompt = `I need an engaging, SEO-optimized blog post for a movie/TV streaming website entirely written by a human expert.

Topic target keyword: "${targetKeyword}"
Related Media to feature/link: ${selectedMediaStr}
Author context: Expert entertainment blogger.

Please generate the content matching the requested JSON schema. Follow this structure:
1. title: A captivating title using the keyword.
2. excerpt: A short, compelling paragraph summarizing the post (1-2 sentences).
3. seoTitle: SEO-optimized title tag (max 60 chars).
4. metaDescription: Persuasive meta description (max 150 chars).
5. keywords: 5-10 related keywords.
6. content: The main blog content in Markdown format. Use H2/H3 tags. Write naturally, organically weaving in the keyword and related media. Make it engaging, informative, and authoritative but conversational. Must be at least 800 words. IMPORTANT: Use the literal string \`[NEWLINE]\` for paragraph breaks instead of standard newlines.`;

      const textResult = await callGeminiApi(prompt, {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          excerpt: { type: "STRING" },
          seoTitle: { type: "STRING" },
          metaDescription: { type: "STRING" },
          keywords: { type: "ARRAY", items: { type: "STRING" } },
          content: { type: "STRING" }
        }
      });

      if (textResult) {
        const result = JSON.parse(textResult);
        let cleanContent = result.content;
        if (typeof cleanContent === 'string') {
          cleanContent = cleanContent.replace(/\[NEWLINE\]/g, '\n\n');
        }

        setFormData(prev => ({
          ...prev,
          title: result.title || prev.title,
          excerpt: result.excerpt || prev.excerpt,
          seoTitle: result.seoTitle || prev.seoTitle,
          metaDescription: result.metaDescription || prev.metaDescription,
          keywords: [targetKeyword, ...(result.keywords || prev.keywords || [])].filter((v, i, a) => a.indexOf(v) === i),
          content: cleanContent || prev.content,
          imageUrl: `https://image.pollinations.ai/prompt/${encodeURIComponent(targetKeyword + ' movie cinematic')}?width=1200&height=630&nologo=true`
        }));
        
        if (result.title) {
           setFormData(prev => ({
             ...prev,
             slug: result.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')
           }));
        }
        
        toast.success("Blog content generated via AI!");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate content");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.slug) {
      toast.error("Title and slug are required");
      return;
    }

    setIsSaving(true);
    try {
      const dataToSave: any = {
        ...formData,
        updatedAt: serverTimestamp(),
      };
      
      if (!initialData?.createdAt) {
        dataToSave.createdAt = serverTimestamp();
      }

      // Remove undefined values and id
      delete dataToSave.id;
      Object.keys(dataToSave).forEach(key => {
        if (dataToSave[key] === undefined) {
          delete dataToSave[key];
        }
      });

      if (initialData?.id) {
        await setDoc(doc(db, "blogs", initialData.id), dataToSave, { merge: true });
        toast.success("Blog post updated successfully");
      } else {
        await addDoc(collection(db, "blogs"), dataToSave);
        toast.success("Blog post created successfully");
      }
      onClose();
    } catch (error) {
      console.error(error);
      toast.error("Failed to save blog post");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-[#111111] p-6 rounded-2xl border border-[#2a2a2a]">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-white">
          {initialData ? "Edit Blog Post" : "Add New Blog Post"}
        </h2>
        <button onClick={onClose} className="text-gray-400 hover:text-white transition">
          <X className="w-6 h-6" />
        </button>
      </div>

      <div className="bg-blue-900/20 border border-blue-500/30 rounded-xl p-6 mb-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-6 opacity-10 pointer-events-none">
          <Sparkles className="w-32 h-32 text-blue-400" />
        </div>
        
        <div className="flex justify-between items-start md:items-center flex-col md:flex-row gap-4 relative z-10 mb-4">
          <div>
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <Search className="w-5 h-5 text-blue-400" />
              AI SEO Content Generator
            </h3>
            <p className="text-slate-400 text-sm mt-1">Generate a human-like SEO optimized article.</p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
            <input
              type="text"
              value={targetKeyword}
              onChange={(e) => setTargetKeyword(e.target.value)}
              placeholder="Target Keyword (e.g. best free streaming)"
              className="bg-[#111111] border border-blue-500/30 rounded-lg text-white px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 min-w-[250px]"
            />
            <button
              type="button"
              onClick={handleGenerateContent}
              disabled={isGenerating}
              className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white px-6 py-2.5 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {isGenerating ? <Loader className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {isGenerating ? "Generating..." : "Generate Post"}
            </button>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Title *</label>
            <input required type="text" name="title" value={formData.title || ""} onChange={handleChange} className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-white focus:outline-none focus:border-[#2a2a2a]" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Slug *</label>
            <div className="flex gap-2">
              <input required type="text" name="slug" value={formData.slug || ""} onChange={handleChange} className="flex-grow bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-white focus:outline-none focus:border-[#2a2a2a]" />
              <button type="button" onClick={handleSlugify} className="bg-[#222222] hover:bg-[#444] text-white px-3 py-2 rounded-lg text-sm">Auto</button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Author</label>
            <input type="text" name="author" value={formData.author || ""} onChange={handleChange} className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-white focus:outline-none focus:border-[#2a2a2a]" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Status</label>
            <select name="status" value={formData.status || "Draft"} onChange={handleChange} className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-white focus:outline-none focus:border-[#2a2a2a]">
              <option value="Draft">Draft</option>
              <option value="Published">Published</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-400 mb-1">Featured Image URL</label>
            <input type="text" name="imageUrl" value={formData.imageUrl || ""} onChange={handleChange} className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-white focus:outline-none focus:border-[#2a2a2a]" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-400 mb-1">Excerpt</label>
            <textarea name="excerpt" value={formData.excerpt || ""} onChange={handleChange} rows={2} className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-white focus:outline-none focus:border-[#2a2a2a]"></textarea>
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-400 mb-1">Content (Markdown)</label>
            <textarea required name="content" value={formData.content || ""} onChange={handleChange} rows={15} className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-white font-mono text-sm focus:outline-none focus:border-[#2a2a2a]"></textarea>
          </div>
        </div>

        <div className="border-t border-[#2a2a2a] pt-6 mt-8">
          <h3 className="text-xl font-bold text-white mb-4">SEO Details</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
               <label className="block text-sm font-medium text-gray-400 mb-1">SEO Title</label>
               <input type="text" name="seoTitle" value={formData.seoTitle || ""} onChange={handleChange} className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-white focus:outline-none focus:border-[#2a2a2a]" />
            </div>
            <div>
               <label className="block text-sm font-medium text-gray-400 mb-1">Keywords (comma separated)</label>
               <input type="text" name="keywords" value={formData.keywords?.join(", ") || ""} onChange={(e) => setFormData({...formData, keywords: e.target.value.split(",").map(k=>k.trim()).filter(k=>k)})} className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-white focus:outline-none focus:border-[#2a2a2a]" />
            </div>
            <div className="md:col-span-2">
               <label className="block text-sm font-medium text-gray-400 mb-1">Meta Description</label>
               <textarea name="metaDescription" value={formData.metaDescription || ""} onChange={handleChange} rows={2} className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-white focus:outline-none focus:border-[#2a2a2a]"></textarea>
            </div>
          </div>
        </div>

        <div className="border-t border-[#2a2a2a] pt-6 mt-8">
          <h3 className="text-xl font-bold text-white mb-4">Link Related Media</h3>
          <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-4 max-h-64 overflow-y-auto">
            {mediaItems.length === 0 ? (
              <p className="text-gray-500 text-center">No media available to link.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {mediaItems.map(item => (
                   <label key={item.id} className="flex items-center gap-2 p-2 hover:bg-[#222222] rounded cursor-pointer">
                     <input
                       type="checkbox"
                       checked={(formData.relatedMediaIds || []).includes(item.id)}
                       onChange={() => handleToggleMedia(item.id)}
                       className="w-4 h-4 rounded bg-[#222222] border-[#444] text-red-600 focus:ring-red-500 focus:ring-offset-[#1a1a1a]"
                     />
                     <span className="text-sm text-gray-300 truncate">{item.title}</span>
                   </label>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-4 mt-8 pt-6 border-t border-[#2a2a2a]">
          <button type="button" onClick={onClose} className="px-6 py-2 rounded-lg font-medium text-gray-400 hover:text-white transition">Cancel</button>
          <button type="submit" disabled={isSaving} className="bg-red-600 hover:bg-red-500 text-white px-6 py-2 rounded-lg font-bold transition flex items-center gap-2">
            {isSaving ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {isSaving ? "Saving..." : initialData ? "Save Changes" : "Create Post"}
          </button>
        </div>
      </form>
    </div>
  );
}
