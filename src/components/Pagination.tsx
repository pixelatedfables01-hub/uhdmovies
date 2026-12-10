'use client';

import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  totalItems?: number;
  itemsPerPage?: number;
  itemLabel?: string;
  className?: string;
}

type PageToken = number | 'ellipsis-left' | 'ellipsis-right';

function buildPageTokens(current: number, total: number, siblingCount: number): PageToken[] {
  if (total <= 1) return [];

  const totalVisible = siblingCount * 2 + 5;
  if (total <= totalVisible) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const leftSibling = Math.max(current - siblingCount, 1);
  const rightSibling = Math.min(current + siblingCount, total);

  const showLeftEllipsis = leftSibling > 2;
  const showRightEllipsis = rightSibling < total - 1;

  const tokens: PageToken[] = [1];

  if (showLeftEllipsis) {
    tokens.push('ellipsis-left');
  } else {
    for (let p = 2; p < leftSibling; p++) {
      tokens.push(p);
    }
  }

  const start = Math.max(leftSibling, 2);
  const end = Math.min(rightSibling, total - 1);
  for (let p = start; p <= end; p++) {
    tokens.push(p);
  }

  if (showRightEllipsis) {
    tokens.push('ellipsis-right');
  } else {
    for (let p = rightSibling + 1; p < total; p++) {
      tokens.push(p);
    }
  }

  if (total > 1) {
    tokens.push(total);
  }

  return tokens;
}

