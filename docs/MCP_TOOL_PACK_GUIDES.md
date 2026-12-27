# MCP Tool Pack Guides & Ready-to-Use Configuration Presets

Virtual Assistant includes a built-in JSON-RPC 2.0 **Model Context Protocol (MCP) Client** ([`MCPClientService`](../src/lib/integrations/mcp/client.ts), `/api/integrations/mcp`) that discovers external tools (`tools/list`), registers them into `ToolRegistry` (`mcp_<serverId>_<toolName>`), and enforces Virtual Assistant's 4-tier server-side **PolicyEngine** (`read`, `reversible_write`, `consequential`, `high_risk`).

To make production rollouts repeatable and safe, this repository ships four schema-validated **MCP Tool Pack** JSON presets under [`config/mcp-packs/`](../config/mcp-packs/), validated by [`src/lib/integrations/mcp/packs.ts`](../src/lib/integrations/mcp/packs.ts) and the CI unit test suite.

---

## 1. Available MCP Tool Packs

| Pack Preset | File | Included MCP Servers | Primary Use Case | Min Model Tier |
| :--- | :--- | :--- | :--- | :---: |
| **Productivity & DevOps** | [`productivity-devops.json`](../config/mcp-packs/productivity-devops.json) | `@modelcontextprotocol/server-github`, `mcp-linear`, `@notionhq/notion-mcp-server` | PR briefings, sprint issue triage, executive wiki retrieval | 16 GB |
| **Security & Audit** | [`security-audit.json`](../config/mcp-packs/security-audit.json) | `@adamblansett/ai-security-brain-mcp`, `vibe-audit`, `env-guard-mcp` | OWASP LLM threat modeling, static code audit, `.env` secret hygiene | 24 GB |
| **Database & Backend** | [`database-backend.json`](../config/mcp-packs/database-backend.json) | `ai-dba-mcp`, `pg-migration-guard-mcp` | Read-only PostgreSQL `EXPLAIN` diagnostics & DDL lock-safety linting | 24 GB |
| **AI Workforce** | [`ai-workforce.json`](../config/mcp-packs/ai-workforce.json) | `ai-workforce-mcp` | Multi-agent specialist delegation with bounded cost & HITL gates | 48 GB |

Every preset references [`config/mcp-packs/schema.json`](../config/mcp-packs/schema.json) and is verified in CI to ensure:
- **Zero hardcoded secrets:** all tokens, API keys, and connection URLs use `${ENV_VAR}` placeholders declared in `requiredEnv` / `optionalEnv`.
- **Mandatory HITL approvals:** every `consequential` and `high_risk` tool enforces `requiresApproval: true`, and `autoApproveRiskLevels` can never include `consequential` or `high_risk`.
- **Explicit security boundaries:** filesystem scope, network posture, DB role restriction, concurrency limits, and prohibited operations are declared per server.

---

## 2. Transport Setup: `stdio` vs HTTP JSON-RPC Bridge

Most open-source MCP packages communicate over **`stdio`**. You can use the JSON presets in two ways:

### Option A: Connect to Virtual Assistant's HTTP/JSON-RPC MCP Client
Virtual Assistant's [`MCPClientService`](../src/lib/integrations/mcp/client.ts) communicates over local HTTP JSON-RPC 2.0 (`http://localhost:8091..8099/mcp`). Wrap any `stdio` MCP server with a local-only bridge (such as `supergateway`) bound to `127.0.0.1` / `localhost`:

```bash
# Example: Expose @adamblansett/ai-security-brain-mcp locally on port 8094
export VA_AUDIT_WORKSPACE_DIR="/path/to/repo"
npx -y supergateway \
  --stdio "npx -y @adamblansett/ai-security-brain-mcp" \
  --port 8094 \
  --streamableHttpPath /mcp
```

Then register the server in the **Integrations & BYOK → MCP Servers** dashboard card or via `/api/integrations/mcp`, or load the pack programmatically:

```ts
import { loadMCPToolPackFromFile, registerMCPToolPackInClient } from '@/lib/integrations/mcp/packs';

const { pack } = loadMCPToolPackFromFile('config/mcp-packs/security-audit.json');
registerMCPToolPackInClient(pack);
```

### Option B: Direct `stdio` Client Export (Claude Desktop / Cursor / Windsurf)
Use `buildStdioClientConfig()` from [`src/lib/integrations/mcp/packs.ts`](../src/lib/integrations/mcp/packs.ts) to emit a standard `mcpServers` block from any combination of packs, then substitute `${ENV_VAR}` values from your local secret manager or shell environment.

> **Security Rule:** Never bind unauthenticated MCP HTTP bridges to `0.0.0.0` on a public interface. Keep bridges on `127.0.0.1` or place them behind TLS + `Authorization: Bearer <token>` stored in Virtual Assistant's AES-256-GCM credential vault.

---

## 3. Pack-by-Pack Implementation Guides

