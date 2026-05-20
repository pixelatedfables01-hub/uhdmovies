import React, { useState } from "react";
import { BlogPost } from "../../types";
import { Edit2, Trash2, Search, Plus } from "lucide-react";
import { deleteDoc, doc } from "firebase/firestore";
import { db } from "../../firebase";
import toast from "react-hot-toast";

interface BlogListProps {
  blogs: BlogPost[];
  onEdit: (item: BlogPost) => void;
  onAddNew: () => void;
}

export default function BlogList({ blogs, onEdit, onAddNew }: BlogListProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "Published" | "Draft">("ALL");

  const filteredBlogs = blogs.filter((b) => {
    if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
    if (search && !b.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const handleDelete = async (id: string, title: string) => {
    if (window.confirm(`Are you sure you want to delete "${title}"?`)) {
      try {
        await deleteDoc(doc(db, "blogs", id));
        toast.success("Blog post deleted successfully");
      } catch (error) {
        toast.error("Error deleting blog post");
      }
    }
  };

  const formatDate = (timestamp?: any) => {
    if (!timestamp) return "-";
    try {
      const date = typeof timestamp.toDate === 'function' ? timestamp.toDate() : new Date(timestamp);
      return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
    } catch {
      return "-";
    }
  };

  return (
    <div className="bg-[#111111] p-6 rounded-2xl border border-[#2a2a2a]">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <h2 className="text-xl font-bold text-white">Manage Blog Posts</h2>
        
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
            <input
              type="text"
              placeholder="Search blogs..."
              className="w-full sm:w-64 bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg pl-10 pr-4 py-2 text-white focus:outline-none focus:border-[#2a2a2a]"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          
          <select 
            className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-white focus:outline-none focus:border-[#2a2a2a]"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
          >
            <option value="ALL">All Status</option>
            <option value="Published">Published</option>
            <option value="Draft">Draft</option>
          </select>
          
          <button
            onClick={onAddNew}
            className="bg-red-600 hover:bg-red-500 text-white px-4 py-2 rounded-lg font-medium transition flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add New Post
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="text-gray-400 border-b border-[#2a2a2a]">
              <th className="pb-3 font-medium">Title</th>
              <th className="pb-3 font-medium">Author</th>
              <th className="pb-3 font-medium">Status</th>
              <th className="pb-3 font-medium">Date</th>
              <th className="pb-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredBlogs.map((blog) => (
              <tr key={blog.id} className="border-b border-[#2a2a2a] hover:bg-[#1a1a1a] transition">
                <td className="py-4 pr-4">
                  <div className="flex items-center gap-3">
                    {blog.imageUrl ? (
                      <img src={blog.imageUrl} alt={blog.title} className="w-16 h-10 object-cover rounded" />
                    ) : (
                      <div className="w-16 h-10 bg-[#222222] rounded flex items-center justify-center text-xs text-gray-500">No Img</div>
                    )}
                    <div>
                      <div className="font-medium text-white line-clamp-1">{blog.title}</div>
                      <div className="text-xs text-gray-500 max-w-xs truncate">{blog.slug}</div>
                    </div>
                  </div>
                </td>
                <td className="py-4 text-gray-400">{blog.author}</td>
                <td className="py-4">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${blog.status === 'Published' ? 'bg-green-900/50 text-green-400' : 'bg-yellow-900/50 text-yellow-400'}`}>
                    {blog.status}
                  </span>
                </td>
                <td className="py-4 text-gray-400 text-sm whitespace-nowrap">{formatDate(blog.createdAt)}</td>
                <td className="py-4 text-right">
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => onEdit(blog)}
                      className="p-2 bg-blue-600/20 text-blue-400 rounded-lg hover:bg-blue-600 hover:text-white transition"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(blog.id, blog.title)}
                      className="p-2 bg-[#222222]/20 text-red-600 rounded-lg hover:bg-[#222222] hover:text-white transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filteredBlogs.length === 0 && (
              <tr>
                <td colSpan={5} className="p-12 text-center text-gray-500 font-medium">
                  No blog posts found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
