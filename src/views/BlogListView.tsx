import React, { useEffect } from 'react';
import { useBlogData } from '../firebase';
import SectionHeader from '../components/SectionHeader';
import { useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

export default function BlogListView() {
  const { data: allBlogs, loading } = useBlogData();
  const navigate = useNavigate();
  const [currentPage, setCurrentPage] = React.useState(1);
  const postsPerPage = 6;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const publishedBlogs = allBlogs.filter((b) => b.status === 'Published');

  const indexOfLastPost = currentPage * postsPerPage;
  const indexOfFirstPost = indexOfLastPost - postsPerPage;
  const currentPosts = publishedBlogs.slice(indexOfFirstPost, indexOfLastPost);
  const totalPages = Math.ceil(publishedBlogs.length / postsPerPage);

  const paginate = (pageNumber: number) => {
    setCurrentPage(pageNumber);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
    <div className="flex-grow bg-[#111111] min-h-screen pb-12 w-full pt-16">
      <Helmet>
        <title>MovieZen Blog | Movie & TV Streaming News</title>
        <meta name="description" content="Read the latest news, updates, and articles about your favorite movies and TV shows on MovieZen." />
        <script type="application/ld+json">
          {JSON.stringify(schemaOrg)}
        </script>
      </Helmet>
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div className="mb-8">
          <h1 className="text-3xl lg:text-4xl font-black text-white tracking-tight mb-2">MovieZen Blog</h1>
          <p className="text-gray-400">Tips, insights, and news from our experts</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center p-12">
            <div className="w-12 h-12 border-4 border-[#2a2a2a] border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : publishedBlogs.length > 0 ? (
          <div className="flex flex-col">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mt-8">
              {currentPosts.map((blog) => (
                <Link 
                  key={blog.id} 
                  to={`/blog/${blog.slug}`}
                  className="bg-[#111111] border border-[#2a2a2a] rounded-xl overflow-hidden hover:border-[#2a2a2a] transition-all cursor-pointer flex flex-col group block"
                >
                  {blog.imageUrl ? (
                    <div className="h-48 overflow-hidden">
                      <img src={blog.imageUrl} alt={blog.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
                    </div>
                  ) : (
                    <div className="h-48 bg-gradient-to-br from-red-900/20 to-black flex items-center justify-center">
                      <span className="text-red-900 font-bold text-4xl">MovieZen</span>
                    </div>
                  )}
                  
                  <div className="p-6 flex flex-col flex-grow">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="bg-[#222222]/20 text-red-600 text-xs font-bold px-2 py-1 rounded">Article</span>
                      <span className="text-gray-500 text-xs">{formatDate(blog.createdAt)}</span>
                    </div>
                    <h3 className="text-xl font-bold text-white mb-2 group-hover:text-red-600 transition-colors line-clamp-2">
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

            {totalPages > 1 && (
              <div className="flex justify-center items-center gap-2 mt-12">
                <button
                  onClick={() => paginate(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="px-4 py-2 rounded-lg bg-[#1a1a1a] border border-[#2a2a2a] text-white hover:bg-[#222222] disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium text-sm"
                >
                  Previous
                </button>
                
                <div className="flex gap-1">
                  {Array.from({ length: totalPages }).map((_, index) => (
                    <button
                      key={index}
                      onClick={() => paginate(index + 1)}
                      className={`w-10 h-10 rounded-lg border text-sm font-medium ${
                        currentPage === index + 1
                          ? 'bg-[#222222] border-[#2a2a2a] text-white'
                          : 'bg-[#1a1a1a] border-[#2a2a2a] text-gray-400 hover:bg-[#222222] hover:text-white'
                      } transition-colors flex items-center justify-center`}
                    >
                      {index + 1}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => paginate(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="px-4 py-2 rounded-lg bg-[#1a1a1a] border border-[#2a2a2a] text-white hover:bg-[#222222] disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium text-sm"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        ) : (
           <div className="text-center py-20 bg-[#111111] rounded-2xl border border-[#2a2a2a]">
             <h2 className="text-xl font-bold text-white mb-2">No articles found</h2>
             <p className="text-gray-400">Check back later for new updates.</p>
           </div>
        )}
      </div>
    </div>
  );
}
