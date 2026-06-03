import fetch from "node-fetch";

async function test() {
  try {
    const res = await fetch("http://localhost:3000/");
    const html = await res.text();
    if (html.includes("p:domain_verify")) {
      console.log("Meta tag found!");
    } else {
      console.log("NOT FOUND!");
      console.log(html.substring(0, 1000));
    }
  } catch(e) {
    console.error(e);
  }
}
test();
