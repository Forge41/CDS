import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, resolve } from "node:path";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import { loadSpec } from "./loader.js";

export interface CdsLink {
  target: string;
  spec: string;
  adapter: string;
  binary: string;
  linked_at: string;
}

function linkFilePath(projectRoot: string): string {
  return join(projectRoot, ".cds", "link.yaml");
}

export function findProjectRoot(startDir = process.cwd()): string {
  let current = resolve(startDir);

  while (true) {
    if (existsSync(join(current, "spec", "cli.yaml"))) {
      return current;
    }

    const parent = resolve(current, "..");
    if (parent === current) {
      throw new Error(
        "Could not find CDS project root (no spec/cli.yaml in current directory tree)",
      );
    }
    current = parent;
  }
}

export function loadLink(projectRoot: string): CdsLink {
  const path = linkFilePath(projectRoot);
  if (!existsSync(path)) {
    throw new Error(
      'CDS is not linked yet. Run: cds link gh\nThis ties your spec to the gh binary.',
    );
  }

  return parseYaml(readFileSync(path, "utf8")) as CdsLink;
}

export function saveLink(projectRoot: string, link: CdsLink): void {
  const dir = join(projectRoot, ".cds");
  mkdirSync(dir, { recursive: true });
  writeFileSync(linkFilePath(projectRoot), stringifyYaml(link), "utf8");
}

function commandExists(binary: string): boolean {
  try {
    execSync(`command -v ${binary}`, { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

export function cmdLink(projectRoot: string, targetArg?: string): void {
  const specDir = join(projectRoot, "spec");
  const loaded = loadSpec(specDir);
  const target = targetArg ?? loaded.root.name;

  if (target !== loaded.root.name) {
    throw new Error(
      `Spec declares cli name "${loaded.root.name}" but you asked to link "${target}"`,
    );
  }

  if (!commandExists(loaded.adapter.binary)) {
    throw new Error(
      `Binary "${loaded.adapter.binary}" not found on PATH. Install it before linking.`,
    );
  }

  const adapterCount = Object.keys(loaded.adapter.capabilities).length;
  if (adapterCount === 0) {
    throw new Error("Adapter has no capability mappings to link");
  }

  const link: CdsLink = {
    target,
    spec: "spec",
    adapter: loaded.adapter.name,
    binary: loaded.adapter.binary,
    linked_at: new Date().toISOString(),
  };

  saveLink(projectRoot, link);

  console.log(`Linked CDS → ${target}`);
  console.log(`  spec:    ${specDir}`);
  console.log(`  adapter: ${loaded.adapter.name}`);
  console.log(`  binary:  ${loaded.adapter.binary}`);
  console.log(`  caps:    ${adapterCount} capabilities`);
  console.log("");
  console.log("Try:");
  console.log(`  cds ${target} issue list --limit 5`);
  console.log(`  cds ${target} pr list --limit 5`);
}

export function cmdLinkStatus(projectRoot: string): void {
  const link = loadLink(projectRoot);
  console.log(JSON.stringify(link, null, 2));
}
