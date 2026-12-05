import { useState, useEffect } from 'react';
import { MediaCollection, MediaItem } from '../types';
import { firestoreDb, supabase } from '../firebase';
import { collection, getDocs, doc, setDoc, deleteDoc, query, orderBy } from 'firebase/firestore';

export const DEFAULT_COLLECTIONS: MediaCollection[] = [
  {
    id: 'col-mcu-saga',
    title: 'Marvel Cinematic Universe Essentials',
    slug: 'mcu-essentials',
    description: 'Relive the most legendary superhero battles, universe crossovers, and universe-shattering stakes from the Marvel Cinematic Universe.',
    backdropUrl: 'https://images.unsplash.com/photo-1635805737707-575885ab0820?auto=format&fit=crop&w=1920&q=80',
    posterUrl: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=600&q=80',
    category: 'Franchise',
    featured: true,
    itemIds: [],
    createdAt: new Date().toISOString()
  },
  {
    id: 'col-nolan-mindbenders',
    title: 'Christopher Nolan: Architectural Cinema',
    slug: 'nolan-mindbenders',
    description: 'Time dilation, dreams within dreams, black holes, and fractured memories from the master of modern cinematic intellect.',
    backdropUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1920&q=80',
    posterUrl: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=600&q=80',
    category: 'Director Spotlight',
    featured: true,
    itemIds: [],
    createdAt: new Date().toISOString()
  },
  {
    id: 'col-high-octane-action',
    title: 'Adrenaline Rush: Pure Action & Heists',
    slug: 'adrenaline-action',
    description: 'High-speed chases, heart-pounding combat, and relentless momentum that will keep you on the edge of your seat from opening to credits.',
    backdropUrl: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=1920&q=80',
    posterUrl: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=600&q=80',
    category: 'Genre Essentials',
    featured: false,
    itemIds: [],
    createdAt: new Date().toISOString()
  },
  {
    id: 'col-binge-crime-tv',
    title: 'Golden Age of Crime & Mystery Series',
    slug: 'crime-mystery-series',
    description: 'Complex antiheroes, dark syndicates, gripping detective mysteries, and morally ambiguous tales you can’t stop watching.',
    backdropUrl: 'https://images.unsplash.com/photo-1478760329108-5c3ed9d495a0?auto=format&fit=crop&w=1920&q=80',
    posterUrl: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=600&q=80',
    category: 'Binge-Worthy',
    featured: false,
    itemIds: [],
    createdAt: new Date().toISOString()
  },
  {
    id: 'col-sci-fi-odyssey',
    title: 'Deep Space & Cyberpunk Odysseys',
    slug: 'sci-fi-odysseys',
    description: 'Distant galaxies, dystopian mega-cities, artificial intelligence, and existential voyages across cosmic frontiers.',
    backdropUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1920&q=80',
    posterUrl: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=600&q=80',
    category: 'Sci-Fi Universe',
    featured: false,
    itemIds: [],
    createdAt: new Date().toISOString()
  }
];

const STORAGE_KEY = 'moviezen_curated_collections';

function getStoredCollections(): MediaCollection[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Failed to parse stored collections:', e);
  }
  return DEFAULT_COLLECTIONS;
}

function saveStoredCollections(collections: MediaCollection[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(collections));
  } catch (e) {
    console.warn('Failed to save collections to localStorage:', e);
  }
}

export function useCollections() {
  const [collections, setCollections] = useState<MediaCollection[]>(getStoredCollections);
  const [loading, setLoading] = useState(false);

  const fetchCollections = async () => {
    setLoading(true);
    let remoteCollections: MediaCollection[] = [];

    // Try Firestore first if available
    if (firestoreDb) {
      try {
        const colRef = collection(firestoreDb, 'collections');
        const snap = await getDocs(colRef);
        if (!snap.empty) {
          remoteCollections = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as any),
          })) as MediaCollection[];
        }
      } catch (err) {
        // Fallback silently if firestore rules or offline
      }
    }

    // Try Supabase if Firestore returned empty
    if (remoteCollections.length === 0 && supabase) {
      try {
        const { data, error } = await supabase.from('collections').select('*');
        if (!error && data && data.length > 0) {
          remoteCollections = data.map((d) => ({
            id: d.id,
            title: d.title,
            slug: d.slug,
            description: d.description,
            backdropUrl: d.backdrop_url || d.backdropUrl,
            posterUrl: d.poster_url || d.posterUrl,
            category: d.category,
            featured: d.featured,
            itemIds: d.item_ids || d.itemIds || [],
            createdAt: d.created_at || d.createdAt,
            updatedAt: d.updated_at || d.updatedAt,
          }));
        }
      } catch (err) {
        // ignore
      }
    }

    if (remoteCollections.length > 0) {
      setCollections(remoteCollections);
      saveStoredCollections(remoteCollections);
    } else {
      const stored = getStoredCollections();
      setCollections(stored);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchCollections();
  }, []);

  const saveCollection = async (item: Partial<MediaCollection> & { title: string }) => {
    const isNew = !item.id;
    const id = item.id || `col_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const slug = (item.slug || item.title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const record: MediaCollection = {
      id,
      title: item.title,
      slug,
      description: item.description || '',
      backdropUrl: item.backdropUrl || '',
      posterUrl: item.posterUrl || '',
      category: item.category || 'Curated',
      featured: !!item.featured,
      itemIds: Array.isArray(item.itemIds) ? item.itemIds : [],
      createdAt: item.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Update local state and storage immediately
    setCollections((prev) => {
      const exists = prev.some((c) => c.id === id);
      const updated = exists ? prev.map((c) => (c.id === id ? record : c)) : [record, ...prev];
      saveStoredCollections(updated);
      return updated;
    });

    // Try Firestore update
    if (firestoreDb) {
      try {
        await setDoc(doc(firestoreDb, 'collections', id), {
          title: record.title,
          slug: record.slug,
          description: record.description,
          backdropUrl: record.backdropUrl,
          posterUrl: record.posterUrl,
          category: record.category,
          featured: record.featured,
          itemIds: record.itemIds,
          updatedAt: new Date().toISOString(),
        }, { merge: true });
      } catch (err) {
        console.warn('Firestore collection save:', err);
      }
    }

    // Try Supabase update
    if (supabase) {
      try {
        await supabase.from('collections').upsert({
          id: record.id,
          title: record.title,
          slug: record.slug,
          description: record.description,
          backdrop_url: record.backdropUrl,
          poster_url: record.posterUrl,
          category: record.category,
          featured: record.featured,
          item_ids: record.itemIds,
          updated_at: record.updatedAt,
        });
      } catch (err) {
        // ignore
      }
    }

    return record;
  };

  const deleteCollection = async (id: string) => {
    setCollections((prev) => {
      const updated = prev.filter((c) => c.id !== id);
      saveStoredCollections(updated);
      return updated;
    });

    if (firestoreDb) {
      try {
        await deleteDoc(doc(firestoreDb, 'collections', id));
      } catch (err) {
        console.warn('Firestore collection delete:', err);
      }
    }

    if (supabase) {
      try {
        await supabase.from('collections').delete().eq('id', id);
      } catch (err) {
        // ignore
      }
    }
  };

  return {
    collections,
    loading,
    refresh: fetchCollections,
    saveCollection,
    deleteCollection,
  };
}
