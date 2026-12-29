/**
 * Ollama / vLLM Self-Hosted Model Benchmark Harness CLI.
 *
 * Usage:
 *   # Deterministic offline CI mode (no GPU or live endpoint required)
 *   npx tsx scripts/benchmark_models.ts --mock
 *
 *   # Live Ollama benchmark
 *   npx tsx scripts/benchmark_models.ts --runtime ollama --base-url http://localhost:11434/v1 --models qwen2.5:7b,qwen2.5:14b --iterations 5
 *
 *   # Live vLLM benchmark with JSON output
 *   npx tsx scripts/benchmark_models.ts --runtime vllm --base-url http://localhost:8000/v1 --models qwen2.5:14b --format json --out data/benchmark-report.json
 */

import fs from 'fs';
import path from 'path';
import {
  formatBenchmarkMatrixMarkdown,
  MODEL_BENCHMARK_PROFILES,
  runBenchmarkMatrix,
  RuntimeEngine
} from '../src/lib/ai/benchmark';

export interface BenchmarkCliArgs {
  mode: 'live' | 'mock';
  runtimes: RuntimeEngine[];
  modelIds?: string[];
  ollamaBaseUrl: string;
  vllmBaseUrl: string;
  apiKey?: string;
  iterations: number;
  contextTokens: number;
  concurrency: number;
  format: 'markdown' | 'json';
  outPath?: string;
  publishDocs: boolean;
  help: boolean;
}

export function parseBenchmarkCliArgs(argv: string[]): BenchmarkCliArgs {
  const args: BenchmarkCliArgs = {
    mode: 'live',
    runtimes: ['ollama'],
    ollamaBaseUrl: process.env.OLLAMA_BASE_URL || 'http://localhost:11434/v1',
    vllmBaseUrl: process.env.VLLM_BASE_URL || 'http://localhost:8000/v1',
    apiKey: process.env.OPEN_WEIGHT_API_KEY || undefined,
    iterations: 3,
    contextTokens: 8192,
    concurrency: 1,
    format: 'markdown',
    publishDocs: false,
    help: false
  };

  let explicitRuntime = false;
  let explicitIterations = false;

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    switch (token) {
      case '--mock':
        args.mode = 'mock';
        break;
      case '--publish-docs':
        args.publishDocs = true;
        break;
      case '--help':
      case '-h':
        args.help = true;
        break;
      case '--runtime': {
        const val = (argv[++i] || '').toLowerCase();
        explicitRuntime = true;
        if (val === 'both') {
          args.runtimes = ['ollama', 'vllm'];
        } else if (val === 'ollama' || val === 'vllm') {
          args.runtimes = [val];
        } else {
          throw new Error(`Invalid --runtime "${val}". Use ollama, vllm, or both.`);
        }
        break;
      }
      case '--models': {
        const raw = argv[++i] || '';
        args.modelIds = raw
          .split(',')
          .map((m) => m.trim())
          .filter(Boolean);
        break;
      }
      case '--base-url': {
        const url = argv[++i] || '';
        if (args.runtimes.length === 1 && args.runtimes[0] === 'vllm') {
          args.vllmBaseUrl = url;
        } else {
          args.ollamaBaseUrl = url;
        }
        break;
      }
      case '--ollama-url':
        args.ollamaBaseUrl = argv[++i] || args.ollamaBaseUrl;
        break;
      case '--vllm-url':
        args.vllmBaseUrl = argv[++i] || args.vllmBaseUrl;
        break;
      case '--api-key':
        args.apiKey = argv[++i];
        break;
      case '--iterations': {
        const parsed = Number.parseInt(argv[++i] || '', 10);
        if (!Number.isFinite(parsed) || parsed < 1) {
          throw new Error('--iterations must be a positive integer.');
        }
        args.iterations = parsed;
        explicitIterations = true;
        break;
      }
      case '--context-tokens': {
        const parsed = Number.parseInt(argv[++i] || '', 10);
        if (!Number.isFinite(parsed) || parsed < 512) {
          throw new Error('--context-tokens must be an integer >= 512.');
        }
        args.contextTokens = parsed;
        break;
      }
      case '--concurrency': {
        const parsed = Number.parseInt(argv[++i] || '', 10);
        if (!Number.isFinite(parsed) || parsed < 1) {
          throw new Error('--concurrency must be a positive integer.');
        }
        args.concurrency = parsed;
        break;
      }
      case '--format': {
        const fmt = (argv[++i] || '').toLowerCase();
        if (fmt !== 'markdown' && fmt !== 'json') {
          throw new Error('--format must be "markdown" or "json".');
        }
        args.format = fmt;
        break;
      }
      case '--out':
        args.outPath = argv[++i];
        break;
      default:
        throw new Error(`Unknown CLI argument: ${token}`);
    }
  }

  if (args.mode === 'mock') {
    if (!explicitRuntime) args.runtimes = ['ollama', 'vllm'];
    if (!explicitIterations) args.iterations = 5;
  } else if (!args.modelIds || args.modelIds.length === 0) {
    args.modelIds = [process.env.OPEN_WEIGHT_MODEL || 'qwen2.5:14b'];
  }

  return args;
}

