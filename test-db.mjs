import fs from "fs";
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore";

const firebaseConfig = JSON.parse(fs.readFileSync("firebase-applet-config.json", "utf8"));
const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function test() {
  const querySnapshot = await getDocs(collection(db, "media"));
  console.log("Media size:", querySnapshot.size);
  const blogSnapshot = await getDocs(query(collection(db, "blogs"), where("status", "==", "Published")));
  console.log("Blog size:", blogSnapshot.size);
}
test().catch(console.error);
