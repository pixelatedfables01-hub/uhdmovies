import { initializeApp } from "firebase/app";
import { getAuth, onAuthStateChanged, User } from "firebase/auth";
import {
  getFirestore,
  doc,
  setDoc,
  serverTimestamp,
  getDocFromServer,
  collection,
  onSnapshot,
  query,
  orderBy,
  deleteDoc,
  limit,
  getDocs,
  startAfter,
  QueryDocumentSnapshot,
  DocumentData,
} from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { useState, useEffect } from "react";
import { MediaItem, BlogPost } from "./types";
import firebaseConfig from "../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId); // CRITICAL: required
export const auth = getAuth();
export const storage = getStorage(app);

enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

// function handleFirestoreError
function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  return errInfo;
}

// Function to save submission
export async function saveFormSubmission(usernameOrEmail: string) {
  const submissionId = `sub_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const pathForWrite = `submissions/${submissionId}`;
  try {
    await setDoc(doc(db, "submissions", submissionId), {
      usernameOrEmail,
      createdAt: serverTimestamp(),
      ...(auth.currentUser?.uid && { userId: auth.currentUser.uid }),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, pathForWrite);
  }
}

// Function to save a report
export async function saveReport(mediaItemId: string, reason: string, details?: string) {
  const userId = auth.currentUser?.uid || "anonymous";
  const reportId = `report_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const pathForWrite = `reports/${reportId}`;

  try {
    await setDoc(doc(db, "reports", reportId), {
      userId,
      mediaItemId,
      reason,
      details: details || "",
      status: "pending",
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, pathForWrite);
    throw error;
  }
}

// Function to save to watchlist
export async function saveToWatchlist(mediaItemId: string) {
  const userId = auth.currentUser?.uid;
  if (!userId) {
    throw new Error("User must be authenticated to add to watchlist");
  }

  const watchlistItemId = `wl_${userId}_${mediaItemId}`;
  const pathForWrite = `watchlist/${watchlistItemId}`;

  try {
    await setDoc(doc(db, "watchlist", watchlistItemId), {
      userId,
      mediaItemId,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, pathForWrite);
    throw error;
  }
}

export async function toggleFavorite(mediaItemId: string, isFavorited: boolean) {
  const userId = auth.currentUser?.uid;
  if (!userId) {
    throw new Error("User must be authenticated to favorite an item");
  }

  const favoriteId = `fav_${userId}_${mediaItemId}`;
  
  try {
    if (isFavorited) {
      await deleteDoc(doc(db, "favorites", favoriteId));
      return false;
    } else {
      await setDoc(doc(db, "favorites", favoriteId), {
        userId,
        mediaItemId,
        createdAt: serverTimestamp(),
      });
      return true;
    }
  } catch (error) {
    console.error("Error toggling favorite:", error);
    throw error;
  }
}

export async function checkIsFavorite(mediaItemId: string) {
  const userId = auth.currentUser?.uid;
  if (!userId) return false;
  
  try {
    const favoriteId = `fav_${userId}_${mediaItemId}`;
    const docSnap = await getDocFromServer(doc(db, "favorites", favoriteId));
    return docSnap.exists();
  } catch (e) {
    return false;
  }
}


// Function to save a media item from admin dashboard
export async function saveMediaItem(mediaData: any) {
  const mediaId = `media_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const pathForWrite = `media/${mediaId}`;

  try {
    const itemToSave = {
      ...mediaData,
      id: mediaId,
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, "media", mediaId), itemToSave);
    return itemToSave;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, pathForWrite);
  }
}

export async function updateMediaItem(mediaId: string, mediaData: any) {
  const pathForWrite = `media/${mediaId}`;

  try {
    await setDoc(doc(db, "media", mediaId), mediaData, { merge: true });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, pathForWrite);
  }
}

export async function deleteMediaItem(mediaId: string) {
  const pathForDelete = `media/${mediaId}`;
  try {
    await deleteDoc(doc(db, "media", mediaId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, pathForDelete);
  }
}

export async function uploadSubtitleFile(file: File): Promise<string> {
  const pathForWrite = `subtitles/${Date.now()}_${file.name}`;
  try {
    const storageRef = ref(storage, pathForWrite);
    const snapshot = await uploadBytes(storageRef, file);
    return await getDownloadURL(snapshot.ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, pathForWrite);
    throw error;
  }
}

export async function uploadImageFile(file: File): Promise<string> {
  const pathForWrite = `images/${Date.now()}_${file.name.replace(/\.[^/.]+$/, "")}.webp`;
  try {
    const webpFile = await compressImageToWebP(file);
    const storageRef = ref(storage, pathForWrite);
    const snapshot = await uploadBytes(storageRef, webpFile);
    return await getDownloadURL(snapshot.ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, pathForWrite);
    throw error;
  }
}

async function compressImageToWebP(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        
        let width = img.width;
        let height = img.height;
        const maxDimension = 1920; 
        
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        canvas.width = width;
        canvas.height = height;

        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              if (blob) {
                const newFile = new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".webp", {
                  type: "image/webp",
                });
                resolve(newFile);
              } else {
                reject(new Error("Canvas toBlob failed"));
              }
            },
            "image/webp",
            0.85
          );
        } else {
          reject(new Error("Failed to get canvas context"));
        }
      };
      img.onerror = () => reject(new Error("Failed to load image for compression"));
      img.src = event.target?.result as string;
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("the client is offline")
    ) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

export interface Report {
  id: string;
  userId: string;
  mediaItemId: string;
  reason: string;
  details: string;
  status: "pending" | "reviewed" | "resolved";
  createdAt: any;
}

export function useReportsData() {
  const [data, setData] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, "reports"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: Report[] = [];
        snapshot.forEach((doc) => {
          items.push({ id: doc.id, ...doc.data() } as Report);
        });
        setData(items);
        setLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, "reports");
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, []);

  return { data, loading };
}

export async function updateReportStatus(reportId: string, status: "pending" | "reviewed" | "resolved") {
  const pathForWrite = `reports/${reportId}`;
  try {
    await setDoc(doc(db, "reports", reportId), { status }, { merge: true });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, pathForWrite);
  }
}

export interface SiteSettings {
  adDirectLink?: string;
  [key: string]: any;
}

export function useSiteSettings() {
  const [settings, setSettings] = useState<SiteSettings>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const q = query(collection(db, "settings"));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        if (!snapshot.empty) {
          const globalDoc = snapshot.docs.find(d => d.id === 'global');
          if (globalDoc) {
            setSettings(globalDoc.data() as SiteSettings);
          }
        }
        setLoading(false);
      }, (error) => {
        console.error("Error fetching site settings:", error);
        setLoading(false);
      });
      return () => unsubscribe();
    } catch (e) {
      console.error(e);
      setLoading(false);
    }
  }, []);

  return { settings, loading };
}

export async function saveSiteSettings(settings: Partial<SiteSettings>) {
  try {
    await setDoc(doc(db, "settings", "global"), settings, { merge: true });
  } catch (error: any) {
    console.error("Error saving site settings:", error);
    throw error;
  }
}

// Custom hook to subscribe to media items with pagination
export function useMediaData(pageSize = 24) {
  const [data, setData] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);

  const fetchMedia = async (isLoadMore = false) => {
    try {
      if (isLoadMore) setLoadingMore(true);
      else setLoading(true);

      let q = query(collection(db, "media"), orderBy("createdAt", "desc"), limit(pageSize));
      
      if (isLoadMore && lastDoc) {
        q = query(collection(db, "media"), orderBy("createdAt", "desc"), startAfter(lastDoc), limit(pageSize));
      }

      const snapshot = await getDocs(q);
      
      const items: MediaItem[] = [];
      snapshot.forEach((doc) => {
        const itemData = doc.data();
        items.push({
          id: doc.id,
          title: itemData.title || "Untitled",
          type: itemData.type || "MOVIE",
          imageUrl: itemData.imageUrl || "",
          rating: itemData.rating || "",
          year: itemData.year || "",
          quality: itemData.quality || "HD",
          genre: itemData.genre || "",
          country: itemData.country || "",
          network: itemData.network || "",
          description: itemData.description || "",
          cast: itemData.cast || [],
          seasons: itemData.seasons || [],
          ...itemData,
        } as MediaItem);
      });

      if (snapshot.docs.length > 0) {
        setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
      }
      
      if (snapshot.docs.length < pageSize) {
        setHasMore(false);
      } else {
        setHasMore(true);
      }

      if (isLoadMore) {
        setData(prev => {
          const newItems = items.filter(item => !prev.some(p => p.id === item.id));
          return [...prev, ...newItems];
        });
      } else {
        setData(items);
      }
    } catch (error) {
       handleFirestoreError(error, OperationType.LIST, "media");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchMedia();
  }, []);

  const loadMore = () => {
    if (!loadingMore && hasMore) {
      fetchMedia(true);
    }
  };

  return { data, loading, loadingMore, hasMore, loadMore };
}

export function useBlogData() {
  const [data, setData] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, "blogs"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: BlogPost[] = [];
        snapshot.forEach((doc) => {
          items.push({ id: doc.id, ...doc.data() } as BlogPost);
        });
        setData(items);
        setLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, "blogs");
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, []);

  return { data, loading };
}

// Test connection on boot
testConnection();

// Custom hook to subscribe to auth state
export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);

      const adminEmails = ["moviesclip808@gmail.com"];
      const env = (import.meta as any).env;
      if (env && env.VITE_ADMIN_EMAILS) {
        adminEmails.push(
          ...env.VITE_ADMIN_EMAILS.split(",").map((e: string) => e.trim()),
        );
      }

      setIsAdmin(
        !!currentUser?.email && adminEmails.includes(currentUser.email),
      );
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return { user, isAdmin, loading };
}
