const http = require("http");
const fs   = require("fs");
const path = require("path");

const { PORT = "3066", CLIENT_ID = "", TENANT_ID = "", TOKEN_ENDPOINT = "" } = process.env;

const server = http.createServer((req, res) => {
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    fs.readFile(path.join(__dirname, "index.html"), "utf8", (err, content) => {
      if (err) { res.writeHead(500); res.end("Could not load index.html"); return; }
      const html = content
        .replace("{{CLIENT_ID}}", CLIENT_ID)
        .replace("{{TENANT_ID}}", TENANT_ID)
        .replace("{{TOKEN_ENDPOINT}}", TOKEN_ENDPOINT);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
    });
    return;
  }
  res.writeHead(404);
  res.end("Not found");
});

server.listen(Number(PORT), () => {
  console.log(`Copilot Studio chat running at http://localhost:${PORT}`);
});