function printUsage(): void {
  const availableModels = MODEL_BENCHMARK_PROFILES.map((p) => p.id).join(', ');
  console.log(`
Ollama / vLLM Model Benchmark Harness

Options:
  --mock                      Run deterministic offline CI simulation (no GPU needed)
  --runtime <ollama|vllm|both> Target runtime(s) (default: both in --mock, ollama in live)
  --models <m1,m2,...>        Comma-separated model IDs (${availableModels})
  --base-url <url>            OpenAI-compatible /v1 base URL for single-runtime runs
  --ollama-url <url>          Ollama OpenAI-compatible base URL (default: http://localhost:11434/v1)
  --vllm-url <url>            vLLM OpenAI-compatible base URL (default: http://localhost:8000/v1)
  --api-key <key>             Optional Bearer token for vLLM or protected endpoints
  --iterations <n>            Prompt iterations per model (default: 5 in mock, 3 in live)
  --context-tokens <n>        Context window size to test & size VRAM for (default: 8192)
  --concurrency <n>           Simulated/target concurrent streams for VRAM sizing (default: 1)
  --format <markdown|json>    Output format (default: markdown)
  --out <path>                Write report to a file in addition to stdout
  -h, --help                  Show this help message
`.trim());
}

export async function runBenchmarkCli(argv: string[]): Promise<string> {
  const parsed = parseBenchmarkCliArgs(argv);
  if (parsed.help) {
    printUsage();
    return '';
  }

  const report = await runBenchmarkMatrix({
    mode: parsed.mode,
    runtimes: parsed.runtimes,
    modelIds: parsed.modelIds,
    baseUrls: {
      ollama: parsed.ollamaBaseUrl,
      vllm: parsed.vllmBaseUrl
    },
    apiKey: parsed.apiKey,
    iterations: parsed.iterations,
    contextTokens: parsed.contextTokens,
    concurrency: parsed.concurrency
  });

  const output =
    parsed.format === 'json'
      ? JSON.stringify(report, null, 2)
      : formatBenchmarkMatrixMarkdown(report);

  if (parsed.outPath) {
    const resolvedOut = path.resolve(parsed.outPath);
    fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
    fs.writeFileSync(resolvedOut, `${output}\n`, 'utf8');
  }

  if (parsed.publishDocs) {
    const jsonPath = path.resolve('data/benchmark-latest.json');
    const mdPath = path.resolve('docs/BENCHMARK_MATRIX.md');
    fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
    fs.mkdirSync(path.dirname(mdPath), { recursive: true });

    const previousModels: Record<string, { tokensPerSec?: number; ttftMs?: number }> = {};
    if (fs.existsSync(jsonPath)) {
      try {
        const prev = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as {
          results?: Array<{ modelId?: string; runtime?: string; avgTokensPerSec?: number; avgTtftMs?: number }>;
        };
        for (const row of prev.results || []) {
          if (row.modelId && row.runtime) {
            previousModels[`${row.runtime}:${row.modelId}`] = {
              tokensPerSec: row.avgTokensPerSec,
              ttftMs: row.avgTtftMs
            };
          }
        }
      } catch {
        // ignore unreadable prior baseline
      }
    }

    const publishedPayload = {
      schemaVersion: '1.1.0',
      publishedAt: new Date().toISOString(),
      runtimes: parsed.runtimes,
      baselineKeysCompared: Object.keys(previousModels).length,
      ...report
    };
    fs.writeFileSync(jsonPath, `${JSON.stringify(publishedPayload, null, 2)}\n`, 'utf8');
    const markdown = [
      '<!-- Auto-generated by scripts/benchmark_models.ts --publish-docs -->',
      '',
      formatBenchmarkMatrixMarkdown(report),
      '',
      `_Last updated: ${publishedPayload.publishedAt} (mode: \`${parsed.mode}\`, schema \`${publishedPayload.schemaVersion}\`)_`,
      ''
    ].join('\n');
    fs.writeFileSync(mdPath, markdown, 'utf8');
  }

  return output;
}

if (require.main === module) {
  runBenchmarkCli(process.argv.slice(2))
    .then((output) => {
      if (output) {
        console.log(output);
      }
      process.exit(0);
    })
    .catch((err: unknown) => {
      console.error(`Benchmark harness error: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    });
}
