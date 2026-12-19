import http from "node:http";
import { readFile } from "node:fs";
import { extname } from "node:path";
const types = {
  ".js": "text/javascript",
  ".html": "text/html",
  ".css": "text/css",
  ".wasm": "application/wasm",
  ".ttf": "font/ttf",
};
export const server = http
  .createServer((req, res) => {
    const file = req.url === "/RepoDNA/" ? "index.html" : req.url.slice(9);
    if (
      !req.url.startsWith("/RepoDNA/") ||
      !/^([\w-]+\/)*[\w.-]+$/.test(file) ||
      !types[extname(file)]
    )
      return res.writeHead(404).end();
    readFile("dist/" + file, (err, data) =>
      err
        ? res.writeHead(404).end()
        : res
            .writeHead(200, { "Content-Type": types[extname(file)] })
            .end(data),
    );
  })
  .listen(4391, "127.0.0.1", async () => {
    const url = "http://127.0.0.1:4391/RepoDNA/";
    console.log(url);
    if (process.argv.includes("--open"))
      (await import("node:child_process")).execFile("explorer.exe", [url]);
  });
