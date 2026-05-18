import React, { useEffect } from 'react';
import { useBlogData, useMediaData } from '../firebase';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import ReactMarkdown from 'react-markdown';
import { ChevronRight, ArrowLeft } from 'lucide-react';
import MovieCard from '../components/MovieCard';

export default function BlogPostView() {
  const { slug } = useParams<{ slug: string }>();
  const { data: allBlogs, loading } = useBlogData();
  const { data: allMedia } = useMediaData();
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (loading) {
    return (
      <div className="flex-grow flex flex-col items-center justify-center min-h-[50vh] bg-[#0a0a0a] pt-16">
        <div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const blog = allBlogs.find(b => b.slug === slug && b.status === "Published");

  if (!blog) {
    return (
      <div className="flex-grow flex flex-col items-center justify-center min-h-[50vh] bg-[#0a0a0a] pt-16">
        <h2 className="text-2xl font-bold text-white mb-4">Article Not Found</h2>
        <button onClick={() => navigate('/blog')} className="text-red-500 hover:underline">
          Return to Blog
        </button>
      </div>
    );
  }

  const relatedMedia = allMedia.filter(m => (blog.relatedMediaIds || []).includes(m.id));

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
  const pageTitle = blog.seoTitle || `${blog.title} | MovieZen Blog`;
  const metaDescription = blog.metaDescription || blog.excerpt || "";

  const schemaOrg = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": pageTitle,
    "image": blog.imageUrl || "",
    "author": {
      "@type": "Person",
      "name": blog.author || "MovieZen Admin"
    },
    "description": metaDescription,
    "datePublished": blog.createdAt ? new Date(typeof blog.createdAt.toDate === 'function' ? blog.createdAt.toDate() : blog.createdAt).toISOString() : ""
  };

  return (
    <div className="flex-grow bg-[#0a0a0a] min-h-screen pb-20 w-full pt-16">
      <Helmet>
        <title>{pageTitle}</title>
        {metaDescription && <meta name="description" content={metaDescription} />}
        {blog.keywords && blog.keywords.length > 0 && <meta name="keywords" content={blog.keywords.join(', ')} />}
        
        <meta property="og:type" content="article" />
        <meta property="og:title" content={pageTitle} />
        {metaDescription && <meta property="og:description" content={metaDescription} />}
        {blog.imageUrl && <meta property="og:image" content={blog.imageUrl} />}
        <meta property="og:url" content={currentUrl} />
        
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={pageTitle} />
        {metaDescription && <meta name="twitter:description" content={metaDescription} />}
        {blog.imageUrl && <meta name="twitter:image" content={blog.imageUrl} />}

        <script type="application/ld+json">
          {JSON.stringify(schemaOrg)}
        </script>
      </Helmet>

      {/* Header Banner */}
      <div className="w-full relative bg-[#111] border-b border-[#222]">
        {blog.imageUrl && (
          <div className="absolute inset-0">
            <img src={blog.imageUrl} alt={blog.keywords?.[0] || blog.title} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/80 to-transparent" />
          </div>
        )}
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-12">
          <div className="flex items-center gap-2 mb-6 text-sm">
            <Link to="/" className="text-gray-400 hover:text-white transition">Home</Link>
            <ChevronRight className="w-4 h-4 text-gray-600" />
            <Link to="/blog" className="text-gray-400 hover:text-white transition">Blog</Link>
            <ChevronRight className="w-4 h-4 text-gray-600" />
            <span className="text-red-500 truncate">{blog.title}</span>
          </div>

          <h1 className="text-4xl md:text-5xl font-black text-white mb-6 leading-tight">
            {blog.title}
          </h1>

          {blog.excerpt && (
            <p className="text-xl text-gray-300 md:leading-relaxed max-w-3xl mb-8">
              {blog.excerpt}
            </p>
          )}

          <div className="flex items-center gap-4 text-gray-400">
             <div className="flex items-center gap-2">
               <div className="w-10 h-10 rounded-full bg-[#222] flex items-center justify-center font-bold text-white uppercase select-none">
                 {(blog.author || 'M').charAt(0)}
               </div>
               <div>
                  <div className="text-white font-medium">{blog.author || 'MovieZen'}</div>
                  <div className="text-sm">{formatDate(blog.createdAt)}</div>
               </div>
             </div>
          </div>
        </div>
      </div>

      {/* Content Area */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
         <article className="prose prose-invert prose-red max-w-none prose-headings:font-bold prose-a:text-red-500 hover:prose-a:text-red-400 prose-img:rounded-xl">
           <ReactMarkdown>{blog.content}</ReactMarkdown>
         </article>

         {/* Related Media Carousel */}
         {relatedMedia.length > 0 && (
           <div className="mt-16 pt-8 border-t border-[#222]">
             <h3 className="text-2xl font-bold text-white mb-6">Related Media</h3>
             <div className="flex overflow-x-auto gap-4 pb-4 snap-x snap-mandatory scrollbar-hide">
               {relatedMedia.map(item => (
                 <div key={item.id} className="min-w-[160px] sm:min-w-[200px] md:min-w-[240px] snap-start shrink-0">
                   <MovieCard 
                     item={item} 
                     onClick={() => navigate(`/${item.type === 'MOVIE' ? 'movie' : 'tv'}/${item.slug || item.id}`)} 
                   />
                 </div>
               ))}
             </div>
           </div>
         )}
      </div>
    </div>
  );
}
