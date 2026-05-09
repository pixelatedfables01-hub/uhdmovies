/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomeView from './views/HomeView';
import DiscoverView from './views/DiscoverView';
import MoviesView from './views/MoviesView';
import TvSeriesView from './views/TvSeriesView';
import ChannelsView from './views/ChannelsView';
import WatchView from './views/WatchView';
import AdminView from './views/AdminView';
import LoginModal from './components/LoginModal';
import { ViewState, MediaItem } from './types';
import { useMediaData, useAuth } from './firebase';

export default function App() {
  const [currentView, setCurrentView] = useState<ViewState>('home');
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [isLoginModalOpen, setLoginModalOpen] = useState(false);
  
  const { data: customMedia } = useMediaData();
  const { isAdmin, user } = useAuth();

  const handleSelectMedia = (item: MediaItem) => {
    setSelectedMedia(item);
    setCurrentView('watch');
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [currentView]);

  // If unauthenticated or not an admin, don't let them stay on admin view
  useEffect(() => {
    if (currentView === 'admin' && !isAdmin) {
      setCurrentView('home');
    }
  }, [currentView, isAdmin]);

  return (
    <div className="min-h-screen bg-[#111111] text-gray-200 flex flex-col font-sans selection:bg-red-700/50">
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
        {currentView === 'watch' && selectedMedia && <WatchView item={selectedMedia} onBack={() => setCurrentView('home')} />}
      </main>

      <Footer />
      
      {isLoginModalOpen && <LoginModal onClose={() => setLoginModalOpen(false)} />}
    </div>
  );
}
