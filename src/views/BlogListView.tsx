import React, { useEffect } from 'react';
import { useBlogData } from '../firebase';
import SectionHeader from '../components/SectionHeader';
import { useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

export default function BlogListView() {
  const { data: allBlogs, loading } = useBlogData();
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const publishedBlogs = allBlogs.filter((b) => b.status === 'Published');

  const formatDate = (timestamp?: any) => {
    if (!timestamp) return "";
    try {
      const date = typeof timestamp.toDate === 'function' ? timestamp.toDate() : new Date(timestamp);
      return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
    } catch {
      return "";
    }
  };

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  const schemaOrg = {
    "@context": "https://schema.org",
    "@type": "Blog",
    "name": "MovieZen Blog",
    "description": "Read the latest news, updates, and articles about your favorite movies and TV shows on MovieZen.",
    "url": currentUrl,
  };

  return (
    <div className="flex-grow bg-[#0a0a0a] min-h-screen pb-12 w-full pt-16">
      <Helmet>
        <title>MovieZen Blog | Movie & TV Streaming News</title>
        <meta name="description" content="Read the latest news, updates, and articles about your favorite movies and TV shows on MovieZen." />
        <script type="application/ld+json">
          {JSON.stringify(schemaOrg)}
        </script>
      </Helmet>
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <SectionHeader title="MovieZen Blog" subtitle="Tips, insights, and news from our experts" />

        {loading ? (
          <div className="flex items-center justify-center p-12">
            <div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : publishedBlogs.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mt-8">
            {publishedBlogs.map((blog) => (
              <Link 
                key={blog.id} 
                to={`/blog/${blog.slug}`}
                className="bg-[#111] border border-[#222] rounded-xl overflow-hidden hover:border-[#333] transition-all cursor-pointer flex flex-col group block"
              >
                {blog.imageUrl ? (
                  <div className="h-48 overflow-hidden">
                    <img src={blog.imageUrl} alt={blog.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  </div>
                ) : (
                  <div className="h-48 bg-gradient-to-br from-red-900/20 to-black flex items-center justify-center">
                    <span className="text-red-900 font-bold text-4xl">MovieZen</span>
                  </div>
                )}
                
                <div className="p-6 flex flex-col flex-grow">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="bg-red-600/20 text-red-500 text-xs font-bold px-2 py-1 rounded">Article</span>
                    <span className="text-gray-500 text-xs">{formatDate(blog.createdAt)}</span>
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2 group-hover:text-red-500 transition-colors line-clamp-2">
                    {blog.title}
                  </h3>
                  {blog.excerpt && (
                    <p className="text-gray-400 text-sm line-clamp-3 mb-4 flex-grow">
                      {blog.excerpt}
                    </p>
                  )}
                  <div className="mt-auto flex items-center gap-2 text-sm text-gray-500 font-medium">
                    <span>By {blog.author || 'Admin'}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
           <div className="text-center py-20 bg-[#111] rounded-2xl border border-[#222]">
             <h2 className="text-xl font-bold text-white mb-2">No articles found</h2>
             <p className="text-gray-400">Check back later for new updates.</p>
           </div>
        )}
      </div>
    </div>
  );
}
