import fetch from "node-fetch";

async function test() {
  try {
    const res = await fetch("https://moviezen.me/pinterest-a484d331e656f83d1438c2508b493705.html");
    const text = await res.text();
    console.log("Status:", res.status);
    console.log("Response:", text.substring(0, 500));
  } catch(e) {
    console.error(e);
  }
}
test();
