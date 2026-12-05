'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronUp } from 'lucide-react';
import { Toaster } from 'react-hot-toast';
import Navbar from './Navbar';
import Footer from './Footer';
import CookieConsent from './CookieConsent';
import LoginModal from './LoginModal';
import { ErrorBoundary } from '../ErrorBoundary';
import { MediaProvider, useAppContext } from './MediaContext';
import { ViewState } from '../types';
import '../i18n';

function AppShellInner({ children }: { children: React.ReactNode }) {
  const [showScrollTop, setShowScrollTop] = useState(false);
  const pathname = usePathname() || '/';
  const router = useRouter();
  const {
    customMedia,
    handleSelectMedia,
    isLoginModalOpen,
    setLoginModalOpen,
    user,
    isAdmin,
  } = useAppContext();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentView: ViewState =
    pathname === '/'
      ? 'home'
      : pathname.startsWith('/discover')
      ? 'discover'
      : pathname.startsWith('/movies')
      ? 'movies'
      : pathname.startsWith('/tv-series')
      ? 'tv-series'
      : pathname.startsWith('/watchlist') || pathname.startsWith('/my-list')
      ? 'watchlist'
      : pathname.startsWith('/admin')
      ? 'admin'
      : pathname.startsWith('/collections')
      ? 'collections'
      : pathname.startsWith('/movie') || pathname.startsWith('/tv') || pathname.startsWith('/watch')
      ? 'watch'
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

      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3000,
          style: { background: '#2a2a2a', color: '#fff', border: '1px solid #444' },
        }}
      />

      <Navbar
        currentView={currentView}
        setCurrentView={(view) => {
          if (view === 'home') router.push('/');
          else router.push(`/${view}`);
        }}
        onLoginClick={() => setLoginModalOpen(true)}
        onSelectMedia={handleSelectMedia}
        customMedia={customMedia}
        isAdmin={isAdmin}
        user={user}
      />

      <main className="flex-grow flex flex-col w-full">
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className="flex-grow flex items-center justify-center min-h-[50vh]">
                <div className="w-12 h-12 border-4 border-[#2a2a2a] border-t-transparent rounded-full animate-spin"></div>
              </div>
            }
          >
            {children}
          </Suspense>
        </ErrorBoundary>
      </main>

      <Footer />

      <CookieConsent />

      {isLoginModalOpen && <LoginModal onClose={() => setLoginModalOpen(false)} />}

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

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <MediaProvider>
      <AppShellInner>{children}</AppShellInner>
    </MediaProvider>
  );
}
