import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import fs from "fs";
import firebaseConfig from "./firebase-applet-config.json" assert { type: "json" };

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function exportData() {
  const collections = ["media", "blogs", "reports", "submissions", "watchlist", "favorites", "settings"];
  const data: Record<string, any[]> = {};

  for (const coll of collections) {
    console.log(`Fetching ${coll}...`);
    try {
        const querySnapshot = await getDocs(collection(db, coll));
        data[coll] = [];
        querySnapshot.forEach((doc) => {
            data[coll].push({ id: doc.id, ...doc.data() });
        });
        console.log(`Fetched ${data[coll].length} docs from ${coll}`);
    } catch (e: any) {
        console.error(`Error fetching ${coll}: ${e.message}`);
    }
  }

  fs.writeFileSync("firebase-export.json", JSON.stringify(data, null, 2));
  console.log("Data exported to firebase-export.json");
}

exportData().catch(console.error);
