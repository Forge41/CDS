import type { CdsTablePayload, TableColumn } from "./types.js";
import { asRows, defaultSort, resolveColumns, sortRows } from "./columns.js";
import { formatCellHtml } from "./roles.js";

export function renderTableDocument(payload: CdsTablePayload): string {
  const rows = asRows(payload.data);
  const columns = resolveColumns(payload);
  const sort = defaultSort(payload);
  const sortColumn =
    columns.find((column) => column.key === sort.column) ?? columns[0];
  const sortedRows = sortColumn
    ? sortRows(rows, sortColumn, sort.direction)
    : rows;

  const tableHtml = renderTableHtml(payload, columns, sortedRows);
  const styles = renderStyles();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CDS Table — ${escapeHtml(payload.capability_id)}</title>
  <style>${styles}</style>
</head>
<body>
  <div class="page">
    <header class="header">
      <div>
        <p class="eyebrow">CDS Table Renderer</p>
        <h1>${escapeHtml(payload.capability_id)}</h1>
        <p class="subtitle">${escapeHtml(payload.produces ?? "Inferred schema")} · ${rows.length} row${rows.length === 1 ? "" : "s"}</p>
      </div>
      ${payload.available_actions?.length ? renderActions(payload) : ""}
    </header>
    ${rows.length === 0 ? `<div class="empty">No rows to render.</div>` : tableHtml}
  </div>
</body>
</html>`;
}

function renderActions(payload: CdsTablePayload): string {
  const actions = payload.available_actions ?? [];
  const labels = actions.map((action) => action.to).join(", ");
  return `<div class="actions-hint">Row actions: ${escapeHtml(labels)}</div>`;
}

function renderTableHtml(
  payload: CdsTablePayload,
  columns: TableColumn[],
  rows: Record<string, unknown>[],
): string {
  const head = columns
    .map(
      (column) =>
        `<th data-key="${escapeHtml(column.key)}" class="col-${escapeHtml(column.role ?? "default")}">${escapeHtml(column.label)}</th>`,
    )
    .join("");

  const body = rows
    .map((row, index) => {
      const cells = columns
        .map(
          (column) =>
            `<td class="col-${escapeHtml(column.role ?? "default")}">${formatCellHtml(row, column.key, column.role)}</td>`,
        )
        .join("");
      const clickable = payload.render?.row_clickable !== false;
      return `<tr class="${clickable ? "clickable" : ""}" data-row-index="${index}">${cells}</tr>`;
    })
    .join("");

  return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderStyles(): string {
  return `
    :root {
      color-scheme: light dark;
      --bg: #0b1020;
      --panel: #121933;
      --panel-border: #243056;
      --text: #e8ecff;
      --muted: #93a0c6;
      --accent: #6ea8ff;
      --open: #1f8f4e;
      --closed: #8b3d4a;
      --merged: #5b44b3;
      --chip: #1a2447;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, ui-sans-serif, system-ui, sans-serif;
      background: linear-gradient(180deg, #0a0f1f 0%, #11182d 100%);
      color: var(--text);
      min-height: 100vh;
    }
    .page { max-width: 1200px; margin: 0 auto; padding: 32px 20px 48px; }
    .header { display: flex; justify-content: space-between; gap: 16px; margin-bottom: 24px; }
    .eyebrow { margin: 0 0 8px; color: var(--accent); font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; }
    h1 { margin: 0; font-size: 28px; }
    .subtitle { margin: 8px 0 0; color: var(--muted); }
    .actions-hint {
      align-self: flex-start;
      padding: 10px 14px;
      border: 1px solid var(--panel-border);
      border-radius: 999px;
      color: var(--muted);
      background: rgba(255,255,255,0.02);
      font-size: 13px;
    }
    .table-wrap {
      overflow: auto;
      border: 1px solid var(--panel-border);
      border-radius: 16px;
      background: rgba(18, 25, 51, 0.88);
      box-shadow: 0 20px 60px rgba(0,0,0,0.25);
    }
    table { width: 100%; border-collapse: collapse; min-width: 720px; }
    th, td { padding: 14px 16px; text-align: left; border-bottom: 1px solid var(--panel-border); vertical-align: middle; }
    th { font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); background: rgba(255,255,255,0.02); }
    tr:last-child td { border-bottom: none; }
    tr.clickable { cursor: pointer; }
    tr.clickable:hover { background: rgba(110, 168, 255, 0.08); }
    .primary { font-weight: 600; }
    .identifier { color: var(--muted); font-variant-numeric: tabular-nums; }
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      text-transform: lowercase;
    }
    .badge-open { background: rgba(31, 143, 78, 0.18); color: #7dffb2; }
    .badge-closed { background: rgba(139, 61, 74, 0.22); color: #ffb3be; }
    .badge-merged { background: rgba(91, 68, 179, 0.22); color: #cdb8ff; }
    .badge-neutral { background: rgba(255,255,255,0.08); color: var(--text); }
    .chip {
      display: inline-flex;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--chip);
      color: var(--text);
      font-size: 13px;
    }
    .timestamp, .count { color: var(--muted); font-variant-numeric: tabular-nums; }
    .link { color: var(--accent); text-decoration: none; }
    .link:hover { text-decoration: underline; }
    .empty {
      padding: 48px;
      text-align: center;
      color: var(--muted);
      border: 1px dashed var(--panel-border);
      border-radius: 16px;
    }
  `;
}

export function renderTableElement(payload: CdsTablePayload): HTMLElement {
  const container = document.createElement("div");
  container.innerHTML = renderTableDocument(payload);
  return container;
}

export function isTablePayload(value: unknown): value is CdsTablePayload {
  if (!value || typeof value !== "object") return false;
  const payload = value as CdsTablePayload;
  return typeof payload.capability_id === "string" && "data" in payload;
}

export function normalizePayload(value: unknown): CdsTablePayload {
  if (!isTablePayload(value)) {
    throw new Error("Invalid CDS payload: expected capability_id and data fields");
  }

  if (Array.isArray(value.data)) {
    return value;
  }

  throw new Error("Table renderer expects data to be an array of rows");
}
