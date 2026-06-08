import { createServer, type Server } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

let activeServer: Server | null = null;
let activePort: number | null = null;

function contentType(filePath: string): string {
  return MIME[extname(filePath)] ?? "application/octet-stream";
}

export function startPreviewServer(outDir: string, port = 9321): Promise<string> {
  if (activeServer && activePort === port) {
    return Promise.resolve(`http://localhost:${port}/latest.html`);
  }

  return new Promise((resolve, reject) => {
    const server = createServer((req, res) => {
      const pathname = req.url?.split("?")[0] ?? "/";
      const filePath =
        pathname === "/" || pathname === ""
          ? join(outDir, "latest.html")
          : join(outDir, pathname.replace(/^\//, ""));

      if (!filePath.startsWith(outDir) || !existsSync(filePath)) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }

      res.writeHead(200, { "Content-Type": contentType(filePath) });
      res.end(readFileSync(filePath));
    });

    server.on("error", reject);

    server.listen(port, "127.0.0.1", () => {
      activeServer = server;
      activePort = port;
      resolve(`http://localhost:${port}/latest.html`);
    });
  });
}

export function runPreviewServer(outDir: string, port = 9321): void {
  startPreviewServer(outDir, port)
    .then((url) => {
      console.log(`CDS preview server running`);
      console.log(`  ${url}`);
      console.log("");
      console.log("In Cursor:");
      console.log("  1. Open the Ports panel (bottom bar)");
      console.log("  2. Click port 9321 → Open in Browser");
      console.log("");
      console.log("Or: Cmd+Shift+P → Simple Browser: Show → paste URL above");
    })
    .catch((error) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exit(1);
    });
}
