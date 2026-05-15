import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Key, Save, Sparkles, AlertCircle, Film } from 'lucide-react';

export default function AdminSettings() {
  const [openRouterApiKey, setOpenRouterApiKey] = useState('');
  const [openRouterModel, setOpenRouterModel] = useState('google/gemini-2.5-flash');
  const [tmdbApiKey, setTmdbApiKey] = useState('');

  useEffect(() => {
    const key = localStorage.getItem('OPENROUTER_API_KEY');
    if (key) {
      setOpenRouterApiKey(key);
    }
    const model = localStorage.getItem('OPENROUTER_MODEL');
    if (model) {
      setOpenRouterModel(model);
    }
    const tmdbKey = localStorage.getItem('tmdbApiKey');
    if (tmdbKey) {
      setTmdbApiKey(tmdbKey);
    }
  }, []);

  const handleSaveToken = () => {
    const keyToSave = openRouterApiKey.trim();
    if (!keyToSave) {
      localStorage.removeItem('OPENROUTER_API_KEY');
      localStorage.removeItem('OPENROUTER_MODEL');
      toast.success('OpenRouter API Key removed.');
      return;
    }
    
    if (!keyToSave.startsWith('sk-or-')) {
      toast.error('Invalid OpenRouter API Key. It should start with "sk-or-".');
      return;
    }
    
    localStorage.setItem('OPENROUTER_API_KEY', keyToSave);
    localStorage.setItem('OPENROUTER_MODEL', openRouterModel.trim() || 'google/gemini-2.5-flash');
    toast.success('OpenRouter API Key & Model saved successfully!');
  };

  const handleSaveTmdbToken = () => {
    if (!tmdbApiKey.trim()) {
      localStorage.removeItem('tmdbApiKey');
      toast.success('TMDB API Key removed.');
      return;
    }
    localStorage.setItem('tmdbApiKey', tmdbApiKey.trim());
    toast.success('TMDB API Key saved successfully!');
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-black text-white uppercase tracking-tight">System Settings</h2>
      </div>

      <div className="bg-[#111111] border border-[#222222] rounded-2xl p-6 md:p-8">
        <div className="flex flex-col gap-6 max-w-2xl">
          <div className="flex flex-col space-y-2">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-500" />
              OpenRouter AI Integration
            </h3>
            <p className="text-sm text-gray-400 leading-relaxed">
              Set your OpenRouter API Key to enable AI-powered data generation. This allows the system to automatically generate highly optimized SEO titles, descriptions, accurate JSON-LD Schema markup, and high-quality article bodies to help your site rank #1 on Google.
            </p>
          </div>

          <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex gap-3 text-red-400">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="text-sm">
              <strong className="font-bold block mb-1">Important Note:</strong>
              Your API key is stored securely in your browser's local storage. It is directly sent to the OpenRouter API endpoint.
            </div>
          </div>

          <div className="space-y-4">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block">
              OpenRouter API Key
            </label>
            <div className="flex gap-4">
              <div className="relative flex-grow">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Key className="h-5 w-5 text-gray-500" />
                </div>
                <input
                  type="password"
                  value={openRouterApiKey}
                  onChange={(e) => setOpenRouterApiKey(e.target.value)}
                  className="w-full bg-[#1a1a1a] border border-[#333] rounded-xl text-white pl-11 pr-4 py-3 text-sm focus:outline-none focus:border-purple-500 focus:bg-[#222] transition-colors"
                  placeholder="sk-or-v1-..."
                />
              </div>
            </div>
            
            <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block mt-4">
              OpenRouter Model
            </label>
            <div className="flex gap-4">
              <div className="relative flex-grow">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Sparkles className="h-5 w-5 text-gray-500" />
                </div>
                <input
                  type="text"
                  value={openRouterModel}
                  onChange={(e) => setOpenRouterModel(e.target.value)}
                  className="w-full bg-[#1a1a1a] border border-[#333] rounded-xl text-white pl-11 pr-4 py-3 text-sm focus:outline-none focus:border-purple-500 focus:bg-[#222] transition-colors"
                  placeholder="e.g. google/gemini-2.5-flash"
                />
              </div>
              <button
                onClick={handleSaveToken}
                className="bg-purple-600 hover:bg-purple-500 text-white px-6 py-3 rounded-xl font-bold text-sm transition-colors flex items-center gap-2 shadow-lg shadow-purple-900/20 whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                Save AI Settings
              </button>
            </div>
            <p className="text-xs text-gray-500">
              Get an API key from <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">OpenRouter Settings</a>. Find models on the <a href="https://openrouter.ai/docs#models" target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">Docs page</a>.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-6 max-w-2xl mt-12 border-t border-[#222222] pt-8">
          <div className="flex flex-col space-y-2">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Film className="w-5 h-5 text-blue-500" />
              TMDB API Integration
            </h3>
            <p className="text-sm text-gray-400 leading-relaxed">
              Set your TMDB API Key to automatically fetch movie and TV show titles, descriptions, cast, posters, and background images directly from The Movie Database (TMDB).
            </p>
          </div>

          <div className="space-y-4">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block">
              TMDB API Key
            </label>
            <div className="flex gap-4">
              <div className="relative flex-grow">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Key className="h-5 w-5 text-gray-500" />
                </div>
                <input
                  type="password"
                  value={tmdbApiKey}
                  onChange={(e) => setTmdbApiKey(e.target.value)}
                  className="w-full bg-[#1a1a1a] border border-[#333] rounded-xl text-white pl-11 pr-4 py-3 text-sm focus:outline-none focus:border-blue-500 focus:bg-[#222] transition-colors"
                  placeholder="eyJhbG..."
                />
              </div>
              <button
                onClick={handleSaveTmdbToken}
                className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-xl font-bold text-sm transition-colors flex items-center gap-2 shadow-lg shadow-blue-900/20 whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                Save Key
              </button>
            </div>
            <p className="text-xs text-gray-500">
              Get an API key for free from <a href="https://developer.themoviedb.org/docs/getting-started" target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">TMDB Developers</a>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
