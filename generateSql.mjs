import fs from 'fs';

const rawData = fs.readFileSync('firebase-export.json', 'utf8');
const data = JSON.parse(rawData);

let sql = `-- Supabase Schema and Data Migration\n\n`;

// 1. Media
sql += `CREATE TABLE IF NOT EXISTS public.media (
  id TEXT PRIMARY KEY,
  title TEXT,
  type TEXT,
  image_url TEXT,
  rating TEXT,
  year TEXT,
  quality TEXT,
  genre TEXT,
  country TEXT,
  network TEXT,
  description TEXT,
  cast_list JSONB,
  seasons JSONB,
  featured BOOLEAN,
  trending BOOLEAN,
  custom_slug TEXT,
  stream_url TEXT,
  banner_url TEXT,
  downloads JSONB,
  players JSONB,
  subtitles JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);\n\n`;

// 2. Blogs
sql += `CREATE TABLE IF NOT EXISTS public.blogs (
  id TEXT PRIMARY KEY,
  title TEXT,
  slug TEXT,
  excerpt TEXT,
  content TEXT,
  image_url TEXT,
  author TEXT,
  published_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);\n\n`;

// 3. Reports
sql += `CREATE TABLE IF NOT EXISTS public.reports (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  media_item_id TEXT,
  reason TEXT,
  details TEXT,
  status TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);\n\n`;

// 4. Submissions
sql += `CREATE TABLE IF NOT EXISTS public.submissions (
  id TEXT PRIMARY KEY,
  username_or_email TEXT,
  user_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);\n\n`;

// 5. Watchlist
sql += `CREATE TABLE IF NOT EXISTS public.watchlist (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  media_item_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);\n\n`;

// 6. Favorites
sql += `CREATE TABLE IF NOT EXISTS public.favorites (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  media_item_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);\n\n`;

// 7. Settings
sql += `CREATE TABLE IF NOT EXISTS public.settings (
  id TEXT PRIMARY KEY,
  ad_direct_link TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);\n\n`;

// Helper to escape strings
const escapeStr = (str) => {
  if (str === null || str === undefined) return 'NULL';
  if (typeof str === 'boolean') return str ? 'TRUE' : 'FALSE';
  if (typeof str === 'number') return str;
  if (typeof str === 'object') return \`'\${JSON.stringify(str).replace(/'/g, "''")}'::jsonb\`;
  return \`'\${String(str).replace(/'/g, "''")}'\`;
};

// Generate Inserts
const generateInserts = (tableName, items, columns, mapping) => {
  if (!items || items.length === 0) return '';
  let res = \`-- Insert data for \${tableName}\\n\`;
  for (const item of items) {
    const values = columns.map(col => escapeStr(mapping(col, item)));
    res += \`INSERT INTO public.\${tableName} (\${columns.join(', ')}) VALUES (\${values.join(', ')}) ON CONFLICT (id) DO NOTHING;\\n\`;
  }
  res += '\\n';
  return res;
};

if (data.media) {
  sql += generateInserts('media', data.media, 
    ['id', 'title', 'type', 'image_url', 'rating', 'year', 'quality', 'genre', 'country', 'network', 'description', 'cast_list', 'seasons', 'featured', 'trending', 'custom_slug', 'stream_url', 'banner_url', 'downloads', 'players', 'subtitles'],
    (col, item) => {
      if (col === 'image_url') return item.imageUrl;
      if (col === 'cast_list') return item.cast || [];
      if (col === 'custom_slug') return item.customSlug;
      if (col === 'stream_url') return item.streamUrl;
      return item[col];
    }
  );
}

if (data.blogs) {
  sql += generateInserts('blogs', data.blogs,
    ['id', 'title', 'slug', 'excerpt', 'content', 'image_url', 'author'],
    (col, item) => {
      if (col === 'image_url') return item.imageUrl;
      return item[col];
    }
  );
}

// ... more if needed

fs.writeFileSync('supabase-setup.sql', sql);
console.log('Generated supabase-setup.sql');
