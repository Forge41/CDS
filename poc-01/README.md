# CDS POC-01 — End-to-End Proof of Concept

This POC demonstrates the **Capability Declaration Standard (CDS)** workflow: define capabilities in a spec, link them to a real CLI, run commands through CDS, and auto-render the result — without writing custom UI code per command.

Based on the [CDS working paper](./capability-declaration-standard-draft-v0.1.pdf) (draft v0.1).

---

## What this POC proves

| CDS concept | How it's demonstrated |
|-------------|----------------------|
| **Usecase spec** | YAML files describe *what* a capability does (inputs, outputs, errors) |
| **Adapter separation** | `spec/adapters/github-cli.yaml` maps spec → actual `gh` flags and JSON fields |
| **Tree-path invocation** | `cds gh issue list` resolves to capability `issue.list` from tree position |
| **Type-driven navigation** | `issue.list` auto-links to `issue.view` via DTO compatibility |
| **Rendering contract** | DTO field roles (`status`, `actor`, `timestamp`) drive table formatting |
| **Review-first safety** | Destructive actions (`pr.merge`) blocked without `--confirm` |
| **Link step** | `cds link gh` binds spec to the `gh` binary on your machine |

**Not in this POC:** OpenAPI → CDS conversion (`cds convert`). The spec is written manually.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  cds gh issue list --limit 5                                │
└──────────────────────────┬──────────────────────────────────┘
                           │
         ┌─────────────────▼─────────────────┐
         │  .cds/link.yaml                   │  ← created by `cds link gh`
         │  (spec ↔ gh binary)               │
         └─────────────────┬─────────────────┘
                           │
         ┌─────────────────▼─────────────────┐
         │  spec/                            │
         │  ├── pr/list.yaml    (usecase)    │
         │  ├── dto/IssueSummary.yaml        │
         │  └── adapters/github-cli.yaml     │
         └─────────────────┬─────────────────┘
                           │
         ┌─────────────────▼─────────────────┐
         │  runtime/                         │
         │  resolve path → build argv →      │
         │  spawn gh → enrich with schema    │
         └─────────────────┬─────────────────┘
                           │
         ┌─────────────────▼─────────────────┐
         │  table/                           │
         │  generic renderer (field roles)   │
         │  → .cds/output/latest.html        │
         └───────────────────────────────────┘
```

---

## Project structure

```
poc-01/
├── spec/                    # CDS spec (manual, source of truth)
│   ├── cli.yaml             # Root: CLI name + domains
│   ├── pr/                  # Pull request capabilities
│   ├── issue/               # Issue capabilities
│   ├── dto/                 # Typed data contracts + field roles
│   ├── render/table.yaml    # Generic table rendering contract
│   └── adapters/
│       └── github-cli.yaml  # gh flag/JSON/exit-code mappings
├── runtime/                 # CDS engine (link, execute, enrich)
├── table/                   # Generic table renderer
├── .cds/
│   ├── link.yaml            # Created by `cds link` (gitignored)
│   └── output/latest.html   # Last rendered table (gitignored)
└── package.json             # Entry point: npm run cds
```

---

## Prerequisites

- **Node.js** 18+
- **GitHub CLI** (`gh`) installed and authenticated
- Run commands from inside a **git repo** where `gh` works

```bash
gh auth status
gh issue list    # should work on its own
```

---

## Setup (one time)

```bash
cd poc-01

# Install root + workspace deps
npm install
cd runtime && npm install && cd ..
cd table && npm install && cd ..

# Link CDS spec to gh binary
npm run cds -- link gh
```

This writes `.cds/link.yaml` binding your spec to `gh`.

---

## End-to-end walkthrough

### 1. Define the spec (already done)

Example — `spec/issue/list.yaml`:

```yaml
output:
  type: table
  produces: IssueSummary
  render:
    layout: table
    contract: ../render/table.yaml
    sort_default: created_at
```

Example — `spec/dto/IssueSummary.yaml` field roles:

```yaml
fields:
  - name: number
    role: identifier    # compact, clickable
  - name: title
    role: primary       # bold
  - name: state
    role: status        # colored badge
  - name: author
    role: actor         # username chip
