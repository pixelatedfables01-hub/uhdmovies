import React, { useState, useEffect } from 'react';
import SectionHeader from '../components/SectionHeader';
import { useMediaData, useBlogData, auth } from '../firebase';
import { MediaItem, BlogPost } from '../types';
import { LayoutDashboard, Film, Tv, Users, LogOut, ShieldAlert, Settings, FileText } from 'lucide-react';
import { Toaster } from 'react-hot-toast';

import DashboardOverview from '../components/admin/DashboardOverview';
import MediaList from '../components/admin/MediaList';
import MediaForm from '../components/admin/MediaForm';
import ReportList from '../components/admin/ReportList';
import AdminSettings from '../components/admin/AdminSettings';
import BlogList from '../components/admin/BlogList';
import BlogForm from '../components/admin/BlogForm';

type AdminTab = 'dashboard' | 'movies' | 'tv' | 'reports' | 'settings' | 'blog';

export default function AdminView() {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [addingType, setAddingType] = useState<'MOVIE' | 'TV'>('MOVIE');
  const [editingBlog, setEditingBlog] = useState<BlogPost | null>(null);
  const [isAddingBlog, setIsAddingBlog] = useState(false);
  
  const { data: media, loading, hasMore, loadMore, loadingMore } = useMediaData();
  const { data: blogs, loading: blogsLoading } = useBlogData();

  if (loading || blogsLoading) {
    return <div className="flex-grow flex items-center justify-center p-8 text-white font-bold text-xl">Loading Dashboard...</div>;
  }

  // Determine what main content to render based on state
  const renderContent = () => {
    if (editingBlog || isAddingBlog) {
      return (
        <BlogForm
          initialData={editingBlog}
          onClose={() => {
            setEditingBlog(null);
            setIsAddingBlog(false);
          }}
          mediaItems={media}
        />
      );
    }
    
    if (editingItem || isAdding) {
      return (
        <MediaForm 
          initialData={editingItem} 
          defaultType={addingType}
          onClose={() => {
            setEditingItem(null);
            setIsAdding(false);
          }} 
        />
      );
    }

    switch (activeTab) {
      case 'dashboard':
        return <DashboardOverview media={media} />;
      case 'movies':
        return (
          <>
            <MediaList 
              media={media} 
              typeFilter="MOVIE" 
              onEdit={(item) => setEditingItem(item)} 
              onAddNew={() => { setAddingType('MOVIE'); setIsAdding(true); }} 
            />
            {hasMore && loadMore && (
              <div className="mt-8 flex justify-center pb-8">
                <button onClick={loadMore} disabled={loadingMore} className="bg-[#1a1a1a] hover:bg-[#222222] border border-[#2a2a2a] text-white px-6 py-2 rounded-lg font-bold text-sm disabled:opacity-50">
                  {loadingMore ? "Loading..." : "Load More Database Results"}
                </button>
              </div>
            )}
          </>
        );
      case 'tv':
        return (
          <>
            <MediaList 
              media={media} 
              typeFilter="TV" 
              onEdit={(item) => setEditingItem(item)} 
              onAddNew={() => { setAddingType('TV'); setIsAdding(true); }} 
            />
            {hasMore && loadMore && (
              <div className="mt-8 flex justify-center pb-8">
                <button onClick={loadMore} disabled={loadingMore} className="bg-[#1a1a1a] hover:bg-[#222222] border border-[#2a2a2a] text-white px-6 py-2 rounded-lg font-bold text-sm disabled:opacity-50">
                  {loadingMore ? "Loading..." : "Load More Database Results"}
                </button>
              </div>
            )}
          </>
        );
      case 'blog':
        return <BlogList
                 blogs={blogs}
                 onEdit={(item) => setEditingBlog(item)}
                 onAddNew={() => setIsAddingBlog(true)}
               />;
      case 'reports':
        return <ReportList />;
      case 'settings':
        return <AdminSettings />;
      default:
        return <DashboardOverview media={media} />;
    }
  };

  const menuItems = [
    { id: 'dashboard' as AdminTab, label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'movies' as AdminTab, label: 'Movies', icon: <Film className="w-5 h-5" /> },
    { id: 'tv' as AdminTab, label: 'TV Shows', icon: <Tv className="w-5 h-5" /> },
    { id: 'blog' as AdminTab, label: 'Blog', icon: <FileText className="w-5 h-5" /> },
    { id: 'reports' as AdminTab, label: 'Reports', icon: <ShieldAlert className="w-5 h-5" /> },
    { id: 'settings' as AdminTab, label: 'Settings', icon: <Settings className="w-5 h-5" /> }
  ];

  return (
    <div className="flex-grow flex flex-col md:flex-row w-full bg-[#111111] min-h-[calc(100vh-80px)]">
      <Toaster position="top-right" toastOptions={{
        style: { background: '#2a2a2a', color: '#fff', border: '1px solid #444' }
      }} />
      
      {/* Sidebar */}
      <aside className="w-full md:w-64 shrink-0 bg-[#111111] border-r border-[#2a2a2a] p-4 flex flex-col pt-8">
        <div className="px-4 mb-8">
          <h2 className="text-red-600 font-black text-2xl tracking-tighter uppercase">Admin Panel</h2>
        </div>
        
        <nav className="flex flex-col gap-2 flex-grow">
          {menuItems.map(item => (
            <button
              key={item.id}
              onClick={() => { setActiveTab(item.id); setEditingItem(null); setIsAdding(false); setEditingBlog(null); setIsAddingBlog(false); }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${activeTab === item.id && !editingItem && !isAdding ? 'bg-[#222222]/10 text-red-600' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="flex-grow p-6 md:p-10 overflow-y-auto w-full max-w-[1600px] mx-auto">
        {renderContent()}
      </main>
    </div>
  );
}
