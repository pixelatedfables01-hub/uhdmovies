import React from 'react';
import { X, Facebook, Twitter, Smartphone } from 'lucide-react';
import toast from 'react-hot-toast';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  url: string;
  title: string;
}

export default function ShareModal({ isOpen, onClose, url, title }: ShareModalProps) {
  if (!isOpen) return null;

  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);

  const shareLinks = {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    twitter: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`,
    whatsapp: `https://api.whatsapp.com/send?text=${encodedTitle} ${encodedUrl}`,
    telegram: `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`,
  };

  const openPopup = (shareUrl: string) => {
    window.open(shareUrl, 'share-popup', 'width=600,height=400');
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(url);
    toast.success("Link copied to clipboard!");
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title,
          url,
        });
      } catch (err) {
        console.error("Error sharing", err);
      }
    } else {
        toast.error("Native share not supported on this device.");
    }
  }

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
      <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl w-full max-w-sm p-6 relative">
        <button onClick={onClose} className="absolute right-4 top-4 text-gray-400 hover:text-white">
          <X className="w-5 h-5" />
        </button>
        <h3 className="text-xl font-bold text-white mb-6">Share to</h3>
        <div className="grid grid-cols-4 gap-4 mb-6">
          <button onClick={() => openPopup(shareLinks.facebook)} className="flex flex-col items-center gap-2 group">
            <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white group-hover:scale-110 transition-transform">
              <Facebook className="w-6 h-6" />
            </div>
            <span className="text-xs text-gray-400">Facebook</span>
          </button>
          <button onClick={() => openPopup(shareLinks.twitter)} className="flex flex-col items-center gap-2 group">
            <div className="w-12 h-12 bg-sky-500 rounded-full flex items-center justify-center text-white group-hover:scale-110 transition-transform">
              <Twitter className="w-6 h-6" />
            </div>
            <span className="text-xs text-gray-400">Twitter</span>
          </button>
          <button onClick={() => openPopup(shareLinks.whatsapp)} className="flex flex-col items-center gap-2 group">
            <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center text-white group-hover:scale-110 transition-transform">
              {/* WhatsApp Icon */}
              <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24"><path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.714-.251-1.589-.965-1.113-.91-1.88-2.377-1.937-2.453-.056-.076-.463-.617-.463-1.177 0-.56.293-.836.398-.946.105-.109.228-.136.304-.136s.152 0 .228.003c.085.003.192.03.292.271.127.306.434 1.059.472 1.136.038.077.063.167.016.261-.047.094-.076.152-.152.242-.076.09-.161.198-.228.273-.075.084-.153.172-.063.327.09.155.4 1.662.593 1.954.193.292.385.346.54.436.156.09.247.076.338-.03.091-.106.393-.456.498-.613.106-.157.211-.131.353-.081.143.05 1.905.898 2.235 1.066.33.167.551.25.632.391.082.141.082.812-.062 1.217z"/></svg>
            </div>
            <span className="text-xs text-gray-400">WhatsApp</span>
          </button>
          
          <button onClick={handleNativeShare} className="flex flex-col items-center gap-2 group">
            <div className="w-12 h-12 bg-gray-700 rounded-full flex items-center justify-center text-white group-hover:scale-110 transition-transform">
              <Smartphone className="w-6 h-6" />
            </div>
            <span className="text-xs text-gray-400">More</span>
          </button>
          
        </div>
        <div className="flex items-center gap-2 bg-[#111] p-2 rounded-lg border border-[#333]">
          <input 
            type="text" 
            readOnly 
            value={url} 
            className="bg-transparent text-sm text-gray-400 flex-grow px-2 outline-none"
          />
          <button onClick={handleCopy} className="bg-red-700 hover:bg-red-600 text-white p-2 rounded transition-colors whitespace-nowrap text-sm font-medium">
            Copy
          </button>
        </div>
      </div>
    </div>
  );
}
