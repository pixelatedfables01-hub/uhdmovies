'use client';

import type { SupportedCountryCode } from '../i18n';

interface FlagIconProps {
  code: SupportedCountryCode | string;
  className?: string;
}

export default function FlagIcon({ code, className = 'w-6 h-4 rounded-sm shrink-0' }: FlagIconProps) {
  const upper = String(code || 'US').toUpperCase();

  switch (upper) {
    case 'IN':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="5.33" fill="#FF9933" />
          <rect y="5.33" width="24" height="5.34" fill="#FFFFFF" />
          <rect y="10.67" width="24" height="5.33" fill="#138808" />
          <circle cx="12" cy="8" r="2.1" fill="none" stroke="#000080" strokeWidth="0.45" />
          <circle cx="12" cy="8" r="0.45" fill="#000080" />
          <g stroke="#000080" strokeWidth="0.25">
            <line x1="12" y1="5.9" x2="12" y2="10.1" />
            <line x1="9.9" y1="8" x2="14.1" y2="8" />
            <line x1="10.52" y1="6.52" x2="13.48" y2="9.48" />
            <line x1="13.48" y1="6.52" x2="10.52" y2="9.48" />
          </g>
        </svg>
      );
    case 'US':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="16" fill="#B22234" />
          <rect y="1.23" width="24" height="1.23" fill="#fff" />
          <rect y="3.69" width="24" height="1.23" fill="#fff" />
          <rect y="6.15" width="24" height="1.23" fill="#fff" />
          <rect y="8.62" width="24" height="1.23" fill="#fff" />
          <rect y="11.08" width="24" height="1.23" fill="#fff" />
          <rect y="13.54" width="24" height="1.23" fill="#fff" />
          <rect width="10.5" height="8.62" fill="#3C3B6E" />
          <g fill="#fff">
            <circle cx="2" cy="1.8" r="0.45" />
            <circle cx="4.5" cy="1.8" r="0.45" />
            <circle cx="7" cy="1.8" r="0.45" />
            <circle cx="9.2" cy="1.8" r="0.45" />
            <circle cx="3.2" cy="3.4" r="0.45" />
            <circle cx="5.7" cy="3.4" r="0.45" />
            <circle cx="8.1" cy="3.4" r="0.45" />
            <circle cx="2" cy="5.1" r="0.45" />
            <circle cx="4.5" cy="5.1" r="0.45" />
            <circle cx="7" cy="5.1" r="0.45" />
            <circle cx="9.2" cy="5.1" r="0.45" />
            <circle cx="3.2" cy="6.8" r="0.45" />
            <circle cx="5.7" cy="6.8" r="0.45" />
            <circle cx="8.1" cy="6.8" r="0.45" />
          </g>
        </svg>
      );
    case 'GB':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="16" fill="#012169" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#fff" strokeWidth="3.2" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.6" />
          <path d="M12 0V16M0 8H24" stroke="#fff" strokeWidth="5" />
          <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="3" />
        </svg>
      );
    case 'DE':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="5.33" fill="#000" />
          <rect y="5.33" width="24" height="5.34" fill="#DD0000" />
          <rect y="10.67" width="24" height="5.33" fill="#FFCE00" />
        </svg>
      );
    case 'FR':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="8" height="16" fill="#002395" />
          <rect x="8" width="8" height="16" fill="#fff" />
          <rect x="16" width="8" height="16" fill="#ED2939" />
        </svg>
      );
    case 'ES':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="4" fill="#AA151B" />
          <rect y="4" width="24" height="8" fill="#F1BF00" />
          <rect y="12" width="24" height="4" fill="#AA151B" />
          <rect x="5.2" y="6" width="2.6" height="4" rx="0.6" fill="#AA151B" />
        </svg>
      );
    case 'IT':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="8" height="16" fill="#009246" />
          <rect x="8" width="8" height="16" fill="#fff" />
          <rect x="16" width="8" height="16" fill="#CE2B37" />
        </svg>
      );
    case 'PT':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="9.6" height="16" fill="#006600" />
          <rect x="9.6" width="14.4" height="16" fill="#FF0000" />
          <circle cx="9.6" cy="8" r="3" fill="#FFCC00" />
          <rect x="8.4" y="6.8" width="2.4" height="2.4" rx="0.4" fill="#fff" stroke="#003399" strokeWidth="0.6" />
        </svg>
      );
    case 'NL':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="5.33" fill="#AE1C28" />
          <rect y="5.33" width="24" height="5.34" fill="#fff" />
          <rect y="10.67" width="24" height="5.33" fill="#21468B" />
        </svg>
      );
    case 'SE':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="16" fill="#006AA7" />
          <rect x="7" width="3" height="16" fill="#FECC00" />
          <rect y="6.5" width="24" height="3" fill="#FECC00" />
        </svg>
      );
    case 'LK':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="16" fill="#FFBE29" />
          <rect x="1.2" y="1.2" width="3.2" height="13.6" fill="#00534E" />
          <rect x="4.4" y="1.2" width="3.2" height="13.6" fill="#EB7400" />
          <rect x="8.6" y="1.2" width="14.2" height="13.6" fill="#8D153A" />
          <circle cx="15.7" cy="8" r="2.6" fill="#FFBE29" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="16" fill="#1f2937" />
        </svg>
      );
  }
}
