import { readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parse as parseYaml } from "yaml";
import type { CapabilitySpec, CliAdapter, TableRenderConfig } from "./types.js";

function loadYaml<T>(filePath: string): T {
  return parseYaml(readFileSync(filePath, "utf8")) as T;
}

interface DomainIndex {
  name: string;
  description?: string;
  capabilities: Array<{ name: string; spec: string }>;
}

interface RootConfig {
  name: string;
  version?: string;
  description?: string;
  domains: Array<{ name: string; spec: string }>;
}

interface RawCapability {
  name: string;
  description: string;
  input?: Array<Record<string, unknown>>;
  output: { type: string; produces: string | null; render?: TableRenderConfig };
  consumes?: string;
  pass?: string;
  destructive?: boolean;
  review_required?: boolean;
  audit_trail?: boolean;
  errors?: CapabilitySpec["errors"];
}

export interface LoadedSpec {
  root: RootConfig;
  capabilities: CapabilitySpec[];
  adapter: CliAdapter;
  specDir: string;
}

export function loadSpec(specDir: string): LoadedSpec {
  const absSpecDir = resolve(specDir);
  const rootPath = join(absSpecDir, "cli.yaml");
  if (!existsSync(rootPath)) {
    throw new Error(`CDS spec not found at ${rootPath}`);
  }

  const root = loadYaml<RootConfig>(rootPath);
  const capabilities: CapabilitySpec[] = [];

  for (const domainRef of root.domains) {
    const domainPath = join(absSpecDir, domainRef.spec.replace(/^\.\//, ""));
    const domainDir = dirname(domainPath);
    const domainIndex = loadYaml<DomainIndex>(domainPath);

    for (const capRef of domainIndex.capabilities) {
      const capPath = join(domainDir, capRef.spec.replace(/^\.\//, ""));
      const raw = loadYaml<RawCapability>(capPath);

      capabilities.push({
        id: `${domainRef.name}.${raw.name}`,
        name: raw.name,
        description: raw.description,
        domain: domainRef.name,
        path: capPath,
        input: (raw.input ?? []).map((field) => ({
          name: String(field.name),
          type: String(field.type),
          required: Boolean(field.required),
          default: field.default,
          values: field.values as string[] | undefined,
          description: field.description as string | undefined,
        })),
        output: raw.output,
        consumes: raw.consumes,
        pass: raw.pass,
        destructive: raw.destructive,
        review_required: raw.review_required,
        audit_trail: raw.audit_trail,
        errors: raw.errors ?? [],
      });
    }
  }

  const adapterPath = join(absSpecDir, "adapters", "github-cli.yaml");
  const adapter = loadYaml<CliAdapter>(adapterPath);

  return { root, capabilities, adapter, specDir: absSpecDir };
}

export function getCapability(
  loaded: LoadedSpec,
  capabilityId: string,
): CapabilitySpec {
  const capability = loaded.capabilities.find((c) => c.id === capabilityId);
  if (!capability) {
    const available = loaded.capabilities.map((c) => c.id).join(", ");
    throw new Error(`Unknown capability "${capabilityId}". Available: ${available}`);
  }
  return capability;
}
