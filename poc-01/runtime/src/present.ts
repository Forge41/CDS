import { execSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { renderTableDocument } from "../../table/src/render.js";
import type { RunResult } from "./types.js";

export function presentResult(
  result: RunResult,
  projectRoot: string,
  options: {
    json?: boolean;
    dryRun?: boolean;
    cursor?: boolean;
    open?: boolean;
  } = {},
): void {
  if (options.dryRun || options.json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (result.output_type === "table" && Array.isArray(result.data)) {
    const html = renderTableDocument(result);
    const outDir = join(projectRoot, ".cds", "output");
    mkdirSync(outDir, { recursive: true });
    const outPath = join(outDir, "latest.html");
    writeFileSync(outPath, html, "utf8");

    console.log(`Rendered ${result.capability_id} → ${outPath}`);

    if (options.cursor) {
      const fileUrl = pathToFileURL(outPath).href;
      console.log("");
      console.log("Preview inside Cursor:");
      console.log("  1. Cmd+Shift+P → Simple Browser: Show");
      console.log(`  2. Paste: ${fileUrl}`);
      console.log("");
      console.log("Or run a local preview server:");
      console.log("  npm run cds -- preview");
      console.log("  Then open Ports panel → 9321 → Open in Browser");
      return;
    }

    if (options.open) {
      if (process.platform === "darwin") {
        execSync(`open "${outPath}"`, { stdio: "ignore" });
      }
    }
    return;
  }

  console.log(JSON.stringify(result, null, 2));
}
