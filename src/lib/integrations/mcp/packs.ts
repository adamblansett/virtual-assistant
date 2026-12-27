/**
 * MCP Tool Pack Schema, Loader, Security-Boundary Validator, and Config Builder.
 *
 * Validates ready-to-use JSON preset packs under `config/mcp-packs/` and ensures:
 * - Strict schema compliance (transport, stdio command/args, HTTP bridge URL, env vars)
 * - No hardcoded plaintext secrets (all secret env vars use `${ENV_VAR}` placeholders)
 * - Mandatory HITL approval gates on consequential and high-risk tools
 * - Clean export to both Virtual Assistant `MCPClientService` and standard stdio `mcpServers` JSON
 */

import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { ActionRiskLevelSchema } from '@/types';
import { MCPClientService, MCPServerConfig } from './client';

export const MCPPackToolPolicySchema = z.object({
  name: z.string().min(1).regex(/^[a-z0-9_.-]+$/i, 'Tool name must be alphanumeric/underscore/dash/dot'),
  description: z.string().min(5),
  riskLevel: ActionRiskLevelSchema,
  requiresApproval: z.boolean(),
  blockedByDefault: z.boolean().default(false)
});
export type MCPPackToolPolicy = z.infer<typeof MCPPackToolPolicySchema>;

export const MCPSecurityBoundarySchema = z.object({
  filesystemAccess: z.enum(['none', 'read_only_workspace', 'sandboxed_write']),
  networkAccess: z.enum(['none', 'allowlisted_apis', 'internal_only']),
  databaseAccess: z.enum(['none', 'read_only_role', 'staging_dry_run_only']).default('none'),
  maxConcurrentCalls: z.number().int().min(1).max(32).default(4),
  timeoutMs: z.number().int().min(1000).max(120000).default(15000),
  allowedPaths: z.array(z.string()).default([]),
  prohibitedOperations: z.array(z.string()).min(1)
});
export type MCPSecurityBoundary = z.infer<typeof MCPSecurityBoundarySchema>;

export const MCPHitlPolicySchema = z.object({
  autoApproveRiskLevels: z.array(ActionRiskLevelSchema).default(['read']),
  requireApprovalRiskLevels: z.array(ActionRiskLevelSchema).default(['consequential', 'high_risk']),
  approvalChannels: z.array(z.enum(['web_dashboard', 'telegram', 'slack', 'whatsapp'])).min(1),
  requireInlinePreview: z.boolean().default(true),
  notes: z.string().min(5)
});
export type MCPHitlPolicy = z.infer<typeof MCPHitlPolicySchema>;

export const MCPStdioConfigSchema = z.object({
  command: z.string().min(1),
  args: z.array(z.string()).min(1),
  env: z.record(z.string(), z.string()).default({})
});
export type MCPStdioConfig = z.infer<typeof MCPStdioConfigSchema>;

export const MCPHttpBridgeConfigSchema = z.object({
  endpointUrl: z.string().url(),
  transport: z.enum(['http-jsonrpc', 'sse']).default('http-jsonrpc'),
  bridgeCommand: z.string().min(5)
});
export type MCPHttpBridgeConfig = z.infer<typeof MCPHttpBridgeConfigSchema>;

export const MCPPackServerSchema = z.object({
  id: z.string().min(2).regex(/^[a-z0-9_-]+$/, 'Server ID must be lowercase slug'),
  name: z.string().min(3),
  package: z.string().min(2),
  description: z.string().min(10),
  enabledByDefault: z.boolean().default(true),
  requiredEnv: z.array(z.string().regex(/^[A-Z][A-Z0-9_]*$/)).default([]),
  optionalEnv: z.array(z.string().regex(/^[A-Z][A-Z0-9_]*$/)).default([]),
  stdio: MCPStdioConfigSchema,
  httpBridge: MCPHttpBridgeConfigSchema,
  securityBoundaries: MCPSecurityBoundarySchema,
  hitlPolicy: MCPHitlPolicySchema,
  tools: z.array(MCPPackToolPolicySchema).min(1)
});
export type MCPPackServer = z.infer<typeof MCPPackServerSchema>;

export const MCPToolPackSchema = z.object({
  $schema: z.string().optional(),
  packId: z.string().min(2).regex(/^[a-z0-9-]+$/),
  name: z.string().min(3),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  category: z.enum(['productivity-devops', 'security-audit', 'database-backend', 'ai-workforce']),
  description: z.string().min(15),
  recommendedModelTier: z.enum(['16GB', '24GB', '48GB', '80GB']),
  servers: z.array(MCPPackServerSchema).min(1)
});
export type MCPToolPack = z.infer<typeof MCPToolPackSchema>;

export interface MCPPackAuditResult {
  valid: boolean;
  packId: string;
  errors: string[];
  warnings: string[];
}

const SECRET_LIKE_ENV_KEY = /(TOKEN|SECRET|KEY|PASSWORD|URL|URI|CREDENTIAL|AUTH)/i;
const ENV_PLACEHOLDER_PATTERN = /^\$\{[A-Z][A-Z0-9_]*\}$/;
const EMBEDDED_PLACEHOLDER_REGEX = /\$\{([A-Z][A-Z0-9_]*)\}/g;

/**
 * Audits a parsed MCP Tool Pack for security & HITL policy invariants beyond structural JSON Schema validation.
 */
