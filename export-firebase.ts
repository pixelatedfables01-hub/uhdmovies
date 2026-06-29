import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import fs from 'fs';

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function exportData() {
  console.log('Fetching from Firebase...');
  const mediaSnapshot = await getDocs(collection(db, 'media'));
  const mediaItems = mediaSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  
  console.log(`Found ${mediaItems.length} media items.`);
  
  let sql = 'INSERT INTO public.media (id, title, type, image_url, rating, year, genre, network, description, custom_slug, stream_url, featured, trending) VALUES\n';
  
  const escapeSql = (str) => {
    if (str === null || str === undefined) return 'NULL';
    if (typeof str === 'boolean') return str ? 'true' : 'false';
    if (typeof str === 'number') return str;
    return "'" + String(str).replace(/'/g, "''") + "'";
  };

  const values = mediaItems.map(item => {
    return `(${escapeSql(item.id)}, ${escapeSql(item.title)}, ${escapeSql(item.type)}, ${escapeSql(item.imageUrl)}, ${escapeSql(item.rating)}, ${escapeSql(item.year)}, ${escapeSql(item.genre)}, ${escapeSql(item.network)}, ${escapeSql(item.description)}, ${escapeSql(item.slug)}, ${escapeSql(item.videoUrl)}, ${escapeSql(item.featured)}, ${escapeSql(item.trending)})`;
  });
  
  if (values.length > 0) {
      sql += values.join(',\n') + ';\n';
      fs.writeFileSync('./supabase_import.sql', sql);
      console.log('Exported to supabase_import.sql');
  } else {
      console.log('No data found to export.');
  }
}
exportData().catch(console.error);
