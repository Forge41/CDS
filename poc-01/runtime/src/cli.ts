#!/usr/bin/env node

import { join } from "node:path";
import { mkdirSync } from "node:fs";
import { getCapability, loadSpec } from "./loader.js";
import { buildTypeGraph } from "./graph.js";
import { executeCapability } from "./adapter/execute.js";
import { enrichForRender } from "./enrich.js";
import {
  cmdLink,
  cmdLinkStatus,
  findProjectRoot,
  loadLink,
} from "./link.js";
import { parseInputs, resolveInvocation } from "./resolve-path.js";
import { presentResult } from "./present.js";
import { runPreviewServer } from "./preview-server.js";
import { CdsExecutionError, CdsReviewRequiredError } from "./types.js";

function printHelp(): void {
  console.log(`cds — Capability Declaration Standard CLI

Workflow:
  1. Define spec manually in spec/          (usecase + DTO + adapter)
  2. cds link gh                            (tie spec to gh binary)
  3. cds gh issue list --limit 5            (run + auto-render table)

Commands:
  cds link [target]              Link spec to a CLI binary (default: from spec/cli.yaml)
  cds link status                Show current link config
  cds <target> <domain> <cap>    Run a linked capability (auto-renders tables)

  cds discover                   List capabilities from spec
  cds describe <capability-id>   Show capability contract + adapter mapping
  cds graph                      Show type-driven navigation graph

Flags (on capability commands):
  --cursor       Show how to preview inside Cursor (no external browser)
  --open         Open rendered HTML in system browser
  --dry-run      Print gh command without executing
  --json         Print raw JSON instead of rendering
  --confirm      Required for destructive capabilities (merge, close)

Examples:
  cds link gh
  cds gh issue list --limit 5 --cursor
  cds gh issue list --limit 5
  cds gh issue view --number 1
  cds preview

Project root is detected by finding spec/cli.yaml upward from cwd.
Link config is stored in .cds/link.yaml
`);
}

function cmdDiscover(projectRoot: string): void {
  const loaded = loadSpec(join(projectRoot, "spec"));
  for (const cap of loaded.capabilities) {
    console.log(`${cap.id}\t${cap.description}`);
  }
}

function cmdDescribe(projectRoot: string, capabilityId: string): void {
  const specDir = join(projectRoot, "spec");
  const loaded = loadSpec(specDir);
  const cap = getCapability(loaded, capabilityId);
  const graph = buildTypeGraph(loaded.capabilities);

  console.log(JSON.stringify({
    id: cap.id,
    description: cap.description,
    input: cap.input,
    output: cap.output,
    consumes: cap.consumes,
    pass: cap.pass,
    destructive: cap.destructive,
    review_required: cap.review_required,
    errors: cap.errors,
    navigation: {
      from: graph.filter((edge) => edge.to === capabilityId),
      to: graph.filter((edge) => edge.from === capabilityId),
    },
    adapter: loaded.adapter.capabilities[cap.id] ?? null,
  }, null, 2));
}

function cmdGraph(projectRoot: string): void {
  const loaded = loadSpec(join(projectRoot, "spec"));
  const graph = buildTypeGraph(loaded.capabilities);

  console.log("Type-driven navigation graph:\n");
  for (const edge of graph) {
    const flags = [
      edge.destructive ? "destructive" : null,
      edge.review_required ? "review_required" : null,
    ].filter(Boolean).join(", ");

    console.log(
      `${edge.from} --[${edge.via}.${edge.pass}]--> ${edge.to}${flags ? ` (${flags})` : ""}`,
    );
  }
}

function cmdInvoke(projectRoot: string, args: string[]): void {
  const link = loadLink(projectRoot);
  const specDir = join(projectRoot, link.spec);
  const loaded = loadSpec(specDir);

  const { capabilityId, inputArgs } = resolveInvocation(loaded, link.target, args);
  const { inputs, dryRun, confirm, json, cursor, open } = parseInputs(inputArgs);
  const cap = getCapability(loaded, capabilityId);

  const result = executeCapability(
    cap,
    loaded.adapter,
    loaded.capabilities,
    inputs,
    { dryRun, confirm },
  );

  const enriched = enrichForRender(result, cap, loaded.specDir);
  presentResult(enriched, projectRoot, { json, dryRun, cursor, open: open && !cursor });
}

function cmdPreview(projectRoot: string): void {
  const outDir = join(projectRoot, ".cds", "output");
  mkdirSync(outDir, { recursive: true });
  runPreviewServer(outDir);
}

function isMetaCommand(command: string): boolean {
  return ["link", "discover", "describe", "graph", "help", "--help", "-h"].includes(command);
}

function main(): void {
  const argv = process.argv.slice(2);

  try {
    const projectRoot = findProjectRoot();

    if (argv.length === 0 || argv[0] === "help" || argv[0] === "--help" || argv[0] === "-h") {
      printHelp();
      return;
    }

    const command = argv[0];

    if (command === "link") {
      if (argv[1] === "status") {
        cmdLinkStatus(projectRoot);
        return;
      }
      cmdLink(projectRoot, argv[1]);
      return;
    }

    if (command === "preview") {
      cmdPreview(projectRoot);
      return;
    }

    if (command === "discover") {
      cmdDiscover(projectRoot);
      return;
    }

    if (command === "describe") {
      cmdDescribe(projectRoot, argv[1]);
      return;
    }

    if (command === "graph") {
      cmdGraph(projectRoot);
      return;
    }

    if (isMetaCommand(command)) {
      printHelp();
      return;
    }

    cmdInvoke(projectRoot, argv);
  } catch (error) {
    if (error instanceof CdsReviewRequiredError) {
      console.error(JSON.stringify({
        error: "REVIEW_REQUIRED",
        capability_id: error.capabilityId,
        message: error.message,
      }, null, 2));
      process.exit(2);
    }

    if (error instanceof CdsExecutionError) {
      console.error(JSON.stringify({ error: error.cdsError }, null, 2));
      process.exit(error.cdsError.exit_code || 1);
    }

    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

main();