export function auditMCPToolPackSecurity(pack: MCPToolPack): MCPPackAuditResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const server of pack.servers) {
    const declaredEnv = new Set([...server.requiredEnv, ...server.optionalEnv]);

    // 1. Ensure secret-like env vars never embed literal credentials
    for (const [key, val] of Object.entries(server.stdio.env)) {
      if (SECRET_LIKE_ENV_KEY.test(key) && val.length > 0 && !ENV_PLACEHOLDER_PATTERN.test(val)) {
        errors.push(
          `Server "${server.id}" env "${key}" appears to hold a literal value instead of a \${ENV_VAR} placeholder.`
        );
      }

      // Check every ${VAR} placeholder is declared in requiredEnv or optionalEnv
      for (const match of val.matchAll(EMBEDDED_PLACEHOLDER_REGEX)) {
        const varName = match[1];
        if (!declaredEnv.has(varName)) {
          errors.push(
            `Server "${server.id}" env "${key}" references undeclared placeholder \${${varName}}.`
          );
        }
      }
    }

    // Check args placeholders too
    for (const arg of server.stdio.args) {
      for (const match of arg.matchAll(EMBEDDED_PLACEHOLDER_REGEX)) {
        const varName = match[1];
        if (!declaredEnv.has(varName)) {
          errors.push(
            `Server "${server.id}" stdio arg references undeclared placeholder \${${varName}}.`
          );
        }
      }
    }

    // 2. Enforce HITL invariants on consequential and high_risk tools
    for (const tool of server.tools) {
      if ((tool.riskLevel === 'consequential' || tool.riskLevel === 'high_risk') && !tool.requiresApproval) {
        errors.push(
          `Server "${server.id}" tool "${tool.name}" is "${tool.riskLevel}" and MUST set requiresApproval=true.`
        );
      }
      if (tool.riskLevel === 'high_risk' && !tool.blockedByDefault) {
        warnings.push(
          `Server "${server.id}" high_risk tool "${tool.name}" is not blockedByDefault; ensure explicit policy override.`
        );
      }
    }

    // 3. Ensure HITL policy never auto-approves consequential or high-risk actions
    if (
      server.hitlPolicy.autoApproveRiskLevels.includes('consequential') ||
      server.hitlPolicy.autoApproveRiskLevels.includes('high_risk')
    ) {
      errors.push(
        `Server "${server.id}" hitlPolicy must never auto-approve consequential or high_risk operations.`
      );
    }

    // 4. Localhost HTTP bridge sanity check (avoid exposing unauthenticated non-localhost endpoints in templates)
    if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(server.httpBridge.endpointUrl)) {
      warnings.push(
        `Server "${server.id}" httpBridge.endpointUrl points outside localhost; ensure TLS + Bearer authentication.`
      );
    }
  }

  return {
    valid: errors.length === 0,
    packId: pack.packId,
    errors,
    warnings
  };
}

/**
 * Loads and validates a single MCP Tool Pack JSON file from disk.
 */
export function loadMCPToolPackFromFile(filePath: string): {
  pack: MCPToolPack;
  audit: MCPPackAuditResult;
} {
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsedJson: unknown = JSON.parse(raw);
  const pack = MCPToolPackSchema.parse(parsedJson);
  const audit = auditMCPToolPackSecurity(pack);
  return { pack, audit };
}

/**
 * Loads all MCP Tool Pack JSON presets from a directory (default: `<cwd>/config/mcp-packs`).
 * Excludes `schema.json`.
 */
export function loadAllMCPToolPacks(
  packsDir: string = path.resolve(process.cwd(), 'config/mcp-packs')
): Array<{ fileName: string; filePath: string; pack: MCPToolPack; audit: MCPPackAuditResult }> {
  const entries = fs
    .readdirSync(packsDir)
    .filter((name) => name.endsWith('.json') && name !== 'schema.json')
    .sort();

  return entries.map((fileName) => {
    const filePath = path.join(packsDir, fileName);
    const { pack, audit } = loadMCPToolPackFromFile(filePath);
    return { fileName, filePath, pack, audit };
  });
}

/**
 * Converts one or more validated MCP Tool Packs into standard `mcpServers` JSON
 * compatible with Claude Desktop, Cursor, Windsurf, and generic stdio MCP clients.
 */
export function buildStdioClientConfig(packs: MCPToolPack[]): {
  mcpServers: Record<string, { command: string; args: string[]; env: Record<string, string> }>;
} {
  const mcpServers: Record<string, { command: string; args: string[]; env: Record<string, string> }> = {};
  for (const pack of packs) {
    for (const server of pack.servers) {
      mcpServers[server.id] = {
        command: server.stdio.command,
        args: [...server.stdio.args],
        env: { ...server.stdio.env }
      };
    }
  }
  return { mcpServers };
}

/**
 * Registers all servers from a validated MCP Tool Pack into Virtual Assistant's `MCPClientService`.
 */
export function registerMCPToolPackInClient(pack: MCPToolPack): MCPServerConfig[] {
  const audit = auditMCPToolPackSecurity(pack);
  if (!audit.valid) {
    throw new Error(`Refusing to register invalid MCP pack "${pack.packId}": ${audit.errors.join('; ')}`);
  }

  return pack.servers.map((server) =>
    MCPClientService.registerServer({
      id: server.id,
      name: server.name,
      endpointUrl: server.httpBridge.endpointUrl,
      transport: server.httpBridge.transport,
      enabled: server.enabledByDefault,
      discoveredTools: server.tools
        .filter((t) => !t.blockedByDefault)
        .map((t) => ({
          name: t.name,
          description: t.description
        }))
    })
  );
}
