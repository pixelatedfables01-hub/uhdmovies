'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Megaphone, Settings } from 'lucide-react';
import { SiteSettings, sanitizeBannerCode, useSiteSettings } from '../firebase';
import { useOptionalAppContext } from './MediaContext';

export type AdBannerSlotId = 'header' | 'watchTop' | 'watchBottom' | 'inFeed' | 'footer';

interface SlotMeta {
  settingKey: keyof Pick<
    SiteSettings,
    'adBannerHeader' | 'adBannerWatchTop' | 'adBannerWatchBottom' | 'adBannerInFeed' | 'adBannerFooter'
  >;
  title: string;
  recommendedSize: string;
  defaultHeight: number;
  containerMaxWidthClass: string;
}

export const AD_SLOT_META: Record<AdBannerSlotId, SlotMeta> = {
  header: {
    settingKey: 'adBannerHeader',
    title: 'Header Leaderboard Banner',
    recommendedSize: '728×90 Desktop • 320×50 Mobile',
    defaultHeight: 90,
    containerMaxWidthClass: 'max-w-[760px]',
  },
  watchTop: {
    settingKey: 'adBannerWatchTop',
    title: 'Player Top Banner',
    recommendedSize: '728×90 Leaderboard • 320×50 Mobile',
    defaultHeight: 90,
    containerMaxWidthClass: 'max-w-[760px]',
  },
  watchBottom: {
    settingKey: 'adBannerWatchBottom',
    title: 'Below Player Banner',
    recommendedSize: '728×90 • 468×60 • Responsive Banner',
    defaultHeight: 90,
    containerMaxWidthClass: 'max-w-[760px]',
  },
  inFeed: {
    settingKey: 'adBannerInFeed',
    title: 'In-Feed / Catalog Banner',
    recommendedSize: '728×90 • 300×250 Rectangle',
    defaultHeight: 110,
    containerMaxWidthClass: 'max-w-[760px]',
  },
  footer: {
    settingKey: 'adBannerFooter',
    title: 'Footer Leaderboard Banner',
    recommendedSize: '728×90 Desktop • 320×100 Mobile',
    defaultHeight: 90,
    containerMaxWidthClass: 'max-w-[760px]',
  },
};

function AdBannerFrame({
  slot,
  rawCode,
  meta,
  className,
}: {
  slot: AdBannerSlotId;
  rawCode: string;
  meta: SlotMeta;
  className: string;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [frameHeight, setFrameHeight] = useState<number>(meta.defaultHeight);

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
      className={`w-full ${meta.containerMaxWidthClass} mx-auto flex flex-col items-center overflow-hidden ${className}`}
    >
      <span className="text-[10px] uppercase tracking-widest text-gray-500 font-semibold mb-1 select-none">
        Advertisement
      </span>
      <div className="w-full rounded-xl overflow-hidden bg-[#121215]/70 border border-white/5 flex items-center justify-center">
        <iframe
          ref={iframeRef}
          title={meta.title}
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
  const { settings: hookSettings } = useSiteSettings();
  const appCtx = useOptionalAppContext();
  const resolvedSettings = settingsProp ?? hookSettings;
  const resolvedIsAdmin = typeof isAdminProp === 'boolean' ? isAdminProp : Boolean(appCtx?.isAdmin);

  const meta = AD_SLOT_META[slot];
  const rawCode = sanitizeBannerCode(resolvedSettings?.[meta.settingKey]);
  const showPlaceholders = resolvedSettings?.showAdPlaceholders !== false;

  if (!rawCode) {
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
                <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400 bg-[#1f1f24] px-2 py-0.5 rounded border border-white/5">
                  Ad Space
                </span>
                <span className="text-xs font-bold text-gray-200 truncate">{meta.title}</span>
              </div>
              <p className="text-[11px] text-gray-400 mt-1">{meta.recommendedSize}</p>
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

  return <AdBannerFrame key={rawCode} slot={slot} rawCode={rawCode} meta={meta} className={className} />;
}
