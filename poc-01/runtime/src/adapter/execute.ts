import { spawnSync } from "node:child_process";
import { buildArgv, formatCommand } from "./build-argv.js";
import { normalizeOutput } from "./field-map.js";
import type { CapabilitySpec, CliAdapter, CdsError, RunResult } from "../types.js";
import { CdsExecutionError, CdsReviewRequiredError } from "../types.js";
import { actionsFrom, buildTypeGraph } from "../graph.js";

export interface ExecuteOptions {
  dryRun?: boolean;
  confirm?: boolean;
}

function resolveError(
  code: string,
  capability: CapabilitySpec,
  exitCode: number,
  stderr: string,
): CdsError {
  const specError = capability.errors.find((err) => err.code === code);
  return {
    code,
    recoverable: specError?.recoverable,
    recovery: specError?.recovery,
    description: specError?.description,
    exit_code: exitCode,
    stderr: stderr.trim(),
  };
}

export function executeCapability(
  capability: CapabilitySpec,
  adapter: CliAdapter,
  allCapabilities: CapabilitySpec[],
  inputs: Record<string, unknown>,
  options: ExecuteOptions = {},
): RunResult {
  if (capability.destructive && !options.confirm && !options.dryRun) {
    throw new CdsReviewRequiredError(
      capability.id,
      `Capability "${capability.id}" is destructive and requires --confirm`,
    );
  }

  const adapterEntry = adapter.capabilities[capability.id];
  if (!adapterEntry) {
    throw new Error(`No adapter mapping for capability "${capability.id}"`);
  }

  for (const field of capability.input) {
    if (field.required && inputs[field.name] === undefined) {
      throw new Error(`Missing required input: --${field.name.replace(/_/g, "-")}`);
    }
  }

  const argv = buildArgv(adapterEntry, capability.input, inputs);
  const command = formatCommand(adapter.binary, argv);

  if (options.dryRun) {
    return {
      capability_id: capability.id,
      output_type: capability.output.type,
      produces: capability.output.produces,
      data: { command, argv },
    };
  }

  const result = spawnSync(adapter.binary, argv, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

  const exitCode = result.status ?? 1;
  const stderr = result.stderr ?? "";

  if (exitCode !== 0) {
    const mappedCode = adapterEntry.exit_codes?.[exitCode];
    if (mappedCode) {
      throw new CdsExecutionError(resolveError(mappedCode, capability, exitCode, stderr));
    }
    throw new CdsExecutionError({
      code: "EXECUTION_FAILED",
      description: `Command failed with exit code ${exitCode}`,
      exit_code: exitCode,
      stderr: stderr.trim(),
    });
  }

  let data: unknown = null;
  const stdout = (result.stdout ?? "").trim();

  if (stdout) {
    try {
      data = JSON.parse(stdout);
      data = normalizeOutput(data, adapterEntry.field_map ?? {});
    } catch {
      data = stdout;
    }
  }

  const graph = buildTypeGraph(allCapabilities);
  const available_actions = actionsFrom(graph, capability.id);

  return {
    capability_id: capability.id,
    output_type: capability.output.type,
    produces: capability.output.produces,
    data,
    available_actions: available_actions.length > 0 ? available_actions : undefined,
  };
}
