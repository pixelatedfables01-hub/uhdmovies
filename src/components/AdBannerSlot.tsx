'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Megaphone, Monitor, Settings, Smartphone } from 'lucide-react';
import { SiteSettings, sanitizeBannerCode, useSiteSettings } from '../firebase';
import { useOptionalAppContext } from './MediaContext';

export type AdBannerSlotId = 'header' | 'watchTop' | 'watchBottom' | 'inFeed' | 'footer';

export type BannerSettingKey = keyof Pick<
  SiteSettings,
  | 'adBannerHeader'
  | 'adBannerHeaderMobile'
  | 'adBannerWatchTop'
  | 'adBannerWatchTopMobile'
  | 'adBannerWatchBottom'
  | 'adBannerWatchBottomMobile'
  | 'adBannerInFeed'
  | 'adBannerInFeedMobile'
  | 'adBannerFooter'
  | 'adBannerFooterMobile'
>;

export interface SlotMeta {
  desktopKey: BannerSettingKey;
  mobileKey: BannerSettingKey;
  title: string;
  locationSummary: string;
  desktopSize: string;
  mobileSize: string;
  desktopHeight: number;
  mobileHeight: number;
  containerMaxWidthClass: string;
}

export const AD_SLOT_META: Record<AdBannerSlotId, SlotMeta> = {
  header: {
    desktopKey: 'adBannerHeader',
    mobileKey: 'adBannerHeaderMobile',
    title: 'Header Leaderboard Banner',
    locationSummary: 'Home, Discover, Movies, TV Series',
    desktopSize: '728×90 px (Leaderboard)',
    mobileSize: '320×50 px (Mobile Banner)',
    desktopHeight: 90,
    mobileHeight: 50,
    containerMaxWidthClass: 'max-w-[740px]',
  },
  watchTop: {
    desktopKey: 'adBannerWatchTop',
    mobileKey: 'adBannerWatchTopMobile',
    title: 'Player Top Banner',
    locationSummary: 'Watch Page — Above Video Player',
    desktopSize: '728×90 px (Leaderboard)',
    mobileSize: '320×50 px (Mobile Banner)',
    desktopHeight: 90,
    mobileHeight: 50,
    containerMaxWidthClass: 'max-w-[740px]',
  },
  watchBottom: {
    desktopKey: 'adBannerWatchBottom',
    mobileKey: 'adBannerWatchBottomMobile',
    title: 'Below Player Banner',
    locationSummary: 'Watch Page — Below Player & Movie Alerts',
    desktopSize: '728×90 px or 468×60 px',
    mobileSize: '320×50 px or 300×250 px',
    desktopHeight: 90,
    mobileHeight: 50,
    containerMaxWidthClass: 'max-w-[740px]',
  },
  inFeed: {
    desktopKey: 'adBannerInFeed',
    mobileKey: 'adBannerInFeedMobile',
    title: 'In-Feed / Catalog Banner',
    locationSummary: 'Catalog Grids & Watch Related Section',
    desktopSize: '728×90 px or 300×250 px',
    mobileSize: '300×250 px (Medium Rectangle) or 320×50 px',
    desktopHeight: 90,
    mobileHeight: 250,
    containerMaxWidthClass: 'max-w-[740px]',
  },
  footer: {
    desktopKey: 'adBannerFooter',
    mobileKey: 'adBannerFooterMobile',
    title: 'Footer Leaderboard Banner',
    locationSummary: 'Bottom of All Public Pages',
    desktopSize: '728×90 px (Leaderboard)',
    mobileSize: '320×100 px or 320×50 px',
    desktopHeight: 90,
    mobileHeight: 100,
    containerMaxWidthClass: 'max-w-[740px]',
  },
};

