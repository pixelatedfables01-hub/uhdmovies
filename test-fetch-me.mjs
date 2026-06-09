import fetch from "node-fetch";
async function test() {
  try {
    const res = await fetch("https://moviezen.me/");
    const html = await res.text();
    if (html.includes("p:domain_verify")) {
      console.log("Meta tag found in prod!");
    } else {
      console.log("NOT FOUND in prod!");
      console.log(html.substring(0, 1000));
    }
  } catch(e) {
    console.error(e);
  }
}
test();
