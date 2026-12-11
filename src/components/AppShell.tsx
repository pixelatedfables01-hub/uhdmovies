'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronUp } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import Navbar from './Navbar';
import Footer from './Footer';
import AdBannerSlot from './AdBannerSlot';
import { ErrorBoundary } from '../ErrorBoundary';
import { MediaProvider, useAppContext } from './MediaContext';
import { ViewState } from '../types';
import '../i18n';
import { syncInitialLanguage } from '../i18n';
import { runScheduledAutoReleaseSyncIfDue } from '../lib/auto-release-sync';

const CookieConsent = dynamic(() => import('./CookieConsent'), { ssr: false });
const LoginModal = dynamic(() => import('./LoginModal'), { ssr: false });
const FloatingShareNotice = dynamic(() => import('./FloatingShareNotice'), { ssr: false });

function AppShellInner({ children }: { children: React.ReactNode }) {
  const [showScrollTop, setShowScrollTop] = useState(false);
  const pathname = usePathname() || '/';
  const router = useRouter();
  const {
    customMedia,
    refreshMedia,
    handleSelectMedia,
    isLoginModalOpen,
    setLoginModalOpen,
    user,
    isAdmin,
  } = useAppContext();

  useEffect(() => {
    syncInitialLanguage();
  }, []);

  const customMediaRef = useRef(customMedia);
  customMediaRef.current = customMedia;
  const refreshMediaRef = useRef(refreshMedia);
  refreshMediaRef.current = refreshMedia;

  useEffect(() => {
    if (!isAdmin) return;

    const checkAndSync = () => {
      runScheduledAutoReleaseSyncIfDue(customMediaRef.current, (added) => {
        refreshMediaRef.current();
        toast.success(
          `Auto-added ${added} newly released movie${added > 1 ? 's' : ''}!`
        );
      });
    };

    const initialTimer = window.setTimeout(checkAndSync, 4000);
    const intervalId = window.setInterval(checkAndSync, 15 * 60 * 1000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [isAdmin]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const lastShowScrollRef = useRef(false);
  useEffect(() => {
    let rafId = 0;
    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const shouldShow = window.scrollY > 300;
        if (shouldShow !== lastShowScrollRef.current) {
          lastShowScrollRef.current = shouldShow;
          setShowScrollTop(shouldShow);
        }
      });
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentView: ViewState =
    pathname === '/'
      ? 'landing'
      : pathname.startsWith('/home')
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
      : 'landing';

  return (
    <div className="min-h-screen text-gray-200 flex flex-col font-sans selection:bg-green-700/50 pb-16 lg:pb-0 relative">
      {/* Lightweight CSS radial ambient background (avoids expensive full-viewport backdrop-blur GPU passes) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-[-1] pointer-events-none bg-[#0d0d10]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 10% 5%, rgba(22, 163, 74, 0.14), transparent 45%), radial-gradient(circle at 90% 35%, rgba(37, 99, 235, 0.08), transparent 45%), radial-gradient(circle at 45% 95%, rgba(16, 185, 129, 0.08), transparent 45%)',
        }}
      />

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
          if (view === 'landing') router.push('/');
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

      {!pathname.startsWith('/admin') && (
        <div className="px-4 sm:px-6 pt-4 pb-6 max-w-[1600px] mx-auto w-full">
          <AdBannerSlot slot="footer" isAdmin={isAdmin} />
        </div>
      )}

      <Footer />

      <CookieConsent />

      {!pathname.startsWith('/admin') && <FloatingShareNotice />}

      {isLoginModalOpen && <LoginModal onClose={() => setLoginModalOpen(false)} />}

      {showScrollTop && (
        <button
          type="button"
          onClick={scrollToTop}
          className="fixed bottom-24 lg:bottom-6 left-6 z-50 p-3 bg-green-700 hover:bg-green-600 text-white rounded-full shadow-[0_4px_15px_rgba(22,163,74,0.4)] transition-transform duration-300 hover:scale-110 flex items-center justify-center"
          aria-label="Scroll to top"
        >
          <ChevronUp className="w-6 h-6" aria-hidden="true" />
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
