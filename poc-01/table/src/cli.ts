import { readFileSync } from "node:fs";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { normalizePayload, renderTableDocument } from "./render.js";

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
}

function extractJson(input: string): unknown {
  const trimmed = input.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("Could not parse CDS JSON from input");
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const outFlagIndex = args.indexOf("--out");
  const outputPath =
    outFlagIndex >= 0 ? resolve(args[outFlagIndex + 1]) : resolve(process.cwd(), "output.html");

  let rawInput: string;
  const fileArg = args.find((arg) => !arg.startsWith("--") && arg.endsWith(".json"));

  if (fileArg) {
    rawInput = readFileSync(resolve(fileArg), "utf8");
  } else if (!process.stdin.isTTY) {
    rawInput = await readStdin();
  } else {
    console.error(`Usage:
  cds run issue.list --limit 5 | npm run render --prefix table
  npm run render --prefix table -- ./payload.json
  npm run render --prefix table -- ./payload.json --out ./table/output.html
`);
    process.exit(1);
  }

  const payload = normalizePayload(extractJson(rawInput));
  const html = renderTableDocument(payload);
  writeFileSync(outputPath, html, "utf8");
  console.log(`Rendered ${payload.capability_id} → ${outputPath}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
