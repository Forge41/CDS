import type { LoadedSpec } from "./loader.js";
import { getCapability } from "./loader.js";

export interface ResolvedInvocation {
  capabilityId: string;
  inputArgs: string[];
}

export function resolveInvocation(
  loaded: LoadedSpec,
  linkTarget: string,
  args: string[],
): ResolvedInvocation {
  if (args.length < 3) {
    throw new Error(
      `Usage: cds ${linkTarget} <domain> <capability> [inputs]\nExample: cds ${linkTarget} issue list --limit 5`,
    );
  }

  const [cliName, domain, capability, ...inputArgs] = args;

  if (cliName !== linkTarget) {
    throw new Error(
      `Linked target is "${linkTarget}" but command starts with "${cliName}"`,
    );
  }

  if (cliName !== loaded.root.name) {
    throw new Error(
      `Spec cli name is "${loaded.root.name}" but linked target is "${linkTarget}"`,
    );
  }

  const capabilityId = `${domain}.${capability}`;
  getCapability(loaded, capabilityId);

  return { capabilityId, inputArgs };
}

export function parseInputs(inputArgs: string[]): {
  inputs: Record<string, unknown>;
  dryRun: boolean;
  confirm: boolean;
  json: boolean;
  cursor: boolean;
  open: boolean;
} {
  const dryRun = inputArgs.includes("--dry-run");
  const confirm = inputArgs.includes("--confirm");
  const json = inputArgs.includes("--json");
  const cursor = inputArgs.includes("--cursor");
  const open = inputArgs.includes("--open");

  const filtered = inputArgs.filter(
    (arg) =>
      !["--dry-run", "--confirm", "--json", "--cursor", "--open"].includes(arg),
  );

  const inputs: Record<string, unknown> = {};
  for (let i = 0; i < filtered.length; i++) {
    const token = filtered[i];
    if (!token.startsWith("--")) continue;

    const key = token.slice(2).replace(/-/g, "_");
    const next = filtered[i + 1];

    if (next === undefined || next.startsWith("--")) {
      inputs[key] = true;
      continue;
    }

    inputs[key] = /^-?\d+$/.test(next) ? Number(next) : next;
    i++;
  }

  return { inputs, dryRun, confirm, json, cursor, open };
}
