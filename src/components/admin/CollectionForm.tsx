'use client';

import React, { useState, useMemo } from 'react';
import Image from 'next/image';
import { MediaCollection, MediaItem } from '../../types';
import { X, Save, Search, Plus, Trash2, ArrowUp, ArrowDown, Film, Layers, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { isOptimizableImageSrc, optimizeImageUrl } from '../../utils/image';

interface CollectionFormProps {
  initialData?: MediaCollection | null;
  onClose: () => void;
  mediaItems: MediaItem[];
  onSave: (collection: Partial<MediaCollection> & { title: string }) => Promise<any>;
}

export default function CollectionForm({
  initialData,
  onClose,
  mediaItems = [],
  onSave,
}: CollectionFormProps) {
  const [title, setTitle] = useState(initialData?.title || '');
  const [slug, setSlug] = useState(initialData?.slug || '');
  const [category, setCategory] = useState(initialData?.category || 'Franchise');
  const [backdropUrl, setBackdropUrl] = useState(initialData?.backdropUrl || '');
  const [posterUrl, setPosterUrl] = useState(initialData?.posterUrl || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [featured, setFeatured] = useState(!!initialData?.featured);
  const [selectedIds, setSelectedIds] = useState<string[]>(initialData?.itemIds || []);
  const [mediaSearch, setMediaSearch] = useState('');
  const [saving, setSaving] = useState(false);

  // Auto-generate slug from title if creating new
  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!initialData) {
      setSlug(
        val
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
      );
    }
  };

  // Filter available media items for the picker
  const filteredAvailableMedia = useMemo(() => {
    const q = mediaSearch.trim().toLowerCase();
    return mediaItems.filter((m) => {
      const notSelected = !selectedIds.includes(m.id);
      const matchesSearch = !q || m.title.toLowerCase().includes(q) || (m.year && m.year.includes(q));
      return notSelected && matchesSearch;
    });
  }, [mediaItems, selectedIds, mediaSearch]);

  // Map selected IDs to actual media item objects
  const selectedMediaList = useMemo(() => {
    return selectedIds
      .map((id) => mediaItems.find((m) => m.id === id || m.slug === id))
      .filter(Boolean) as MediaItem[];
  }, [selectedIds, mediaItems]);

  const handleAddMedia = (id: string) => {
    if (!selectedIds.includes(id)) {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleRemoveMedia = (id: string) => {
    setSelectedIds(selectedIds.filter((item) => item !== id));
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const next = [...selectedIds];
    const temp = next[index - 1];
    next[index - 1] = next[index];
    next[index] = temp;
    setSelectedIds(next);
  };

  const handleMoveDown = (index: number) => {
    if (index >= selectedIds.length - 1) return;
    const next = [...selectedIds];
    const temp = next[index + 1];
    next[index + 1] = next[index];
    next[index] = temp;
    setSelectedIds(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Collection title is required');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        ...(initialData ? { id: initialData.id } : {}),
        title: title.trim(),
        slug: (slug.trim() || title.trim())
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, ''),
        category,
        backdropUrl: backdropUrl.trim(),
        posterUrl: posterUrl.trim(),
        description: description.trim(),
        featured,
        itemIds: selectedIds,
      });

      toast.success(initialData ? 'Collection updated successfully!' : 'Collection created successfully!');
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save collection');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-[#18181b] border border-white/10 rounded-2xl p-6 sm:p-8 max-w-5xl mx-auto shadow-2xl animate-in fade-in duration-200">
      <div className="flex items-center justify-between pb-6 mb-6 border-b border-[#2a2a2a]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-600/20 text-green-500 flex items-center justify-center font-bold">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">
              {initialData ? 'Edit Collection' : 'Create New Collection'}
            </h2>
            <p className="text-xs text-gray-400">
              Curate movie playlists, film sagas, and director anthologies
            </p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Metadata */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">
              Collection Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Marvel Cinematic Universe"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              className="w-full bg-[#111111] border border-[#2a2a2a] text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-green-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">
              Slug (URL Keyword)
            </label>
            <input
              type="text"
              placeholder="e.g. mcu-saga"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="w-full bg-[#111111] border border-[#2a2a2a] text-white rounded-xl px-4 py-2.5 text-sm font-mono focus:outline-none focus:border-green-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-[#111111] border border-[#2a2a2a] text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-green-500"
            >
              <option value="Franchise">Franchise / Movie Saga</option>
              <option value="Director Spotlight">Director Spotlight</option>
              <option value="Genre Essentials">Genre Essentials</option>
              <option value="Binge-Worthy">Binge-Worthy TV</option>
              <option value="Sci-Fi Universe">Sci-Fi Universe</option>
              <option value="Curated">Curated Top Picks</option>
            </select>
          </div>

          <div className="flex items-center pt-6">
            <label className="flex items-center gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="w-5 h-5 rounded text-green-600 focus:ring-green-500 bg-[#111111] border-[#2a2a2a]"
              />
              <div>
                <span className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  Feature on Collections Top Banner
                </span>
                <span className="text-xs text-gray-500 block">
                  Places this collection prominently at the top of the collections page
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Backdrop & Poster URLs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">
              Backdrop Image URL (16:9 Landscape)
            </label>
            <input
              type="url"
              placeholder="https://image.tmdb.org/t/p/original/... or Unsplash"
              value={backdropUrl}
              onChange={(e) => setBackdropUrl(e.target.value)}
              className="w-full bg-[#111111] border border-[#2a2a2a] text-white rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:border-green-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">
              Poster Image URL (Optional)
            </label>
            <input
              type="url"
              placeholder="https://image.tmdb.org/t/p/w500/..."
              value={posterUrl}
              onChange={(e) => setPosterUrl(e.target.value)}
              className="w-full bg-[#111111] border border-[#2a2a2a] text-white rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:border-green-500"
            />
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">
            Description
          </label>
          <textarea
            rows={3}
            placeholder="Describe what makes this film saga or playlist unique..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full bg-[#111111] border border-[#2a2a2a] text-white rounded-xl p-4 text-sm focus:outline-none focus:border-green-500 leading-relaxed"
          />
        </div>

        {/* Interactive Media Picker */}
        <div className="pt-4 border-t border-[#2a2a2a]">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Film className="w-4 h-4 text-green-500" />
                Select Movies & Series ({selectedIds.length} added)
              </h3>
              <p className="text-xs text-gray-400">
                Pick items from your library and arrange them in order (e.g. chronological release or storyline)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left: Available Library Items */}
            <div className="bg-[#111111] border border-[#2a2a2a] rounded-xl p-4 flex flex-col h-[340px]">
              <div className="relative mb-3">
                <input
                  type="text"
                  placeholder="Filter available movies..."
                  value={mediaSearch}
                  onChange={(e) => setMediaSearch(e.target.value)}
                  className="w-full bg-[#18181b] border border-[#2a2a2a] text-white rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-green-500"
                />
                <Search className="w-3.5 h-3.5 text-gray-500 absolute left-2.5 top-2" />
              </div>

              <div className="flex-1 overflow-y-auto space-y-1.5 custom-scrollbar pr-1">
                {filteredAvailableMedia.map((m) => (
                  <div
                    key={m.id}
                    onClick={() => handleAddMedia(m.id)}
                    className="flex items-center justify-between p-2 rounded-lg bg-[#18181b] hover:bg-[#222222] border border-white/5 cursor-pointer transition-colors group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative w-8 h-10 rounded overflow-hidden bg-[#222222] shrink-0">
                        {isOptimizableImageSrc(optimizeImageUrl(m.imageUrl, 'thumb')) && (
                          <Image
                            src={optimizeImageUrl(m.imageUrl, 'thumb')}
                            alt={m.title}
                            width={32}
                            height={40}
                            sizes="32px"
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="truncate">
                        <div className="text-xs font-semibold text-white truncate group-hover:text-green-400">
                          {m.title}
                        </div>
                        <div className="text-[10px] text-gray-400">
                          {m.type} • {m.year}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="p-1 rounded bg-green-600/20 text-green-400 group-hover:bg-green-600 group-hover:text-white transition-colors shrink-0 ml-2"
                      title="Add to collection"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {filteredAvailableMedia.length === 0 && (
                  <div className="py-8 text-center text-xs text-gray-500">
                    No available media matching filter.
                  </div>
                )}
              </div>
            </div>

            {/* Right: Selected Collection Tracklist */}
            <div className="bg-[#111111] border border-[#2a2a2a] rounded-xl p-4 flex flex-col h-[340px]">
              <div className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-3 flex items-center justify-between">
                <span>Collection Order ({selectedMediaList.length})</span>
                <span className="text-[10px] text-gray-500 normal-case">Use arrows to reorder</span>
              </div>

              <div className="flex-1 overflow-y-auto space-y-1.5 custom-scrollbar pr-1">
                {selectedMediaList.map((m, idx) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between p-2 rounded-lg bg-[#18181b] border border-white/5 group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xs font-mono font-bold text-green-500 w-5 text-center">
                        #{idx + 1}
                      </span>
                      <div className="relative w-8 h-10 rounded overflow-hidden bg-[#222222] shrink-0">
                        {isOptimizableImageSrc(optimizeImageUrl(m.imageUrl, 'thumb')) && (
                          <Image
                            src={optimizeImageUrl(m.imageUrl, 'thumb')}
                            alt={m.title}
                            width={32}
                            height={40}
                            sizes="32px"
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="truncate">
                        <div className="text-xs font-semibold text-white truncate">
                          {m.title}
                        </div>
                        <div className="text-[10px] text-gray-400">{m.year}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 ml-2">
                      <button
                        type="button"
                        onClick={() => handleMoveUp(idx)}
                        disabled={idx === 0}
                        className="p-1 text-gray-400 hover:text-white disabled:opacity-30 transition-colors"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveDown(idx)}
                        disabled={idx === selectedMediaList.length - 1}
                        className="p-1 text-gray-400 hover:text-white disabled:opacity-30 transition-colors"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveMedia(m.id)}
                        className="p-1 text-green-400 hover:text-green-300 hover:bg-green-950/40 rounded transition-colors"
                        title="Remove from collection"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {selectedMediaList.length === 0 && (
                  <div className="py-8 text-center text-xs text-gray-500">
                    No movies selected yet. Click items on the left to add them.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-6 border-t border-[#2a2a2a]">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-gray-300 text-xs font-bold transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-green-600 hover:bg-green-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-green-600/30 transition-all cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : initialData ? 'Update Collection' : 'Create Collection'}
          </button>
        </div>
      </form>
    </div>
  );
}
