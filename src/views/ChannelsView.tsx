import SectionHeader from "../components/SectionHeader";
import { channelsData } from "../data";
import { ChevronDown } from "lucide-react";

export default function ChannelsView() {
  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto w-full flex-grow">
      <div className="flex gap-4 mb-8">
        <div className="relative">
          <select className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-md pl-4 pr-10 py-2 text-sm text-gray-300 font-medium hover:bg-[#222] appearance-none focus:outline-none cursor-pointer">
            <option>TV Genres</option>
            <option value="Action">Action</option>
            <option value="Comedy">Comedy</option>
            <option value="Drama">Drama</option>
            <option value="Sci-Fi">Sci-Fi</option>
          </select>
          <ChevronDown className="w-3 h-3 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
        <div className="relative">
          <select className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-md pl-4 pr-10 py-2 text-sm text-gray-300 font-medium hover:bg-[#222] appearance-none focus:outline-none cursor-pointer">
            <option>TV Years</option>
            <option value="2026">2026</option>
            <option value="2025">2025</option>
            <option value="2024">2024</option>
            <option value="2023">2023</option>
          </select>
          <ChevronDown className="w-3 h-3 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      <SectionHeader title="Channels" />

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6 pt-6 border-t border-[#222]">
        {channelsData.map((channel: any) => (
          <div
            key={channel.name}
            className="bg-[#161616] border border-[#2a2a2a] rounded-xl p-6 flex flex-col items-center justify-center gap-6 cursor-pointer hover:bg-[#1a1a1a] transition-colors aspect-square group"
          >
            <div className="flex-1 flex items-center justify-center p-2 w-full h-full">
              <img
                src={channel.logoUrl}
                alt={channel.name}
                referrerPolicy="no-referrer"
                className={`max-w-full max-h-16 object-contain group-hover:scale-110 transition-transform duration-300 ${channel.invert ? "filter invert brightness-0" : ""}`}
                loading="lazy"
              />
            </div>
            <span className="text-sm font-bold text-white tracking-wide">
              {channel.name}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