export default function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  totalItems,
  itemsPerPage,
  itemLabel,
  className = '',
}: PaginationProps) {
  const { t } = useTranslation();
  const [jumpInput, setJumpInput] = useState(String(currentPage));

  useEffect(() => {
    setJumpInput(String(currentPage));
  }, [currentPage]);

  if (totalPages <= 1) return null;

  const safeCurrent = Math.min(Math.max(1, currentPage), totalPages);
  const desktopTokens = buildPageTokens(safeCurrent, totalPages, 1);
  const mobileTokens = buildPageTokens(safeCurrent, totalPages, 0);

  const hasRangeInfo =
    typeof totalItems === 'number' &&
    totalItems > 0 &&
    typeof itemsPerPage === 'number' &&
    itemsPerPage > 0;

  const startItem = hasRangeInfo ? (safeCurrent - 1) * itemsPerPage! + 1 : 0;
  const endItem = hasRangeInfo ? Math.min(safeCurrent * itemsPerPage!, totalItems!) : 0;

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(jumpInput.trim(), 10);
    if (!Number.isNaN(parsed)) {
      const target = Math.min(Math.max(1, parsed), totalPages);
      if (target !== safeCurrent) {
        onPageChange(target);
      } else {
        setJumpInput(String(safeCurrent));
      }
    } else {
      setJumpInput(String(safeCurrent));
    }
  };

  const navBtnClass =
    'h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-xl bg-[#1f1f23] hover:bg-[#2a2a30] border border-white/[0.08] hover:border-white/20 text-gray-200 hover:text-white disabled:opacity-35 disabled:pointer-events-none transition-all duration-150 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold cursor-pointer select-none';

  const renderPageButton = (token: PageToken) => {
    if (token === 'ellipsis-left' || token === 'ellipsis-right') {
      return (
        <span
          key={token}
          aria-hidden="true"
          className="w-7 sm:w-9 h-9 sm:h-10 flex items-center justify-center text-gray-500 text-xs sm:text-sm font-bold select-none"
        >
          &hellip;
        </span>
      );
    }

    const isActive = token === safeCurrent;
    return (
      <button
        key={token}
        type="button"
        aria-label={`Page ${token}`}
        aria-current={isActive ? 'page' : undefined}
        onClick={() => {
          if (!isActive) onPageChange(token);
        }}
        className={`min-w-[36px] sm:min-w-[40px] h-9 sm:h-10 px-2 rounded-xl border text-xs sm:text-sm font-bold transition-all duration-150 flex items-center justify-center cursor-pointer select-none tabular-nums ${
          isActive
            ? 'bg-green-600 border-green-500 text-white shadow-[0_0_18px_rgba(22, 163, 74,0.45)] ring-1 ring-green-400/40'
            : 'bg-[#1f1f23] border-white/[0.07] text-gray-300 hover:bg-[#2a2a30] hover:text-white hover:border-white/20'
        }`}
      >
        {token}
      </button>
    );
  };

  return (
    <nav
      aria-label="Pagination"
      className={`mt-12 flex flex-col items-center gap-3 ${className}`}
    >
      {/* Range & Page Summary */}
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-gray-400 font-medium">
        {hasRangeInfo && (
          <span>
            {t('discover.showing', 'Showing')}{' '}
            <span className="text-gray-200 font-bold tabular-nums">
              {startItem}&ndash;{endItem}
            </span>{' '}
            {t('discover.of', 'of')}{' '}
            <span className="text-gray-200 font-bold tabular-nums">
              {totalItems}
            </span>{' '}
            {itemLabel || t('discover.titles', 'titles')}
          </span>
        )}
        {hasRangeInfo && <span className="text-gray-600 hidden sm:inline">&bull;</span>}
        <span className="tabular-nums">
          Page <span className="text-white font-bold">{safeCurrent}</span> of{' '}
          <span className="text-gray-200 font-semibold">{totalPages}</span>
        </span>
      </div>

      {/* Main Controls Bar */}
      <div className="inline-flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 bg-[#161618]/95 backdrop-blur-md border border-white/10 rounded-2xl p-1.5 sm:p-2 shadow-2xl shadow-black/50 max-w-full">
        {/* First Page (desktop when many pages) */}
        {totalPages > 5 && (
          <button
            type="button"
            onClick={() => onPageChange(1)}
            disabled={safeCurrent === 1}
            aria-label="First page"
            title="First page"
            className={`hidden sm:flex ${navBtnClass} !px-2.5`}
          >
            <ChevronsLeft className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        {/* Previous */}
        <button
          type="button"
          onClick={() => onPageChange(safeCurrent - 1)}
          disabled={safeCurrent === 1}
          aria-label={t('discover.previous', 'Previous')}
          className={navBtnClass}
        >
          <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden xs:inline sm:inline">
            {t('discover.previous', 'Previous')}
          </span>
        </button>

        {/* Mobile page tokens */}
        <div className="flex sm:hidden items-center gap-1">
          {mobileTokens.map(renderPageButton)}
        </div>

        {/* Desktop page tokens */}
        <div className="hidden sm:flex items-center gap-1.5">
          {desktopTokens.map(renderPageButton)}
        </div>

        {/* Next */}
        <button
          type="button"
          onClick={() => onPageChange(safeCurrent + 1)}
          disabled={safeCurrent === totalPages}
          aria-label={t('discover.next', 'Next')}
          className={navBtnClass}
        >
          <span className="hidden xs:inline sm:inline">
            {t('discover.next', 'Next')}
          </span>
          <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>

        {/* Last Page (desktop when many pages) */}
        {totalPages > 5 && (
          <button
            type="button"
            onClick={() => onPageChange(totalPages)}
            disabled={safeCurrent === totalPages}
            aria-label="Last page"
            title="Last page"
            className={`hidden sm:flex ${navBtnClass} !px-2.5`}
          >
            <ChevronsRight className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        {/* Quick Page Jump on large catalogs */}
        {totalPages >= 8 && (
          <form
            onSubmit={handleJumpSubmit}
            className="hidden md:flex items-center gap-1.5 pl-2 ml-1 border-l border-white/10"
          >
            <label htmlFor="pagination-jump" className="text-[11px] font-semibold text-gray-400 whitespace-nowrap">
              Go to
            </label>
            <input
              id="pagination-jump"
              type="number"
              min={1}
              max={totalPages}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              aria-label="Jump to page number"
              className="w-12 h-9 bg-[#111113] border border-white/10 focus:border-green-500 rounded-xl text-center text-xs font-bold text-white focus:outline-none tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
          </form>
        )}
      </div>
    </nav>
  );
}
