async function run() {
  try {
     const res = await fetch("http://127.0.0.1:3000/sitemap.xml");
     const text = await res.text();
     console.log(text.substring(0, 1000));
  } catch (e) {
     console.error(e);
  }
}
run();
