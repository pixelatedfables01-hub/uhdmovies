/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, lazy, Suspense } from 'react';
import { Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CookieConsent from './components/CookieConsent';
import { ViewState, MediaItem } from './types';
import { useMediaData, useAuth } from './firebase';
import toast, { Toaster } from 'react-hot-toast';
import { ErrorBoundary } from './ErrorBoundary';

const HomeView = lazy(() => import('./views/HomeView'));
const DiscoverView = lazy(() => import('./views/DiscoverView'));
const MoviesView = lazy(() => import('./views/MoviesView'));
const TvSeriesView = lazy(() => import('./views/TvSeriesView'));
const ChannelsView = lazy(() => import('./views/ChannelsView'));
const WatchView = lazy(() => import('./views/WatchView'));
const AdminView = lazy(() => import('./views/AdminView'));
const DmcaView = lazy(() => import('./views/DmcaView'));
const DisclaimerView = lazy(() => import('./views/DisclaimerView'));
const NotFoundView = lazy(() => import('./views/NotFoundView'));
const BlogListView = lazy(() => import('./views/BlogListView'));
const BlogPostView = lazy(() => import('./views/BlogPostView'));
const LoginModal = lazy(() => import('./components/LoginModal'));

export default function App() {
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [isLoginModalOpen, setLoginModalOpen] = useState(false);
  
  const { data: customMedia } = useMediaData();
  const { isAdmin, user, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleSelectMedia = (item: MediaItem) => {
    setSelectedMedia(item);
    navigate(`/${item.type.toLowerCase() === 'movie' ? 'movie' : 'tv'}/${item.slug || item.id}`);
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // If unauthenticated or not an admin, don't let them stay on admin view
  useEffect(() => {
    if (location.pathname === '/admin' && !loading) {
      if (!isAdmin) {
        toast.error('Access Denied: You do not have permission to view the Admin Dashboard.');
        navigate('/');
      }
    }
  }, [location.pathname, isAdmin, loading, navigate]);

  // Derive currentView for Navbar
  const currentView = location.pathname === '/' ? 'home' 
                    : location.pathname.startsWith('/discover') ? 'discover'
                    : location.pathname.startsWith('/movies') ? 'movies'
                    : location.pathname.startsWith('/tv-series') ? 'tv-series'
                    : location.pathname.startsWith('/channels') ? 'channels'
                    : location.pathname.startsWith('/admin') ? 'admin'
                    : location.pathname.startsWith('/blog') ? 'blog'
                    : location.pathname.startsWith('/movie') || location.pathname.startsWith('/tv') ? 'watch'
                    : 'home';

  return (
    <div className="min-h-screen bg-[#111111] text-gray-200 flex flex-col font-sans selection:bg-red-700/50">
      <Toaster position="top-right" toastOptions={{
        style: { background: '#333', color: '#fff', border: '1px solid #444' }
      }} />
      <Navbar 
        currentView={currentView} 
        setCurrentView={(view) => {
          if (view === 'home') navigate('/');
          else navigate(`/${view}`);
        }} 
        onLoginClick={() => setLoginModalOpen(true)}
        onSelectMedia={handleSelectMedia}
        customMedia={customMedia}
        isAdmin={isAdmin}
        user={user}
      />
      
      <main className="flex-grow flex flex-col w-full">
        <ErrorBoundary>
          <Suspense fallback={<div className="flex-grow flex items-center justify-center min-h-[50vh]"><div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div></div>}>
            <Routes>
              <Route path="/" element={<HomeView setCurrentView={(v) => navigate(v === 'home' ? '/' : `/${v}`)} onSelectMedia={handleSelectMedia} customMedia={customMedia} />} />
              <Route path="/discover" element={<DiscoverView onSelectMedia={handleSelectMedia} customMedia={customMedia} />} />
              <Route path="/movies" element={<MoviesView onSelectMedia={handleSelectMedia} customMedia={customMedia} />} />
              <Route path="/tv-series" element={<TvSeriesView onSelectMedia={handleSelectMedia} customMedia={customMedia} />} />
              <Route path="/channels" element={<ChannelsView />} />
              <Route path="/admin" element={<AdminView />} />
              <Route path="/movie/:id" element={<WatchView item={selectedMedia} onBack={() => navigate(-1)} onSelectMedia={handleSelectMedia} />} />
              <Route path="/tv/:id" element={<WatchView item={selectedMedia} onBack={() => navigate(-1)} onSelectMedia={handleSelectMedia} />} />
              <Route path="/blog" element={<BlogListView />} />
              <Route path="/blog/:slug" element={<BlogPostView />} />
              <Route path="/dmca" element={<DmcaView />} />
              <Route path="/disclaimer" element={<DisclaimerView />} />
              <Route path="*" element={<NotFoundView />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>

      <Footer />
      
      <CookieConsent />

      <Suspense fallback={null}>
        {isLoginModalOpen && <LoginModal onClose={() => setLoginModalOpen(false)} />}
      </Suspense>
    </div>
  );
}
