import fetch from "node-fetch";

async function test() {
  try {
    const res = await fetch("https://moviezen.me/", {
      headers: {
        "User-Agent": "Pinterestbot/1.0 (+http://www.pinterest.com/bot.html)"
      }
    });
    const text = await res.text();
    console.log("Status:", res.status);
    console.log("Response:", text.includes("a484d331e656f83d1438c2508b493705"));
  } catch(e) {
    console.error(e);
  }
}
test();
