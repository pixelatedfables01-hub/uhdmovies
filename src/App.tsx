/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CookieConsent from './components/CookieConsent';
import HomeView from './views/HomeView';
import DiscoverView from './views/DiscoverView';
import MoviesView from './views/MoviesView';
import TvSeriesView from './views/TvSeriesView';
import ChannelsView from './views/ChannelsView';
import WatchView from './views/WatchView';
import AdminView from './views/AdminView';
import MembershipView from './views/MembershipView';
import LoginModal from './components/LoginModal';
import { ViewState, MediaItem } from './types';
import { useMediaData, useAuth } from './firebase';
import toast, { Toaster } from 'react-hot-toast';

export default function App() {
  const [currentView, setCurrentView] = useState<ViewState>('home');
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [isLoginModalOpen, setLoginModalOpen] = useState(false);
  
  const { data: customMedia } = useMediaData();
  const { isAdmin, user, loading } = useAuth();

  const handleSelectMedia = (item: MediaItem) => {
    setSelectedMedia(item);
    setCurrentView('watch');
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [currentView]);

  // If unauthenticated or not an admin, don't let them stay on admin view
  useEffect(() => {
    if (currentView === 'admin' && !loading) {
      if (!isAdmin) {
        toast.error('Access Denied: You do not have permission to view the Admin Dashboard.');
        setCurrentView('home');
      }
    }
  }, [currentView, isAdmin, loading]);

  return (
    <div className="min-h-screen bg-[#111111] text-gray-200 flex flex-col font-sans selection:bg-red-700/50">
      <Toaster position="top-right" toastOptions={{
        style: { background: '#333', color: '#fff', border: '1px solid #444' }
      }} />
      <Navbar 
        currentView={currentView} 
        setCurrentView={setCurrentView} 
        onLoginClick={() => setLoginModalOpen(true)}
        onSelectMedia={handleSelectMedia}
        customMedia={customMedia}
        isAdmin={isAdmin}
        user={user}
      />
      
      <main className="flex-grow flex flex-col w-full">
        {currentView === 'home' && <HomeView setCurrentView={setCurrentView} onSelectMedia={handleSelectMedia} customMedia={customMedia} />}
        {currentView === 'discover' && <DiscoverView onSelectMedia={handleSelectMedia} customMedia={customMedia} />}
        {currentView === 'movies' && <MoviesView onSelectMedia={handleSelectMedia} customMedia={customMedia} />}
        {currentView === 'tv-series' && <TvSeriesView onSelectMedia={handleSelectMedia} customMedia={customMedia} />}
        {currentView === 'channels' && <ChannelsView />}
        {currentView === 'admin' && <AdminView />}
        {currentView === 'membership' && <MembershipView />}
        {currentView === 'watch' && selectedMedia && <WatchView item={selectedMedia} onBack={() => setCurrentView('home')} />}
      </main>

      <Footer />
      
      <CookieConsent />

      {isLoginModalOpen && <LoginModal onClose={() => setLoginModalOpen(false)} />}
    </div>
  );
}
