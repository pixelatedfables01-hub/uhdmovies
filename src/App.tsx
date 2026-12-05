/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, lazy, Suspense } from 'react';
import { Routes, Route, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { ChevronUp, ShieldAlert } from 'lucide-react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CookieConsent from './components/CookieConsent';
import { ViewState, MediaItem } from './types';
import { useMediaData, useAuth, useSiteSettings } from './firebase';
import toast, { Toaster } from 'react-hot-toast';
import { ErrorBoundary } from './ErrorBoundary';
import SEO from './components/SEO';

import HomeView from './views/HomeView';
const DiscoverView = lazy(() => import('./views/DiscoverView'));
const MoviesView = lazy(() => import('./views/MoviesView'));
const TvSeriesView = lazy(() => import('./views/TvSeriesView'));
const WatchView = lazy(() => import('./views/WatchView'));
const AdminView = lazy(() => import('./views/AdminView'));
const DmcaView = lazy(() => import('./views/DmcaView'));
const DisclaimerView = lazy(() => import('./views/DisclaimerView'));
const NotFoundView = lazy(() => import('./views/NotFoundView'));
const CollectionsListView = lazy(() => import('./views/CollectionsListView'));
const CollectionDetailView = lazy(() => import('./views/CollectionDetailView'));
const WatchlistView = lazy(() => import('./views/WatchlistView'));
const LoginModal = lazy(() => import('./components/LoginModal'));

export default function App() {
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [isLoginModalOpen, setLoginModalOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  
  const { data: customMedia, hasMore, loadMore, loadingMore } = useMediaData();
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

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 300) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  // Remove forced navigation so we can show a nice Access Denied / Login screen instead
  useEffect(() => {
    // Keeping this for any other path monitoring if needed, but removing forced /admin redirect
  }, [location.pathname]);

  // Derive currentView for Navbar
  const currentView = location.pathname === '/' ? 'home' 
                    : location.pathname.startsWith('/discover') ? 'discover'
                    : location.pathname.startsWith('/movies') ? 'movies'
                    : location.pathname.startsWith('/tv-series') ? 'tv-series'
                    : location.pathname.startsWith('/watchlist') || location.pathname.startsWith('/my-list') ? 'watchlist'
                    : location.pathname.startsWith('/admin') ? 'admin'
                    : location.pathname.startsWith('/collections') || location.pathname.startsWith('/collection') ? 'collections'
                    : location.pathname.startsWith('/movie') || location.pathname.startsWith('/tv') ? 'watch'
                    : 'home';

  return (
    <div className="min-h-screen text-gray-200 flex flex-col font-sans selection:bg-red-700/50 pb-16 lg:pb-0 relative">
      {/* Background glass effect */}
      <div className="fixed inset-0 z-[-2] bg-gradient-to-br from-[#111111] via-[#1a0b14] to-[#0a1128]"></div>
      <div className="fixed inset-0 z-[-2] opacity-30">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-red-600/40 blur-[120px]"></div>
        <div className="absolute top-[20%] right-[-10%] w-[30%] h-[50%] rounded-full bg-blue-600/20 blur-[120px]"></div>
        <div className="absolute bottom-[-10%] left-[20%] w-[50%] h-[40%] rounded-full bg-purple-600/20 blur-[120px]"></div>
      </div>
      <div className="fixed inset-0 z-[-1] bg-black/40 backdrop-blur-[60px]"></div>
      
      <Toaster position="top-right" toastOptions={{
        duration: 3000,
        style: { background: '#2a2a2a', color: '#fff', border: '1px solid #444' }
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
          <Suspense fallback={<div className="flex-grow flex items-center justify-center min-h-[50vh]"><SEO /><div className="w-12 h-12 border-4 border-[#2a2a2a] border-t-transparent rounded-full animate-spin"></div></div>}>
            <Routes>
              <Route path="/" element={<HomeView setCurrentView={(v) => navigate(v === 'home' ? '/' : `/${v}`)} onSelectMedia={handleSelectMedia} customMedia={customMedia} hasMore={hasMore} loadMore={loadMore} loadingMore={loadingMore} />} />
              <Route path="/discover" element={<DiscoverView onSelectMedia={handleSelectMedia} customMedia={customMedia} hasMore={hasMore} loadMore={loadMore} loadingMore={loadingMore} />} />
              <Route path="/movies" element={<MoviesView onSelectMedia={handleSelectMedia} customMedia={customMedia} hasMore={hasMore} loadMore={loadMore} loadingMore={loadingMore} />} />
              <Route path="/tv-series" element={<TvSeriesView onSelectMedia={handleSelectMedia} customMedia={customMedia} hasMore={hasMore} loadMore={loadMore} loadingMore={loadingMore} />} />
              <Route path="/admin" element={
                loading ? (
                  <div className="flex-grow flex items-center justify-center min-h-[50vh]"><div className="w-12 h-12 border-4 border-[#2a2a2a] border-t-transparent rounded-full animate-spin"></div></div>
                ) : !user ? (
                  <div className="flex-grow flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
                    <div className="w-20 h-20 bg-red-600/10 rounded-full flex items-center justify-center mb-6 border border-red-600/20">
                      <ShieldAlert className="w-10 h-10 text-red-500" />
                    </div>
                    <h1 className="text-3xl font-bold mb-4 text-white">Admin Access Required</h1>
                    <p className="text-gray-400 mb-8 max-w-md">Please sign in to your admin account to access the control panel.</p>
                    <button 
                      onClick={() => setLoginModalOpen(true)}
                      className="px-8 py-3 bg-red-600 rounded text-white hover:bg-red-700 font-semibold transition-colors flex items-center gap-2"
                    >
                      Sign In to Admin Panel
                    </button>
                  </div>
                ) : !isAdmin ? (
                  <div className="flex-grow flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
                    <div className="w-20 h-20 bg-red-600/10 rounded-full flex items-center justify-center mb-6 border border-red-600/20">
                      <ShieldAlert className="w-10 h-10 text-red-500" />
                    </div>
                    <h1 className="text-3xl font-bold mb-4 text-white">Access Denied</h1>
                    <p className="text-gray-400 mb-8 max-w-md">You do not have permission to view the Admin Dashboard. Only authorized administrators can access this area.</p>
                    <button 
                      onClick={() => navigate('/')}
                      className="px-8 py-3 bg-[#2a2a2a] rounded text-white hover:bg-[#3a3a3a] font-semibold transition-colors"
                    >
                      Return to Home
                    </button>
                  </div>
                ) : (
                  <AdminView />
                )
              } />
              <Route path="/watchlist" element={<WatchlistView onSelectMedia={handleSelectMedia} onLoginClick={() => setLoginModalOpen(true)} />} />
              <Route path="/my-list" element={<WatchlistView onSelectMedia={handleSelectMedia} onLoginClick={() => setLoginModalOpen(true)} />} />
              <Route path="/movie/:id" element={<WatchView item={selectedMedia} onBack={() => navigate(-1)} onSelectMedia={handleSelectMedia} />} />
              <Route path="/tv/:id" element={<WatchView item={selectedMedia} onBack={() => navigate(-1)} onSelectMedia={handleSelectMedia} />} />
              <Route path="/watch/:id" element={<WatchView item={selectedMedia} onBack={() => navigate(-1)} onSelectMedia={handleSelectMedia} />} />
              <Route path="/collections" element={<CollectionsListView onSelectMedia={handleSelectMedia} customMedia={customMedia} />} />
              <Route path="/collections/:slug" element={<CollectionDetailView onSelectMedia={handleSelectMedia} customMedia={customMedia} />} />
              <Route path="/collection/:slug" element={<CollectionDetailView onSelectMedia={handleSelectMedia} customMedia={customMedia} />} />
              <Route path="/blog" element={<Navigate to="/collections" replace />} />
              <Route path="/blog/:slug" element={<Navigate to="/collections" replace />} />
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

      {showScrollTop && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-24 lg:bottom-6 right-6 z-50 p-3 bg-red-700 hover:bg-red-600 text-white rounded-full shadow-[0_4px_15px_rgba(220,38,38,0.4)] transition-all duration-300 transform hover:scale-110 flex items-center justify-center"
          aria-label="Scroll to top"
        >
          <ChevronUp className="w-6 h-6" />
        </button>
      )}
    </div>
  );
}