### 3.1 Productivity & DevOps Pack
**Preset:** [`config/mcp-packs/productivity-devops.json`](../config/mcp-packs/productivity-devops.json)

**Included Servers:**
1. **`github` (`@modelcontextprotocol/server-github`)** — PR status briefings, issue creation, HITL-gated merges.
2. **`linear` (`mcp-linear`)** — Cycle progress lookups, blocker summaries, ticket creation.
3. **`notion` (`@notionhq/notion-mcp-server`)** — Executive wiki search, board memo retrieval, HITL-gated page publishing.

**Environment Variables (Least-Privilege Scopes):**
```bash
# Fine-grained GitHub PAT: read-only PRs/contents + issues:write (omit repo admin & delete scopes)
export GITHUB_PERSONAL_ACCESS_TOKEN="github_pat_..."
# Linear API key scoped to target engineering team
export LINEAR_API_KEY="lin_api_..."
# Notion internal integration token shared ONLY with specific executive pages/databases
export NOTION_TOKEN="ntn_..."
```

**Security Boundaries & HITL Policy:**
- `filesystemAccess: none`, `databaseAccess: none`, `networkAccess: allowlisted_apis`.
- **Auto-approved (`read`):** `list_pull_requests`, `search_issues`, `search_pages`.
- **Reversible write:** `create_issue` (can be reviewed or closed cleanly).
- **HITL Approval Required (`consequential`):** `merge_pull_request`, `publish_page_update` — pauses execution and sends inline parameter preview to Web Dashboard, Telegram, or Slack before running.

---

### 3.2 Security & Audit Pack
**Preset:** [`config/mcp-packs/security-audit.json`](../config/mcp-packs/security-audit.json)

**Included Servers:**
1. **`ai_security_brain` (`@adamblansett/ai-security-brain-mcp`)** — Architecture threat modeling, OWASP LLM/Agentic risk reviews, prompt-injection & authorization control checks.
2. **`vibe_audit` (`vibe-audit`)** — Static security audit of AI-generated and full-stack codebases (SQLi/XSS/SSRF sinks, broken auth, insecure defaults, hardcoded secrets).
3. **`env_guard` (`env-guard-mcp`)** — `.env` and secret-template hygiene scanner with mandatory redaction (`ENV_GUARD_REDACT_VALUES=true`) and secret rotation checklists.

**Environment Variables:**
```bash
# Pin all three servers to a single read-only audit workspace
export VA_AUDIT_WORKSPACE_DIR="/path/to/target-repo"
export SECURITY_BRAIN_POLICY_PROFILE="strict"
export VIBE_AUDIT_MIN_SEVERITY="medium"
export ENV_GUARD_STRICT_MODE="true"
```

**`stdio` & HTTP Bridge Launch Commands:**
```bash
# Port 8094 — AI Security Brain MCP
npx -y supergateway --stdio "npx -y @adamblansett/ai-security-brain-mcp" --port 8094 --streamableHttpPath /mcp

# Port 8095 — Vibe Audit MCP
npx -y supergateway --stdio "npx -y vibe-audit --mcp --root $VA_AUDIT_WORKSPACE_DIR" --port 8095 --streamableHttpPath /mcp

# Port 8096 — Env Guard MCP
ENV_GUARD_REDACT_VALUES=true npx -y supergateway --stdio "npx -y env-guard-mcp --workspace $VA_AUDIT_WORKSPACE_DIR" --port 8096 --streamableHttpPath /mcp
```

**Security Boundaries & HITL Policy:**
- **Air-gapped scanning:** `filesystemAccess: read_only_workspace`, `networkAccess: none`, `allowedPaths: ["${VA_AUDIT_WORKSPACE_DIR}"]`.
- **Zero plaintext secret echoing:** `env_guard` enforces `ENV_GUARD_REDACT_VALUES=true` so raw tokens never enter LLM context or audit logs.
- **No autonomous code mutation:** `analyze_threat_model`, `get_security_controls`, `scan_repository`, `scan_env_hygiene`, and `rotate_secret_plan` are `read`-only; `apply_security_patch` is `consequential` and strictly requires human diff preview and approval.

---

### 3.3 Database & Backend Pack
**Preset:** [`config/mcp-packs/database-backend.json`](../config/mcp-packs/database-backend.json)

**Included Servers:**
1. **`ai_dba` (`ai-dba-mcp`)** — PostgreSQL `EXPLAIN` query plan analysis, slow-query inspection, and missing index recommendations.
2. **`pg_migration_guard` (`pg-migration-guard-mcp`)** — Migration SQL linter detecting `ACCESS EXCLUSIVE` locks, non-`CONCURRENTLY` index creation, and destructive drops, with optional rollback-wrapped staging rehearsals.

