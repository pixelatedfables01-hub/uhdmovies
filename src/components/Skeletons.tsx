import React from "react";

export function HomeSkeleton() {
  return (
    <div className="flex-grow flex flex-col items-center pt-8 sm:pt-12 pb-12 px-4 sm:px-6 md:px-8 bg-[#111111] min-h-[calc(100vh-140px)] animate-pulse">
      <div className="h-9 w-80 max-w-full bg-white/10 rounded-xl mb-5" />
      <div className="h-14 w-full max-w-3xl bg-[#1a1a1a] border border-[#2a2a2a] rounded-full mb-10" />
      <div className="w-full max-w-[1600px] mx-auto space-y-10">
        <div>
          <div className="h-7 w-44 bg-white/10 rounded-lg mb-4" />
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 sm:gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-[2/3] rounded-lg bg-[#1a1a1a] border border-white/5" />
            ))}
          </div>
        </div>
        <div>
          <div className="h-7 w-48 bg-white/10 rounded-lg mb-4" />
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 sm:gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-[2/3] rounded-lg bg-[#1a1a1a] border border-white/5" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CatalogSkeleton({ withHero = true }: { withHero?: boolean }) {
  return (
    <div className="p-4 sm:p-6 md:p-10 max-w-[1600px] mx-auto w-full flex-grow animate-pulse">
      {withHero && (
        <div className="w-full h-[320px] sm:h-[420px] rounded-2xl bg-[#1a1a1a] border border-white/5 mb-10" />
      )}
      <div className="h-24 w-full rounded-2xl bg-[#161618] border border-white/5 mb-8" />
      <div className="h-7 w-48 bg-white/10 rounded-lg mb-6" />
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 sm:gap-4">
        {Array.from({ length: 16 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <div className="aspect-[2/3] rounded-lg bg-[#1a1a1a] border border-white/5" />
            <div className="h-4 w-3/4 bg-white/10 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function WatchSkeleton() {
  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto w-full flex-grow flex flex-col items-center animate-pulse">
      <div className="w-full max-w-6xl flex flex-col gap-6">
        <div className="h-5 w-56 bg-white/10 rounded" />
        <div className="w-full aspect-video rounded-xl bg-[#161618] border border-[#2a2a2a]" />
        <div className="h-14 w-full rounded-lg bg-[#161618] border border-[#2a2a2a]" />
        <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-6 md:p-8 flex flex-col md:flex-row gap-8">
          <div className="w-40 sm:w-56 aspect-[2/3] rounded-lg bg-[#222222] shrink-0 mx-auto md:mx-0" />
          <div className="flex-1 space-y-4">
            <div className="h-9 w-2/3 bg-white/10 rounded" />
            <div className="h-4 w-1/2 bg-white/5 rounded" />
            <div className="h-24 w-full bg-white/5 rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function CollectionsSkeleton() {
  return (
    <div className="flex-grow flex flex-col w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-pulse">
      <div className="h-10 w-72 bg-white/10 rounded-lg mb-3" />
      <div className="h-5 w-96 max-w-full bg-white/5 rounded mb-8" />
      <div className="h-[340px] w-full rounded-3xl bg-[#18181b] border border-white/5 mb-10" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-72 rounded-2xl bg-[#161618] border border-[#2a2a2a]" />
        ))}
      </div>
    </div>
  );
}

export function ActorSkeleton() {
  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto w-full flex-grow animate-pulse">
      <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl p-6 md:p-8 mb-8 flex flex-col sm:flex-row items-center gap-6">
        <div className="w-28 h-28 md:w-32 md:h-32 rounded-full bg-[#222222] shrink-0" />
        <div className="flex-1 space-y-3 w-full">
          <div className="h-8 w-56 bg-white/10 rounded" />
          <div className="h-4 w-72 max-w-full bg-white/5 rounded" />
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 sm:gap-4">
        {Array.from({ length: 16 }).map((_, i) => (
          <div key={i} className="aspect-[2/3] rounded-lg bg-[#1a1a1a] border border-white/5" />
        ))}
      </div>
    </div>
  );
}

export function WatchlistSkeleton() {
  return (
    <div className="flex-grow w-full max-w-[1600px] mx-auto px-4 sm:px-6 md:px-10 py-8 md:py-12 animate-pulse">
      <div className="h-36 w-full rounded-2xl bg-[#181818] border border-white/10 mb-8" />
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 sm:gap-4">
        {Array.from({ length: 16 }).map((_, i) => (
          <div key={i} className="aspect-[2/3] rounded-lg bg-[#1a1a1a] border border-white/5" />
        ))}
      </div>
    </div>
  );
}

export function AdminSkeleton() {
  return (
    <div className="flex-grow flex flex-col md:flex-row w-full bg-[#111111] min-h-[calc(100vh-80px)] animate-pulse">
      <div className="w-full md:w-64 shrink-0 border-r border-[#2a2a2a] p-4 space-y-3 pt-8">
        <div className="h-8 w-40 bg-white/10 rounded mb-6" />
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="h-11 w-full bg-white/5 rounded-xl" />
        ))}
      </div>
      <div className="flex-grow p-6 md:p-10 space-y-6">
        <div className="h-8 w-56 bg-white/10 rounded" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white/5 border border-white/10" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-white/5 border border-white/10" />
      </div>
    </div>
  );
}

export function SectionSpinner({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="w-full py-10 flex items-center justify-center gap-3 text-gray-400 text-sm">
      <div className="w-5 h-5 border-2 border-green-600/40 border-t-green-600 rounded-full animate-spin" />
      <span>{label}</span>
    </div>
  );
}
