fetch("http://127.0.0.1:3000/api/health")
  .then(res => res.text())
  .then(text => console.log("health:", text))
  .catch(err => console.error("health error:", err));

fetch("http://127.0.0.1:3000/api/gemini", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ prompt: "reply hi", schema: { type: "object", properties: { message: { type: "string" } } } })
})
  .then(res => res.text())
  .then(text => console.log("gemini:", text))
  .catch(err => console.error("gemini error:", err));