function AdBannerFrame({
  slot,
  rawCode,
  title,
  defaultHeight,
  containerMaxWidthClass,
  className,
}: {
  slot: AdBannerSlotId;
  rawCode: string;
  title: string;
  defaultHeight: number;
  containerMaxWidthClass: string;
  className: string;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [frameHeight, setFrameHeight] = useState<number>(defaultHeight);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const data = event.data;
      if (!data || data.type !== 'moviezen-ad-resize' || data.slot !== slot) return;
      const numericHeight = Number(data.height);
      if (!Number.isFinite(numericHeight)) return;
      const clamped = Math.max(50, Math.min(600, Math.round(numericHeight)));
      setFrameHeight(clamped);
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [slot]);

  const srcDoc = useMemo(() => {
    return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <base target="_blank" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        background: transparent;
        overflow: hidden;
        width: 100%;
        min-height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      #ad-root {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        max-width: 100%;
        overflow: hidden;
        text-align: center;
      }
      #ad-root img, #ad-root iframe {
        max-width: 100%;
        height: auto;
      }
    </style>
  </head>
  <body>
    <div id="ad-root">${rawCode}</div>
    <script>
      (function () {
        function reportHeight() {
          try {
            var root = document.getElementById('ad-root');
            var h = Math.max(
              root ? root.scrollHeight : 0,
              document.body ? document.body.scrollHeight : 0
            );
            if (h >= 40 && h <= 600) {
              window.parent.postMessage({ type: 'moviezen-ad-resize', slot: ${JSON.stringify(slot)}, height: h }, '*');
            }
          } catch (e) {}
        }
        window.addEventListener('load', reportHeight);
        if (typeof ResizeObserver !== 'undefined') {
          try {
            var ro = new ResizeObserver(reportHeight);
            ro.observe(document.body);
          } catch (e) {}
        }
        setTimeout(reportHeight, 250);
        setTimeout(reportHeight, 1000);
        setTimeout(reportHeight, 2500);
      })();
    </script>
  </body>
</html>`;
  }, [rawCode, slot]);

  return (
    <div
      data-ad-slot={slot}
      className={`w-full ${containerMaxWidthClass} mx-auto flex flex-col items-center overflow-hidden ${className}`}
    >
      <span className="text-[10px] uppercase tracking-widest text-gray-400 font-semibold mb-1 select-none">
        Advertisement
      </span>
      <div className="w-full rounded-xl overflow-hidden bg-[#121215]/70 border border-white/5 flex items-center justify-center">
        <iframe
          ref={iframeRef}
          title={title}
          srcDoc={srcDoc}
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-top-navigation-by-user-activation"
          scrolling="no"
          loading="lazy"
          width="100%"
          height={frameHeight}
          className="w-full border-0 bg-transparent overflow-hidden block min-h-[50px] max-h-[600px]"
        />
      </div>
    </div>
  );
}

interface AdBannerSlotProps {
  slot: AdBannerSlotId;
  className?: string;
  settings?: SiteSettings;
  isAdmin?: boolean;
}

export default function AdBannerSlot({
  slot,
  className = '',
  settings: settingsProp,
  isAdmin: isAdminProp,
}: AdBannerSlotProps) {
  const { settings: hookSettings, loading: settingsLoading } = useSiteSettings(settingsProp);
  const appCtx = useOptionalAppContext();
  const resolvedSettings = settingsProp ?? hookSettings;
  const resolvedIsAdmin = typeof isAdminProp === 'boolean' ? isAdminProp : Boolean(appCtx?.isAdmin);

  const [viewportState, setViewportState] = useState<{ ready: boolean; isMobile: boolean }>({
    ready: false,
    isMobile: false,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(max-width: 767px)');
    const syncViewport = () => {
      setViewportState({ ready: true, isMobile: mql.matches });
    };
    syncViewport();
    mql.addEventListener('change', syncViewport);
    return () => mql.removeEventListener('change', syncViewport);
  }, []);

  const meta = AD_SLOT_META[slot];
  const desktopCode = sanitizeBannerCode(resolvedSettings?.[meta.desktopKey]);
  const mobileCode = sanitizeBannerCode(resolvedSettings?.[meta.mobileKey]);
  const hasAnyCode = Boolean(desktopCode || mobileCode);
  const showPlaceholders = resolvedSettings?.showAdPlaceholders !== false;

  if (!hasAnyCode) {
    if (!settingsProp && settingsLoading) return null;
    if (!showPlaceholders) return null;

    return (
      <div className={`w-full ${meta.containerMaxWidthClass} mx-auto ${className}`}>
        <div
          data-ad-slot={slot}
          className="w-full min-h-[90px] rounded-xl border border-dashed border-[#2d2d34] bg-[#141417]/80 px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#1d1d22] border border-[#2d2d34] flex items-center justify-center shrink-0 text-gray-400">
              <Megaphone className="w-4 h-4 text-red-500/80" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-widest text-gray-300 bg-[#1f1f24] px-2 py-0.5 rounded border border-white/5">
                  Ad Space
                </span>
                <span className="text-xs font-bold text-gray-200 truncate">{meta.title}</span>
              </div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 mt-1.5 text-[11px] text-gray-300">
                <span className="inline-flex items-center gap-1">
                  <Monitor className="w-3 h-3 text-amber-400" aria-hidden="true" />
                  <span>Desktop: {meta.desktopSize}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Smartphone className="w-3 h-3 text-sky-400" aria-hidden="true" />
                  <span>Mobile: {meta.mobileSize}</span>
                </span>
              </div>
            </div>
          </div>

          {resolvedIsAdmin && (
            <Link
              href="/admin"
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1f1f24] hover:bg-red-600/20 border border-[#303038] hover:border-red-500/40 text-[11px] font-bold text-gray-200 hover:text-white transition-colors"
            >
              <Settings className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
              Add Banner Code
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (!viewportState.ready) {
    const mobileH = (mobileCode ? meta.mobileHeight : meta.desktopHeight) + 22;
    const desktopH = (desktopCode ? meta.desktopHeight : meta.mobileHeight) + 22;
    return (
      <div
        data-ad-slot={slot}
        className={`w-full ${meta.containerMaxWidthClass} mx-auto ${className}`}
        style={{ minHeight: `${Math.min(mobileH, desktopH)}px` }}
        aria-hidden="true"
      />
    );
  }

  const activeCode = viewportState.isMobile ? mobileCode || desktopCode : desktopCode || mobileCode;
  const activeDefaultHeight = viewportState.isMobile
    ? mobileCode
      ? meta.mobileHeight
      : meta.desktopHeight
    : desktopCode
      ? meta.desktopHeight
      : meta.mobileHeight;

  return (
    <AdBannerFrame
      key={`${viewportState.isMobile ? 'm' : 'd'}:${activeCode}`}
      slot={slot}
      rawCode={activeCode}
      title={meta.title}
      defaultHeight={activeDefaultHeight}
      containerMaxWidthClass={meta.containerMaxWidthClass}
      className={className}
    />
  );
}
