import SectionHeader from '../components/SectionHeader';
import { channelsData } from '../data';
import { ChevronDown } from 'lucide-react';

export default function ChannelsView() {
  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto w-full flex-grow">
      
      <div className="flex gap-4 mb-8">
         <button className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-md px-4 py-2 flex items-center gap-2 text-sm text-gray-300 font-medium hover:bg-[#222]">
           TV Genres <ChevronDown className="w-3 h-3" />
         </button>
         <button className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-md px-4 py-2 flex items-center gap-2 text-sm text-gray-300 font-medium hover:bg-[#222]">
           TV Years <ChevronDown className="w-3 h-3" />
         </button>
      </div>

      <SectionHeader title="Channels" />

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6 pt-6 border-t border-[#222]">
        {channelsData.map(channel => (
          <div 
            key={channel.name} 
            className="bg-[#161616] border border-[#2a2a2a] rounded-xl p-6 flex flex-col items-center justify-center gap-6 cursor-pointer hover:bg-[#1a1a1a] transition-colors aspect-square group"
          >
             <div className="flex-1 flex items-center justify-center">
               <span className={`text-2xl sm:text-3xl font-black tracking-tighter ${channel.color} group-hover:scale-110 transition-transform duration-300`}>
                 {channel.icon}
               </span>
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
