import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || 'placeholder';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function test() {
  const res = await supabase.from('media').insert([
    {
      title: 'Inception',
      type: 'MOVIE',
      image_url: 'https://image.tmdb.org/t/p/w500/9gk7adHYeDvHkCSEqAvQNLV5Uge.jpg',
      rating: '8.8',
      year: '2010',
      genre: 'Action, Sci-Fi',
      custom_slug: 'inception-2010',
      stream_url: 'https://example.com/stream'
    }
  ]);
  console.log('Insert Result:', res);
}
test();
