import fetch from "node-fetch";

async function test() {
  const r = await fetch("https://moviezen.me/sitemap.xml", {
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36" }
  });
  console.log(r.status);
  const text = await r.text();
  console.log(text.substring(0, 500));
}
test();
