-- 1. Enable Row Level Security (If not already enabled)
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watchlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

-- 2. Allow public read access to media, settings, and blog posts
CREATE POLICY "Allow public read access to media" ON public.media FOR SELECT USING (true);
CREATE POLICY "Allow public read access to settings" ON public.settings FOR SELECT USING (true);
CREATE POLICY "Allow public read access to blog_posts" ON public.blog_posts FOR SELECT USING (true);

-- 3. Allow Admin/authenticated users to insert, update, delete
-- Note: Replace this with proper authenticated roles if needed. 
-- This allows anyone to insert for now, so you can add movies easily.
CREATE POLICY "Allow all actions on media" ON public.media FOR ALL USING (true);
CREATE POLICY "Allow all actions on blog_posts" ON public.blog_posts FOR ALL USING (true);
CREATE POLICY "Allow all actions on settings" ON public.settings FOR ALL USING (true);
CREATE POLICY "Allow all actions on reports" ON public.reports FOR ALL USING (true);
CREATE POLICY "Allow all actions on watchlist" ON public.watchlist FOR ALL USING (true);
CREATE POLICY "Allow all actions on favorites" ON public.favorites FOR ALL USING (true);

-- 4. Insert some sample data to check if cards appear
INSERT INTO public.media (id, title, type, image_url, rating, year, genre, network, description, custom_slug, stream_url, featured, trending)
VALUES 
('sample_m1', 'Sample Movie 1', 'MOVIE', 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=800&q=80', '8.5', '2023', 'Action', '', 'This is a sample movie description', 'sample-movie-1', '', true, true),
('sample_m2', 'Sample TV Show', 'TV_SHOW', 'https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?w=800&q=80', '9.0', '2024', 'Drama', 'Netflix', 'This is a sample tv show description', 'sample-tv-show', '', true, true)
ON CONFLICT DO NOTHING;
