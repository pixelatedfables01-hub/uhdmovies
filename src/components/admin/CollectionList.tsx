'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { MediaCollection } from '../../types';
import { Layers, Plus, Search, Edit2, Trash2, ExternalLink, Sparkles, Film } from 'lucide-react';
import toast from 'react-hot-toast';
import { isOptimizableImageSrc, optimizeImageUrl } from '../../utils/image';

interface CollectionListProps {
  collections: MediaCollection[];
  onEdit: (collection: MediaCollection) => void;
  onAddNew: () => void;
  onDelete: (id: string) => Promise<void>;
}

export default function CollectionList({
  collections,
  onEdit,
  onAddNew,
  onDelete,
}: CollectionListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  const filtered = collections.filter(
    (c) =>
      c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.slug.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.category && c.category.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleDelete = async (id: string, title: string) => {
    if (window.confirm(`Are you sure you want to delete the collection "${title}"?`)) {
      setIsDeleting(id);
      try {
        await onDelete(id);
        toast.success(`Collection "${title}" deleted`);
      } catch (e: any) {
        toast.error('Failed to delete collection');
      } finally {
        setIsDeleting(null);
      }
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-[#18181b] p-4 rounded-2xl border border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-600/20 text-green-500 flex items-center justify-center font-bold">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Curated Collections ({collections.length})</h2>
            <p className="text-xs text-gray-400">Manage sagas, franchises, director showcases, and playlists</p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <input
              type="text"
              placeholder="Search collections..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#111111] border border-[#2a2a2a] text-white rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-green-500"
            />
            <Search className="w-4 h-4 text-gray-500 absolute left-3 top-2.5" />
          </div>

          <button
            onClick={onAddNew}
            className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-lg shadow-green-600/30 transition-all shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Collection
          </button>
        </div>
      </div>

      {/* Collections Table / Cards */}
      <div className="bg-[#18181b] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto scrollbar-hide">
          <table className="w-full text-left text-sm text-gray-300">
            <thead className="bg-[#111111] text-xs text-gray-400 uppercase tracking-wider border-b border-white/10">
              <tr>
                <th className="py-3 px-4">Cover</th>
                <th className="py-3 px-4">Title & Slug</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Items</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a2a2a]">
              {filtered.map((col) => (
                <tr key={col.id} className="hover:bg-white/5 transition-colors">
                  {/* Thumbnail */}
                  <td className="py-3 px-4">
                    <div className="relative w-16 h-10 rounded-lg overflow-hidden bg-[#222222] border border-white/10">
                      {isOptimizableImageSrc(optimizeImageUrl(col.backdropUrl || col.posterUrl, 'thumb')) && (
                        <Image
                          src={optimizeImageUrl(col.backdropUrl || col.posterUrl, 'thumb')}
                          alt={col.title}
                          fill
                          sizes="64px"
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="object-cover"
                        />
                      )}
                    </div>
                  </td>

                  {/* Title & Slug */}
                  <td className="py-3 px-4">
                    <div className="font-bold text-white">{col.title}</div>
                    <div className="text-xs text-gray-500 font-mono">/collections/{col.slug}</div>
                  </td>

                  {/* Category */}
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-1 bg-white/5 text-gray-300 text-xs font-semibold rounded-md border border-white/10">
                      {col.category || 'Curated'}
                    </span>
                  </td>

                  {/* Items Count */}
                  <td className="py-3 px-4">
                    <span className="flex items-center gap-1 text-xs font-bold text-gray-300">
                      <Film className="w-3.5 h-3.5 text-green-500" />
                      {col.itemIds?.length || 0} movies
                    </span>
                  </td>

                  {/* Status / Featured */}
                  <td className="py-3 px-4">
                    {col.featured ? (
                      <span className="px-2.5 py-1 bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs font-bold rounded-md inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        Featured
                      </span>
                    ) : (
                      <span className="text-xs text-gray-500">Standard</span>
                    )}
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <a
                        href={`/collections/${col.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-gray-300 hover:text-white transition-colors"
                        title="View Public Page"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                      <button
                        onClick={() => onEdit(col)}
                        className="p-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 transition-colors cursor-pointer"
                        title="Edit Collection"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(col.id, col.title)}
                        disabled={isDeleting === col.id}
                        className="p-1.5 rounded-lg bg-green-600/20 hover:bg-green-600/40 text-green-400 transition-colors cursor-pointer disabled:opacity-50"
                        title="Delete Collection"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-500">
                    <Layers className="w-10 h-10 mx-auto mb-2 opacity-50" />
                    No collections found. Click &quot;New Collection&quot; to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
