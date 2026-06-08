import type { CdsTablePayload, DtoField, TableColumn } from "./types.js";

const HIDDEN_ROLES = new Set(["url"]);

export function resolveColumns(payload: CdsTablePayload): TableColumn[] {
  const rows = asRows(payload.data);
  if (payload.schema?.fields?.length) {
    return payload.schema.fields
      .filter((field) => !HIDDEN_ROLES.has(field.role ?? ""))
      .map((field) => ({
        key: field.name,
        label: humanize(field.name),
        role: field.role,
        sortable: isSortable(field),
      }));
  }

  if (rows.length === 0) return [];

  return Object.keys(rows[0]).map((key) => ({
    key,
    label: humanize(key),
    role: inferRole(key, rows[0][key]),
    sortable: true,
  }));
}

export function asRows(data: unknown): Record<string, unknown>[] {
  if (!Array.isArray(data)) return [];
  return data.filter(
    (row): row is Record<string, unknown> =>
      row !== null && typeof row === "object" && !Array.isArray(row),
  );
}

function humanize(name: string): string {
  return name
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function isSortable(field: DtoField): boolean {
  if (field.role === "url" || field.type === "array" || field.type === "object") {
    return false;
  }
  return true;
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

export function getCellValue(row: Record<string, unknown>, key: string): unknown {
  if (!key.includes(".")) {
    return row[key];
  }

  return key.split(".").reduce<unknown>((current, part) => {
    if (current === null || current === undefined) return undefined;
    if (typeof current !== "object") return undefined;
    return (current as Record<string, unknown>)[part];
  }, row);
}

export function sortRows(
  rows: Record<string, unknown>[],
  column: TableColumn,
  direction: "asc" | "desc",
): Record<string, unknown>[] {
  const sorted = [...rows].sort((a, b) => {
    const av = getCellValue(a, column.key);
    const bv = getCellValue(b, column.key);
    return compareValues(av, bv);
  });
  return direction === "desc" ? sorted.reverse() : sorted;
}

function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b));
}

export function defaultSort(payload: CdsTablePayload): {
  column: string;
  direction: "asc" | "desc";
} {
  return {
    column: payload.render?.sort_default ?? "number",
    direction: payload.render?.sort_direction ?? "desc",
  };
}
