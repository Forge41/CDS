import { normalizePayload, renderTableDocument } from "./render.js";
import type { CdsTablePayload } from "./types.js";

const app = document.querySelector("#app");
if (!app) throw new Error("Missing #app");

function mount(payload: CdsTablePayload): void {
  document.title = `CDS Table — ${payload.capability_id}`;
  app.innerHTML = renderTableDocument(payload)
    .replace(/^[\s\S]*<body>/, "")
    .replace(/<\/body>[\s\S]*$/, "");
}

function showDropZone(): void {
  app.innerHTML = `
    <div class="dropzone">
      <h1>CDS Table Renderer</h1>
      <p>Drop a CDS JSON payload here, or paste JSON below.</p>
      <textarea id="json-input" placeholder='Paste output from: npm run cds -- run issue.list --limit 5'></textarea>
      <button id="render-btn" type="button">Render table</button>
    </div>
    <style>
      body { margin: 0; font-family: Inter, ui-sans-serif, system-ui, sans-serif; background: #0b1020; color: #e8ecff; }
      .dropzone { max-width: 720px; margin: 48px auto; padding: 24px; }
      textarea { width: 100%; min-height: 220px; margin: 16px 0; padding: 12px; border-radius: 12px; border: 1px solid #243056; background: #121933; color: inherit; }
      button { padding: 10px 16px; border: 0; border-radius: 999px; background: #6ea8ff; color: #081023; font-weight: 600; cursor: pointer; }
    </style>
  `;

  const textarea = document.querySelector<HTMLTextAreaElement>("#json-input");
  const button = document.querySelector<HTMLButtonElement>("#render-btn");

  button?.addEventListener("click", () => {
    if (!textarea?.value.trim()) return;
    mount(normalizePayload(JSON.parse(textarea.value)));
  });

  app.addEventListener("dragover", (event) => {
    event.preventDefault();
  });

  app.addEventListener("drop", (event) => {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    file.text().then((text) => mount(normalizePayload(JSON.parse(text))));
  });
}

async function bootstrap(): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const jsonPath = params.get("json");

  if (jsonPath) {
    const response = await fetch(jsonPath);
    mount(normalizePayload(await response.json()));
    return;
  }

  showDropZone();
}

bootstrap().catch((error) => {
  app.innerHTML = `<pre>${error instanceof Error ? error.message : String(error)}</pre>`;
});
