import { getCellValue } from "./columns.js";

const EMPTY = "—";

export function formatCellHtml(
  row: Record<string, unknown>,
  key: string,
  role?: string,
): string {
  const value = getCellValue(row, key);
  const escaped = (text: string) =>
    text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  switch (role) {
    case "status":
      return `<span class="badge badge-${statusClass(value)}">${escaped(formatStatus(value))}</span>`;
    case "actor":
      return `<span class="chip">${escaped(formatActor(value))}</span>`;
    case "timestamp":
      return `<span class="timestamp" title="${escaped(String(value ?? ""))}">${escaped(formatTimestamp(value))}</span>`;
    case "url":
      return value
        ? `<a class="link" href="${escaped(String(value))}" target="_blank" rel="noopener">Open</a>`
        : EMPTY;
    case "flag":
      return value
        ? `<span class="flag flag-on" title="true">✓</span>`
        : `<span class="flag flag-off" title="false">—</span>`;
    case "identifier":
      return `<span class="identifier">#${escaped(String(value ?? EMPTY))}</span>`;
    case "primary":
      return `<span class="primary">${escaped(String(value ?? EMPTY))}</span>`;
    case "count":
      return `<span class="count">${escaped(String(value ?? 0))}</span>`;
    default:
      if (Array.isArray(value)) {
        return escaped(formatArray(value));
      }
      if (value !== null && typeof value === "object") {
        return escaped(formatObject(value as Record<string, unknown>));
      }
      return escaped(String(value ?? EMPTY));
  }
}

function formatActor(value: unknown): string {
  if (value === null || value === undefined) return EMPTY;
  if (typeof value === "object" && "login" in (value as object)) {
    return String((value as { login: string }).login);
  }
  return String(value);
}

function formatStatus(value: unknown): string {
  if (Array.isArray(value)) {
    return (
      value
        .map((item) =>
          typeof item === "object" && item && "name" in item
            ? String((item as { name: string }).name)
            : String(item),
        )
        .join(", ") || EMPTY
    );
  }
  return String(value ?? EMPTY).toLowerCase();
}

function statusClass(value: unknown): string {
  const text = formatStatus(value);
  if (text.includes("open")) return "open";
  if (text.includes("closed")) return "closed";
  if (text.includes("merged")) return "merged";
  return "neutral";
}

function formatTimestamp(value: unknown): string {
  if (!value) return EMPTY;
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

function formatArray(value: unknown[]): string {
  if (value.length === 0) return EMPTY;
  return value
    .map((item) =>
      typeof item === "object" && item && "name" in item
        ? String((item as { name: string }).name)
        : String(item),
    )
    .join(", ");
}

function formatObject(value: Record<string, unknown>): string {
  if ("login" in value) return String(value.login);
  if ("name" in value) return String(value.name);
  return JSON.stringify(value);
}
