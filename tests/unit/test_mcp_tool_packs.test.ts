import fs from 'fs';
import path from 'path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  MCPToolPackSchema,
  auditMCPToolPackSecurity,
  loadAllMCPToolPacks,
  buildStdioClientConfig,
  registerMCPToolPackInClient
} from '@/lib/integrations/mcp/packs';
import { MCPClientService } from '@/lib/integrations/mcp/client';

const PACKS_DIR = path.resolve(process.cwd(), 'config/mcp-packs');

describe('MCP Tool Pack Presets - Schema & Security Boundary Validation', () => {
  beforeEach(() => {
    MCPClientService.reset();
  });

  it('ships a valid JSON Schema file at config/mcp-packs/schema.json', () => {
    const schemaPath = path.join(PACKS_DIR, 'schema.json');
    expect(fs.existsSync(schemaPath)).toBe(true);

    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    expect(schema.$schema).toContain('json-schema.org');
    expect(schema.type).toBe('object');
    expect(schema.required).toEqual(
      expect.arrayContaining(['packId', 'name', 'version', 'category', 'description', 'servers'])
    );
  });

  it('validates every JSON preset in config/mcp-packs/ against MCPToolPackSchema and security invariants', () => {
    const loadedPacks = loadAllMCPToolPacks(PACKS_DIR);
    expect(loadedPacks.length).toBeGreaterThanOrEqual(4);

    const packIds = loadedPacks.map((entry) => entry.pack.packId);
    expect(packIds).toContain('productivity-devops');
    expect(packIds).toContain('security-audit');
    expect(packIds).toContain('database-backend');
    expect(packIds).toContain('ai-workforce');

    for (const entry of loadedPacks) {
      // Strict Zod validation
      const parsed = MCPToolPackSchema.safeParse(entry.pack);
      expect(parsed.success, `Schema failed for ${entry.fileName}`).toBe(true);

      // Security & HITL invariants
      expect(
        entry.audit.valid,
        `Security audit failed for ${entry.fileName}: ${entry.audit.errors.join('; ')}`
      ).toBe(true);
      expect(entry.audit.errors).toEqual([]);
      expect(entry.audit.warnings).toEqual([]);
    }
  });

  it('includes all required security, database, and workforce MCP packages across presets', () => {
    const loadedPacks = loadAllMCPToolPacks(PACKS_DIR);
    const packagesByPack = new Map(
      loadedPacks.map((entry) => [
        entry.pack.packId,
        entry.pack.servers.map((s) => s.package)
      ])
    );

    expect(packagesByPack.get('security-audit')).toEqual(
      expect.arrayContaining([
        '@adamblansett/ai-security-brain-mcp',
        'vibe-audit',
        'env-guard-mcp'
      ])
    );

    expect(packagesByPack.get('database-backend')).toEqual(
      expect.arrayContaining(['ai-dba-mcp', 'pg-migration-guard-mcp'])
    );

    expect(packagesByPack.get('ai-workforce')).toEqual(
      expect.arrayContaining(['ai-workforce-mcp'])
    );
  });

  it('rejects insecure packs with hardcoded secrets, undeclared env placeholders, or missing HITL approvals', () => {
    const loadedPacks = loadAllMCPToolPacks(PACKS_DIR);
    const securityPack = structuredClone(
      loadedPacks.find((e) => e.pack.packId === 'productivity-devops')!.pack
    );

    // Inject three violations
    securityPack.servers[0].stdio.env.GITHUB_PERSONAL_ACCESS_TOKEN = 'ghp_hardcoded_secret_12345';
    securityPack.servers[0].stdio.env.EXTRA_VAR = '${UNDECLARED_VAR}';
    const mergeTool = securityPack.servers[0].tools.find((t) => t.name === 'merge_pull_request')!;
    mergeTool.requiresApproval = false;

    const audit = auditMCPToolPackSecurity(securityPack);
    expect(audit.valid).toBe(false);
    expect(audit.errors.some((e) => e.includes('literal value'))).toBe(true);
    expect(audit.errors.some((e) => e.includes('UNDECLARED_VAR'))).toBe(true);
    expect(audit.errors.some((e) => e.includes('requiresApproval=true'))).toBe(true);
  });

  it('exports valid stdio mcpServers JSON and registers non-blocked tools in MCPClientService', () => {
    const loadedPacks = loadAllMCPToolPacks(PACKS_DIR);
    const packs = loadedPacks.map((e) => e.pack);

    const stdioConfig = buildStdioClientConfig(packs);
    expect(Object.keys(stdioConfig.mcpServers)).toEqual(
      expect.arrayContaining([
        'github',
        'linear',
        'notion',
        'ai_security_brain',
        'vibe_audit',
        'env_guard',
        'ai_dba',
        'pg_migration_guard',
        'ai_workforce'
      ])
    );

    const dbPack = packs.find((p) => p.packId === 'database-backend')!;
    const registered = registerMCPToolPackInClient(dbPack);
    expect(registered).toHaveLength(2);

    const aiDba = MCPClientService.getServer('ai_dba');
    expect(aiDba).toBeDefined();
    // High-risk blockedByDefault tool `execute_ddl_change` must NOT be registered
    expect(aiDba?.discoveredTools.map((t) => t.name)).not.toContain('execute_ddl_change');
    expect(aiDba?.discoveredTools.map((t) => t.name)).toContain('explain_query_plan');
  });
});
