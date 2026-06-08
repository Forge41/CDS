import type { AdapterCapability, InputField } from "./types.js";

function resolveInputPath(path: string, inputs: Record<string, unknown>): unknown {
  const key = path.replace(/^input\./, "");
  return inputs[key];
}

function applyDefaults(
  fields: InputField[],
  inputs: Record<string, unknown>,
): Record<string, unknown> {
  const resolved = { ...inputs };
  for (const field of fields) {
    if (resolved[field.name] === undefined && field.default !== undefined) {
      resolved[field.name] = field.default;
    }
  }
  return resolved;
}

export function buildArgv(
  adapterEntry: AdapterCapability,
  inputFields: InputField[],
  rawInputs: Record<string, unknown>,
): string[] {
  const inputs = applyDefaults(inputFields, rawInputs);
  const argv: string[] = [...adapterEntry.args];

  if (adapterEntry.flags) {
    for (const [inputPath, flag] of Object.entries(adapterEntry.flags)) {
      const value = resolveInputPath(inputPath, inputs);
      if (value !== undefined && value !== null && value !== "") {
        argv.push(flag, String(value));
      }
    }
  }

  if (adapterEntry.positional) {
    for (const inputPath of adapterEntry.positional) {
      const value = resolveInputPath(inputPath, inputs);
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing required positional input: ${inputPath}`);
      }
      argv.push(String(value));
    }
  }

  if (adapterEntry.method_flags && adapterEntry.method_input) {
    const methodKey = String(resolveInputPath(adapterEntry.method_input, inputs) ?? "merge");
    const methodArgv = adapterEntry.method_flags[methodKey];
    if (!methodArgv) {
      throw new Error(`Unknown method "${methodKey}" for ${adapterEntry.method_input}`);
    }
    argv.push(...methodArgv);
  }

  if (adapterEntry.output_flag && adapterEntry.output_fields?.length) {
    argv.push(adapterEntry.output_flag, adapterEntry.output_fields.join(","));
  }

  return argv;
}

export function formatCommand(binary: string, argv: string[]): string {
  return [binary, ...argv].join(" ");
}