```

### 2. Link spec to gh

```bash
npm run cds -- link gh
```

CDS verifies `gh` is on PATH and writes `.cds/link.yaml`.

### 3. Run a capability

```bash
npm run cds -- gh issue list --limit 5
```

What happens:

1. CDS resolves `gh issue list` → capability `issue.list`
2. Reads adapter mapping → builds: `gh issue list --limit 5 --state open --json number,title,...`
3. Executes `gh`, normalizes JSON field names (`createdAt` → `created_at`)
4. Attaches DTO schema + render contract to the response
5. Renders an HTML table → `.cds/output/latest.html`

### 4. View the result

**Inside Cursor:**

```bash
npm run cds -- gh issue list --limit 5 --cursor
```

Then **Cmd+Shift+P → Simple Browser: Show** → paste the `file://` URL.

**Preview server (Ports panel):**

```bash
# Terminal 1
npm run cds -- preview

# Terminal 2
npm run cds -- gh issue list --limit 5
```

Open **Ports → 9321 → Open in Browser** in Cursor.

**System browser:**

```bash
npm run cds -- gh issue list --limit 5 --open
```

---

## Commands reference

### Link

```bash
npm run cds -- link gh          # Bind spec to gh
npm run cds -- link status      # Show current link config
```

### Run capabilities (tree path)

```bash
# Issues
npm run cds -- gh issue list --limit 5
npm run cds -- gh issue view --number 1

# Pull requests
npm run cds -- gh pr list --limit 5
npm run cds -- gh pr view --number 1
npm run cds -- gh pr merge --number 1 --confirm   # destructive, needs --confirm
```

### Flags

| Flag | Effect |
|------|--------|
| `--cursor` | Print Simple Browser URL (preview inside Cursor) |
| `--open` | Open rendered HTML in system browser |
| `--json` | Raw JSON output, skip rendering |
| `--dry-run` | Print gh command without executing |
| `--confirm` | Required for destructive actions (merge, close) |

### Inspect spec

```bash
npm run cds -- discover
npm run cds -- graph
npm run cds -- describe issue.list
```

### Standalone table render (from saved JSON)

```bash
npm run cds -- gh issue list --limit 5 --json > /tmp/out.json
cd table && npm run render -- /tmp/out.json
open output.html
```

---

## Capabilities included

| Command | Capability | Output type | DTO |
|---------|-----------|-------------|-----|
| `gh issue list` | `issue.list` | table | IssueSummary |
| `gh issue view` | `issue.view` | detail | IssueDetail |
| `gh pr list` | `pr.list` | table | PullRequestSummary |
| `gh pr view` | `pr.view` | detail | PullRequestDetail |
| `gh pr merge` | `pr.merge` | action | — (destructive) |
| `gh pr close` | `pr.close` | action | — (destructive) |

### Type-driven navigation (auto-derived)

```
issue.list ──[IssueSummary.number]──▶ issue.view
pr.list    ──[PullRequestSummary.number]──▶ pr.view
pr.list    ──[PullRequestSummary.number]──▶ pr.merge  (destructive)
pr.list    ──[PullRequestSummary.number]──▶ pr.close  (destructive)
```

No routing config needed — navigation is inferred from DTO `consumes` / `produces`.

---

## How adapter linking works

`spec/adapters/github-cli.yaml` is the bridge between CDS spec and real `gh` commands:

```yaml
issue.list:
  args: [issue, list]
  flags:
    input.limit: --limit
    input.state: --state
  output_flag: --json
  output_fields: [number, title, state, author, createdAt, ...]
  field_map:
    createdAt: created_at      # gh camelCase → CDS snake_case
  exit_codes:
    4: AUTH_EXPIRED
    404: NOT_FOUND
```

The usecase spec (`issue/list.yaml`) never mentions flags or JSON field names — that's the adapter's job.

---

## What's next (not in POC-01)

- [ ] `cds convert` — OpenAPI / external spec → CDS spec
- [ ] Detail view renderer (`output.type: detail`)
- [ ] Row-click navigation (list → view in UI)
- [ ] MCP tool auto-derivation from spec
- [ ] Inference mode (Tier 1) for CLIs without a spec
- [ ] `-R owner/repo` repo override in adapter

---

## Troubleshooting

**`CDS is not linked yet`**
→ Run `npm run cds -- link gh` from `poc-01/`

**Empty issue/PR list**
→ Make sure you're in a git repo with open issues/PRs, and `gh auth status` is OK

**`Binary "gh" not found`**
→ Install GitHub CLI: https://cli.github.com

**Preview server port in use**
→ Kill the existing process or change port in `runtime/src/preview-server.ts`
