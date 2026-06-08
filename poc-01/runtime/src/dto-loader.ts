import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";
import type { DtoField, DtoSchema, RenderContract } from "./types.js";

interface RawDtoField {
  name: string;
  type: string;
  role?: string;
  description?: string;
  values?: string[];
  fields?: RawDtoField[];
}

interface RawDto {
  name: string;
  description?: string;
  fields: RawDtoField[];
}

function mapFields(fields: RawDtoField[]): DtoField[] {
  return fields.map((field) => ({
    name: field.name,
    type: field.type,
    role: field.role,
    description: field.description,
    values: field.values,
    fields: field.fields ? mapFields(field.fields) : undefined,
  }));
}

export function loadDto(specDir: string, dtoName: string): DtoSchema {
  const dtoPath = join(specDir, "dto", `${dtoName}.yaml`);
  if (!existsSync(dtoPath)) {
    throw new Error(`DTO not found: ${dtoName} (${dtoPath})`);
  }

  const raw = parseYaml(readFileSync(dtoPath, "utf8")) as RawDto;
  return {
    name: raw.name,
    description: raw.description,
    fields: mapFields(raw.fields ?? []),
  };
}

export function loadRenderContract(
  _specDir: string,
  contractPath: string,
): RenderContract {
  if (!existsSync(contractPath)) {
    throw new Error(`Render contract not found: ${contractPath}`);
  }

  return parseYaml(readFileSync(contractPath, "utf8")) as RenderContract;
}

export function inferSchemaFromData(data: unknown): DtoSchema | undefined {
  if (!Array.isArray(data) || data.length === 0) return undefined;

  const sample = data[0];
  if (sample === null || typeof sample !== "object") return undefined;

  const fields: DtoField[] = Object.entries(sample as Record<string, unknown>).map(
    ([name, value]) => ({
      name,
      type: inferType(value),
      role: inferRole(name, value),
    }),
  );

  return { name: "Inferred", fields };
}

function inferType(value: unknown): string {
  if (Array.isArray(value)) return "array";
  if (value === null) return "string";
  return typeof value;
}

function inferRole(name: string, value: unknown): string | undefined {
  if (name === "number" || name === "id") return "identifier";
  if (name === "title" || name === "name") return "primary";
  if (name === "state" || name === "status") return "status";
  if (name === "author" || name === "assignees") return "actor";
  if (name.endsWith("_at") || name.endsWith("At")) return "timestamp";
  if (name === "url") return "url";
  if (typeof value === "boolean") return "flag";
  return undefined;
}
