import fs from "fs";
import path from "path";
import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  getDoc,
  query,
  where,
  limit,
  Firestore,
} from "firebase/firestore";
import { createClient } from "@supabase/supabase-js";

let cachedDb: Firestore | null = null;

export function getServerFirestore(): Firestore | null {
  if (cachedDb) return cachedDb;
  const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
  if (!fs.existsSync(configPath)) return null;
  try {
    const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
    const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
    cachedDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    return cachedDb;
  } catch (err) {
    console.error("Failed to initialize server Firestore:", err);
    return null;
  }
}

export function getServerSupabase() {
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    "https://haeospomrrhjhkyxyfpq.supabase.co";
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhZW9zcG9tcnJoamhreXh5ZnBxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI3Mjg5MDgsImV4cCI6MjA5ODMwNDkwOH0.h_RbTvPwJNHQSXtF10gepz_rilykisKPdHgqnrzb2aU";
  return createClient(supabaseUrl, supabaseAnonKey);
}

function mapSupabaseMediaForSEO(d: any) {
  const extra = d.subtitles && typeof d.subtitles === "object" ? d.subtitles : {};
  return {
    id: d.id,
    title: d.title,
    type: d.type === "TV_SHOW" ? "TV" : d.type,
    imageUrl: d.image_url,
    bannerUrl: d.banner_url,
    description: d.description,
    year: d.year,
    releaseDate: extra.releaseDate || undefined,
    rating: d.rating,
    genre: d.genre,
    genres: extra.genres,
    slug: d.custom_slug,
    videoUrl: d.stream_url,
    cast: d.cast_list,
    seoTitle: extra.seoTitle || undefined,
    metaDescription: extra.metaDescription || undefined,
    keywords: extra.keywords || undefined,
    schemaMarkup: extra.schemaMarkup || undefined,
  };
}

export async function fetchMediaItemForSEO(idOrSlug: string): Promise<any | null> {
  // 1. Check Supabase primary database first
  try {
    const supabase = getServerSupabase();
    const { data: bySlug } = await supabase
      .from("media")
      .select("*")
      .eq("custom_slug", idOrSlug)
      .maybeSingle();
    if (bySlug) {
      return mapSupabaseMediaForSEO(bySlug);
    }
    const { data: byId } = await supabase
      .from("media")
      .select("*")
      .eq("id", idOrSlug)
      .maybeSingle();
    if (byId) {
      return mapSupabaseMediaForSEO(byId);
    }
  } catch (err) {
    console.error("Server Supabase fetchMediaItemForSEO error:", err);
  }

  // 2. Fallback to Firestore
  const db = getServerFirestore();
  if (db) {
    try {
      if (idOrSlug.length === 20) {
        const docRef = doc(db, "media", idOrSlug);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          return { id: docSnap.id, ...docSnap.data() };
        }
      }
      const slugQuery = query(
        collection(db, "media"),
        where("slug", "==", idOrSlug),
        limit(1)
      );
      const slugSnap = await getDocs(slugQuery);
      if (!slugSnap.empty) {
        return { id: slugSnap.docs[0].id, ...slugSnap.docs[0].data() };
      }
    } catch (err) {
      console.error("Server Firestore fetchMediaItemForSEO error:", err);
    }
  }

  return null;
}

export async function fetchCollectionForSEO(slugOrId: string): Promise<any | null> {
  // 1. Check Supabase collections table first
  try {
    const supabase = getServerSupabase();
    const { data: bySlug } = await supabase
      .from("collections")
      .select("*")
      .eq("slug", slugOrId)
      .maybeSingle();
    if (bySlug) {
      return {
        id: bySlug.id,
        title: bySlug.title,
        slug: bySlug.slug,
        description: bySlug.description,
        backdropUrl: bySlug.backdrop_url,
        posterUrl: bySlug.poster_url,
        category: bySlug.category,
        featured: bySlug.featured,
        itemIds: bySlug.item_ids || [],
      };
    }
    const { data: byId } = await supabase
      .from("collections")
      .select("*")
      .eq("id", slugOrId)
      .maybeSingle();
    if (byId) {
      return {
        id: byId.id,
        title: byId.title,
        slug: byId.slug,
        description: byId.description,
        backdropUrl: byId.backdrop_url,
        posterUrl: byId.poster_url,
        category: byId.category,
        featured: byId.featured,
        itemIds: byId.item_ids || [],
      };
    }
  } catch (err) {
    console.error("Server Supabase fetchCollectionForSEO error:", err);
  }

  // 2. Fallback to Firestore
  const db = getServerFirestore();
  if (db) {
    try {
      const slugQuery = query(
        collection(db, "collections"),
        where("slug", "==", slugOrId),
        limit(1)
      );
      const slugSnap = await getDocs(slugQuery);
      if (!slugSnap.empty) {
        return { id: slugSnap.docs[0].id, ...slugSnap.docs[0].data() };
      }
    } catch (err) {
      console.error("Server Firestore fetchCollectionForSEO error:", err);
    }
  }
  return null;
}
