-- Complete Idempotent Supabase Schema, RLS Policies, and Storage Setup for MovieZen Admin Panel
-- Paste and run this in your Supabase Dashboard -> SQL Editor

-- 0. Create Tables
CREATE TABLE IF NOT EXISTS public.media (
  id text PRIMARY KEY,
  title text NOT NULL,
  type text NOT NULL,
  image_url text,
  rating text,
  year text,
  quality text,
  genre text,
  country text,
  network text,
  description text,
  cast_list jsonb,
  seasons jsonb,
  featured boolean DEFAULT false,
  trending boolean DEFAULT false,
  custom_slug text,
  stream_url text,
  banner_url text,
  downloads jsonb,
  players jsonb,
  subtitles jsonb,
  created_at timestamptz DEFAULT now()
);

-- Ensure optional columns exist on pre-existing media tables
ALTER TABLE public.media ADD COLUMN IF NOT EXISTS banner_url text;
ALTER TABLE public.media ADD COLUMN IF NOT EXISTS downloads jsonb;
ALTER TABLE public.media ADD COLUMN IF NOT EXISTS players jsonb;
ALTER TABLE public.media ADD COLUMN IF NOT EXISTS subtitles jsonb;

CREATE TABLE IF NOT EXISTS public.collections (
  id text PRIMARY KEY,
  title text NOT NULL,
  slug text NOT NULL,
  description text DEFAULT '',
  backdrop_url text DEFAULT '',
  poster_url text DEFAULT '',
  category text DEFAULT 'Curated',
  featured boolean DEFAULT false,
  item_ids jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.blog_posts (
  id text PRIMARY KEY,
  title text NOT NULL,
  slug text,
  content text,
  excerpt text,
  image_url text,
  author text,
  status text,
  seo_title text,
  meta_description text,
  keywords jsonb,
  related_media_ids jsonb,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.settings (
  id text PRIMARY KEY,
  ad_direct_link text,
  telegram_link text,
  discord_link text,
  facebook_link text,
  ad_banner_header text,
  ad_banner_header_mobile text,
  ad_banner_watch_top text,
  ad_banner_watch_top_mobile text,
  ad_banner_watch_bottom text,
  ad_banner_watch_bottom_mobile text,
  ad_banner_in_feed text,
  ad_banner_in_feed_mobile text,
  ad_banner_footer text,
  ad_banner_footer_mobile text,
  show_ad_placeholders boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS telegram_link text;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS discord_link text;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS facebook_link text;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS ad_banner_header text;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS ad_banner_header_mobile text;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS ad_banner_watch_top text;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS ad_banner_watch_top_mobile text;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS ad_banner_watch_bottom text;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS ad_banner_watch_bottom_mobile text;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS ad_banner_in_feed text;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS ad_banner_in_feed_mobile text;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS ad_banner_footer text;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS ad_banner_footer_mobile text;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS show_ad_placeholders boolean DEFAULT true;

CREATE TABLE IF NOT EXISTS public.reports (
  id text PRIMARY KEY,
  user_id text,
  media_item_id text,
  reason text,
  details text,
  status text DEFAULT 'pending',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.submissions (
  id text PRIMARY KEY,
  username_or_email text,
  user_id text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.watchlist (
  id text PRIMARY KEY,
  user_id text,
  media_item_id text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.favorites (
  id text PRIMARY KEY,
  user_id text,
  media_item_id text,
  created_at timestamptz DEFAULT now()
);

-- 1. Enable Row Level Security
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watchlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

-- 2. Public Read Policies
DROP POLICY IF EXISTS "Allow public read access to media" ON public.media;
CREATE POLICY "Allow public read access to media" ON public.media FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public read access to collections" ON public.collections;
CREATE POLICY "Allow public read access to collections" ON public.collections FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public read access to settings" ON public.settings;
CREATE POLICY "Allow public read access to settings" ON public.settings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public read access to blog_posts" ON public.blog_posts;
CREATE POLICY "Allow public read access to blog_posts" ON public.blog_posts FOR SELECT USING (true);

-- 3. Admin & App Read/Write Policies
DROP POLICY IF EXISTS "Allow all actions on media" ON public.media;
CREATE POLICY "Allow all actions on media" ON public.media FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all actions on collections" ON public.collections;
CREATE POLICY "Allow all actions on collections" ON public.collections FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all actions on blog_posts" ON public.blog_posts;
CREATE POLICY "Allow all actions on blog_posts" ON public.blog_posts FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all actions on settings" ON public.settings;
CREATE POLICY "Allow all actions on settings" ON public.settings FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all actions on reports" ON public.reports;
CREATE POLICY "Allow all actions on reports" ON public.reports FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all actions on submissions" ON public.submissions;
CREATE POLICY "Allow all actions on submissions" ON public.submissions FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all actions on watchlist" ON public.watchlist;
CREATE POLICY "Allow all actions on watchlist" ON public.watchlist FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all actions on favorites" ON public.favorites;
CREATE POLICY "Allow all actions on favorites" ON public.favorites FOR ALL USING (true) WITH CHECK (true);

-- 4. Storage Bucket ('files') for Poster, Banner & Subtitle Uploads
INSERT INTO storage.buckets (id, name, public)
VALUES ('files', 'files', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read access for files" ON storage.objects;
CREATE POLICY "Public read access for files" ON storage.objects FOR SELECT USING (bucket_id = 'files');

DROP POLICY IF EXISTS "Allow upload to files bucket" ON storage.objects;
CREATE POLICY "Allow upload to files bucket" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'files');

DROP POLICY IF EXISTS "Allow update to files bucket" ON storage.objects;
CREATE POLICY "Allow update to files bucket" ON storage.objects FOR UPDATE USING (bucket_id = 'files');

DROP POLICY IF EXISTS "Allow delete from files bucket" ON storage.objects;
CREATE POLICY "Allow delete from files bucket" ON storage.objects FOR DELETE USING (bucket_id = 'files');

-- 5. Default Settings Row
INSERT INTO public.settings (id, ad_direct_link)
VALUES ('global', '')
ON CONFLICT (id) DO NOTHING;
