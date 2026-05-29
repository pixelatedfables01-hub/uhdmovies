import fs from "fs";
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore";

async function test() {
  const configPath = "firebase-applet-config.json";
  const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  try {
    const querySnapshot = await getDocs(collection(db, "media"));
    console.log("Media size:", querySnapshot.size);
    
    querySnapshot.forEach(doc => {
       const item = doc.data();
       const date = item.createdAt?.toDate ? item.createdAt.toDate().toISOString() : new Date().toISOString();
    });

    const blogSnapshot = await getDocs(query(collection(db, "blogs"), where("status", "==", "Published")));
    console.log("Blog size:", blogSnapshot.size);
  } catch (err) {
    console.error("Error:", err);
  }
}
test().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