**Environment Variables (Mandatory Read-Only Role):**
```bash
# Create a dedicated PostgreSQL read-only role before connecting ai-dba-mcp:
#   CREATE ROLE va_readonly LOGIN PASSWORD '...' NOSUPERUSER NOCREATEDB NOCREATEROLE;
#   ALTER ROLE va_readonly SET default_transaction_read_only = on;
#   ALTER ROLE va_readonly SET statement_timeout = '5000ms';
#   GRANT CONNECT ON DATABASE app_db TO va_readonly;
#   GRANT USAGE ON SCHEMA public TO va_readonly;
#   GRANT SELECT ON ALL TABLES IN SCHEMA public TO va_readonly;

export DATABASE_READONLY_URL="postgresql://va_readonly:...@db.internal:5432/app_db?sslmode=require"
export AI_DBA_STATEMENT_TIMEOUT_MS="5000"
export VA_MIGRATIONS_DIR="/path/to/repo/migrations"
export STAGING_DATABASE_URL="postgresql://va_staging:...@staging-db.internal:5432/app_staging?sslmode=require"
```

**Security Boundaries & HITL Policy:**
- `ai_dba` is restricted to `databaseAccess: read_only_role` (`AI_DBA_READ_ONLY=true`) and `networkAccess: internal_only`.
- `execute_ddl_change` is marked `riskLevel: high_risk` and **`blockedByDefault: true`** — `PolicyEngine` refuses execution by default so production schema changes always flow through version-controlled CI/CD migrations.
- `lint_migration_sql` runs automatically (`read`), while `run_staging_dry_run` is `consequential` and requires HITL approval before touching staging.

---

### 3.4 AI Workforce Orchestration Pack
**Preset:** [`config/mcp-packs/ai-workforce.json`](../config/mcp-packs/ai-workforce.json)

**Included Server:**
1. **`ai_workforce` (`ai-workforce-mcp`)** — Delegates structured multi-step research, drafting, QA, and specialist workstreams to bounded worker agents and aggregates deliverables back to the executive dashboard.

**Environment Variables:**
```bash
export AI_WORKFORCE_API_KEY="awf_live_..."
export AI_WORKFORCE_WORKSPACE_DIR="/path/to/virtual-assistant/data/workspace"
export AI_WORKFORCE_MAX_CONCURRENT_AGENTS="3"
export AI_WORKFORCE_MAX_COST_USD="5.00"
```

**Security Boundaries & HITL Policy:**
- **Bounded blast radius:** `filesystemAccess: sandboxed_write` strictly scoped to `${AI_WORKFORCE_WORKSPACE_DIR}`, hard concurrency limit (`AI_WORKFORCE_MAX_CONCURRENT_AGENTS`), and hard per-job spend cap (`AI_WORKFORCE_MAX_COST_USD`).
- **Auto-approved (`read`):** `list_worker_roles`, `get_job_status`.
- **HITL Approval Required (`consequential`):** `dispatch_workforce_task` — shows task scope, worker count, and cost cap in Web Dashboard / Telegram / Slack / WhatsApp before spawning agents.
- **Blocked by Default (`high_risk`):** `publish_external_deliverable` (`blockedByDefault: true`) so worker agents can never email customers or publish artifacts externally without executive sign-off.

---

## 4. Human-in-the-Loop (HITL) Governance & Prompt-Injection Defense

When MCP tools return external content (GitHub PR descriptions, Notion pages, scanned code comments, database rows), treat every payload as **untrusted input**:

1. **Risk Classification:** [`MCPClientService.classifyToolRisk()`](../src/lib/integrations/mcp/client.ts) automatically classifies read prefixes (`get_`, `list_`, `search_`, `read_`, `fetch_`, `find_`, `query_`) as `read`, destructive/external verbs (`delete`, `remove`, `drop`, `destroy`, `merge`, `deploy`, `publish`, `send`, `transfer`) as `consequential`, and everything else as `reversible_write`. Pack presets can tighten a tool further to `high_risk` + `blockedByDefault: true`.
2. **Inline Parameter Editing:** Before clicking **[✓ Approve]** in the Web Dashboard (or remote Telegram/Slack approval buttons), executives can inspect and edit tool arguments (`modifiedArguments`) to catch prompt-injected recipients, paths, or SQL targets.
3. **Immutable Audit Trail:** Every MCP tool invocation logs redacted parameters, approver identity, execution duration, and verification outcome via `AuditLogger`.

---

## 5. Validating Custom MCP Tool Packs

Any new preset added to `config/mcp-packs/*.json` is automatically validated by `tests/unit/test_mcp_tool_packs.test.ts`:

```bash
npm test -- tests/unit/test_mcp_tool_packs.test.ts
```

The test suite verifies:
- Structural schema compliance against [`MCPToolPackSchema`](../src/lib/integrations/mcp/packs.ts) and [`config/mcp-packs/schema.json`](../config/mcp-packs/schema.json)
- Absence of literal secrets in `stdio.env`
- All `${ENV_VAR}` placeholders are declared in `requiredEnv` or `optionalEnv`
- Mandatory HITL gates on every `consequential` and `high_risk` tool
- Valid `mcpServers` stdio export and `MCPClientService` registration
