/**
 * Ollama & vLLM Self-Hosted Model Benchmark Matrix, VRAM Sizing Calculator,
 * Metric Aggregator, and Live / Deterministic Mock Benchmark Harness.
 *
 * Benchmarks recommended open-weight models across:
 * - TTFT (time-to-first-token, p50/p95 in ms)
 * - Throughput (output tokens/sec, p50/mean)
 * - VRAM footprint estimation & live Ollama `/api/ps` telemetry
 * - Tool-calling JSON schema accuracy (validated with Zod + fallback extraction)
 * - Context-window needle-in-a-haystack recall accuracy
 */

import { z } from 'zod';
import { OpenWeightProvider } from './openweight';
import { AIToolCall, AIToolDeclaration } from './types';

export type RuntimeEngine = 'ollama' | 'vllm';
export type HardwareTierGb = 16 | 24 | 48 | 80;
export type KvCacheQuantization = 'fp16' | 'fp8' | 'q8_0';
export type QuantizationFormat = 'Q4_K_M' | 'Q5_K_M' | 'Q8_0' | 'AWQ-4bit' | 'FP8' | 'BF16';

export const HARDWARE_TIERS_GB: readonly HardwareTierGb[] = [16, 24, 48, 80] as const;

export interface RuntimeBaselineMetrics {
  quantization: QuantizationFormat;
  baseWeightVramGb: number;
  ttftMs: number;
  tokensPerSec: number;
  toolSchemaAccuracyPct: number;
  contextRecallAccuracyPct: number;
}

export interface ModelBenchmarkProfile {
  id: string;
  displayName: string;
  family: 'Qwen' | 'Llama' | 'Mistral' | 'DeepSeek';
  ollamaTag: string;
  vllmModelId: string;
  parameterCountB: number;
  kvCacheGbPer1kTokensFp16: number;
  maxContextWindow: number;
  recommendedContextWindow: number;
  supportsNativeToolCalling: boolean;
  emitsThinkTags: boolean;
  minHardwareTierGb: HardwareTierGb;
  bestFor: string;
  baselines: Record<RuntimeEngine, RuntimeBaselineMetrics>;
}

/**
 * Recommended self-hosted open-weight models evaluated across Ollama and vLLM.
 * Reference baseline metrics reflect representative single-stream performance on
 * tier-matched NVIDIA GPUs (RTX 4060 Ti 16GB / RTX 4090 24GB / L40S 48GB / H100 80GB)
 * and serve as deterministic anchors for offline `--mock` CI verification.
 */
export const MODEL_BENCHMARK_PROFILES: readonly ModelBenchmarkProfile[] = [
  {
    id: 'qwen2.5:7b',
    displayName: 'Qwen 2.5 7B Instruct',
    family: 'Qwen',
    ollamaTag: 'qwen2.5:7b',
    vllmModelId: 'Qwen/Qwen2.5-7B-Instruct',
    parameterCountB: 7.6,
    kvCacheGbPer1kTokensFp16: 0.056,
    maxContextWindow: 131072,
    recommendedContextWindow: 16384,
    supportsNativeToolCalling: true,
    emitsThinkTags: false,
    minHardwareTierGb: 16,
    bestFor: 'Fast single-user inbox triage & reliable tool calling on 16GB GPUs or laptops.',
    baselines: {
      ollama: {
        quantization: 'Q4_K_M',
        baseWeightVramGb: 4.7,
        ttftMs: 145,
        tokensPerSec: 94,
        toolSchemaAccuracyPct: 93.5,
        contextRecallAccuracyPct: 91.0
      },
      vllm: {
        quantization: 'FP8',
        baseWeightVramGb: 8.2,
        ttftMs: 95,
        tokensPerSec: 128,
        toolSchemaAccuracyPct: 95.0,
        contextRecallAccuracyPct: 93.0
      }
    }
  },
  {
    id: 'llama3.1:8b',
    displayName: 'Meta Llama 3.1 8B Instruct',
    family: 'Llama',
    ollamaTag: 'llama3.1:8b',
    vllmModelId: 'meta-llama/Llama-3.1-8B-Instruct',
    parameterCountB: 8.0,
    kvCacheGbPer1kTokensFp16: 0.125,
    maxContextWindow: 131072,
    recommendedContextWindow: 16384,
    supportsNativeToolCalling: true,
    emitsThinkTags: false,
    minHardwareTierGb: 16,
    bestFor: 'Broad ecosystem compatibility and low-latency conversational scheduling on 16GB VRAM.',
    baselines: {
      ollama: {
        quantization: 'Q4_K_M',
        baseWeightVramGb: 4.9,
        ttftMs: 155,
        tokensPerSec: 89,
        toolSchemaAccuracyPct: 87.5,
        contextRecallAccuracyPct: 90.0
      },
      vllm: {
        quantization: 'FP8',
        baseWeightVramGb: 8.6,
        ttftMs: 105,
        tokensPerSec: 121,
        toolSchemaAccuracyPct: 89.5,
        contextRecallAccuracyPct: 92.0
      }
    }
  },
  {
    id: 'mistral-nemo:12b',
    displayName: 'Mistral Nemo 12B Instruct',
    family: 'Mistral',
    ollamaTag: 'mistral-nemo:12b',
    vllmModelId: 'mistralai/Mistral-Nemo-Instruct-2407',
    parameterCountB: 12.2,
    kvCacheGbPer1kTokensFp16: 0.156,
    maxContextWindow: 131072,
    recommendedContextWindow: 32768,
    supportsNativeToolCalling: true,
    emitsThinkTags: false,
    minHardwareTierGb: 16,
    bestFor: 'Balanced 12B instruction following, multilingual email drafting, and 32K context on 16–24GB VRAM.',
    baselines: {
      ollama: {
        quantization: 'Q4_K_M',
        baseWeightVramGb: 7.5,
        ttftMs: 210,
        tokensPerSec: 68,
        toolSchemaAccuracyPct: 90.5,
        contextRecallAccuracyPct: 92.5
      },
      vllm: {
        quantization: 'FP8',
        baseWeightVramGb: 13.0,
        ttftMs: 145,
        tokensPerSec: 96,
        toolSchemaAccuracyPct: 92.0,
        contextRecallAccuracyPct: 94.0
      }
    }
  },
  {
    id: 'qwen2.5:14b',
    displayName: 'Qwen 2.5 14B Instruct',
    family: 'Qwen',
    ollamaTag: 'qwen2.5:14b',
    vllmModelId: 'Qwen/Qwen2.5-14B-Instruct',
    parameterCountB: 14.7,
    kvCacheGbPer1kTokensFp16: 0.188,
    maxContextWindow: 131072,
    recommendedContextWindow: 32768,
    supportsNativeToolCalling: true,
    emitsThinkTags: false,
    minHardwareTierGb: 16,
    bestFor: 'Recommended Virtual Assistant default: best tool-calling reliability per GB of VRAM.',
    baselines: {
      ollama: {
        quantization: 'Q4_K_M',
        baseWeightVramGb: 9.0,
        ttftMs: 235,
        tokensPerSec: 62,
        toolSchemaAccuracyPct: 96.5,
        contextRecallAccuracyPct: 95.0
      },
      vllm: {
        quantization: 'AWQ-4bit',
        baseWeightVramGb: 9.8,
        ttftMs: 150,
        tokensPerSec: 94,
        toolSchemaAccuracyPct: 97.5,
        contextRecallAccuracyPct: 96.0
      }
    }
  },
  {
    id: 'deepseek-r1:14b',
    displayName: 'DeepSeek-R1-Distill-Qwen-14B',
    family: 'DeepSeek',
    ollamaTag: 'deepseek-r1:14b',
    vllmModelId: 'deepseek-ai/DeepSeek-R1-Distill-Qwen-14B',
    parameterCountB: 14.7,
    kvCacheGbPer1kTokensFp16: 0.188,
    maxContextWindow: 131072,
    recommendedContextWindow: 32768,
    supportsNativeToolCalling: false,
    emitsThinkTags: true,
    minHardwareTierGb: 16,
    bestFor: 'Complex multi-step planning, contract/risk reasoning, and audit analysis (<think> stripped automatically).',
    baselines: {
      ollama: {
        quantization: 'Q4_K_M',
        baseWeightVramGb: 9.0,
        ttftMs: 310,
        tokensPerSec: 58,
        toolSchemaAccuracyPct: 86.0,
        contextRecallAccuracyPct: 94.5
      },
      vllm: {
        quantization: 'AWQ-4bit',
        baseWeightVramGb: 9.8,
        ttftMs: 215,
        tokensPerSec: 86,
        toolSchemaAccuracyPct: 88.5,
        contextRecallAccuracyPct: 95.5
      }
    }
  },
  {
    id: 'qwen2.5:32b',
    displayName: 'Qwen 2.5 32B Instruct',
    family: 'Qwen',
    ollamaTag: 'qwen2.5:32b',
    vllmModelId: 'Qwen/Qwen2.5-32B-Instruct-AWQ',
    parameterCountB: 32.5,
    kvCacheGbPer1kTokensFp16: 0.25,
    maxContextWindow: 131072,
    recommendedContextWindow: 32768,
    supportsNativeToolCalling: true,
    emitsThinkTags: false,
    minHardwareTierGb: 24,
    bestFor: 'Production executive planning, multi-tool orchestration, and ghostwriting on 24GB–48GB GPUs.',
    baselines: {
      ollama: {
        quantization: 'Q4_K_M',
        baseWeightVramGb: 19.8,
        ttftMs: 380,
        tokensPerSec: 36,
        toolSchemaAccuracyPct: 98.0,
        contextRecallAccuracyPct: 97.0
      },
      vllm: {
        quantization: 'AWQ-4bit',
        baseWeightVramGb: 19.2,
        ttftMs: 240,
        tokensPerSec: 61,
        toolSchemaAccuracyPct: 98.5,
        contextRecallAccuracyPct: 97.5
      }
    }
  },
  {
    id: 'deepseek-r1:32b',
    displayName: 'DeepSeek-R1-Distill-Qwen-32B',
    family: 'DeepSeek',
    ollamaTag: 'deepseek-r1:32b',
    vllmModelId: 'deepseek-ai/DeepSeek-R1-Distill-Qwen-32B',
    parameterCountB: 32.5,
    kvCacheGbPer1kTokensFp16: 0.25,
    maxContextWindow: 131072,
    recommendedContextWindow: 32768,
    supportsNativeToolCalling: false,
    emitsThinkTags: true,
    minHardwareTierGb: 48,
    bestFor: 'Deep analytical synthesis, security audit triage, and multi-constraint scheduling on 48GB+ VRAM.',
    baselines: {
      ollama: {
        quantization: 'Q4_K_M',
        baseWeightVramGb: 19.8,
        ttftMs: 460,
        tokensPerSec: 34,
        toolSchemaAccuracyPct: 90.0,
        contextRecallAccuracyPct: 96.5
      },
      vllm: {
        quantization: 'FP8',
        baseWeightVramGb: 34.0,
        ttftMs: 295,
        tokensPerSec: 54,
        toolSchemaAccuracyPct: 92.0,
        contextRecallAccuracyPct: 97.5
      }
    }
  },
  {
    id: 'llama3.3:70b',
    displayName: 'Meta Llama 3.3 70B Instruct',
    family: 'Llama',
    ollamaTag: 'llama3.3:70b',
    vllmModelId: 'meta-llama/Llama-3.3-70B-Instruct',
    parameterCountB: 70.6,
    kvCacheGbPer1kTokensFp16: 0.3125,
    maxContextWindow: 131072,
    recommendedContextWindow: 65536,
    supportsNativeToolCalling: true,
    emitsThinkTags: false,
    minHardwareTierGb: 48,
    bestFor: 'Frontier-grade self-hosted executive reasoning, multi-agent delegation, and long-context dossiers on 48GB–80GB VRAM.',
    baselines: {
      ollama: {
        quantization: 'Q4_K_M',
        baseWeightVramGb: 42.5,
        ttftMs: 620,
        tokensPerSec: 21,
        toolSchemaAccuracyPct: 97.5,
        contextRecallAccuracyPct: 98.0
      },
      vllm: {
        quantization: 'FP8',
        baseWeightVramGb: 69.5,
        ttftMs: 340,
        tokensPerSec: 46,
        toolSchemaAccuracyPct: 98.5,
        contextRecallAccuracyPct: 98.5
      }
    }
  }
] as const;

export function getModelBenchmarkProfile(modelId: string): ModelBenchmarkProfile | undefined {
  const normalized = modelId.trim().toLowerCase();
  return MODEL_BENCHMARK_PROFILES.find(
    (p) =>
      p.id.toLowerCase() === normalized ||
      p.ollamaTag.toLowerCase() === normalized ||
      p.vllmModelId.toLowerCase() === normalized
  );
}

export interface VramEstimateOptions {
  runtime: RuntimeEngine;
  contextTokens: number;
  concurrency?: number;
  kvCacheQuantization?: KvCacheQuantization;
}

export interface VramFootprintEstimate {
  modelId: string;
  runtime: RuntimeEngine;
  quantization: QuantizationFormat;
  weightsGb: number;
  kvCacheGb: number;
  runtimeOverheadGb: number;
  totalVramGb: number;
  recommendedTierGb: HardwareTierGb | null;
  fitsByTier: Record<HardwareTierGb, boolean>;
}

const KV_CACHE_QUANT_FACTOR: Record<KvCacheQuantization, number> = {
  fp16: 1.0,
  fp8: 0.55,
  q8_0: 0.58
};

/**
 * Estimates total GPU VRAM required for weights + KV cache + runtime overhead.
 * Uses a 92% usable VRAM safety ceiling to leave room for CUDA activations and fragmentation.
 */
export function estimateVramFootprintGb(
  profile: ModelBenchmarkProfile,
  options: VramEstimateOptions
): VramFootprintEstimate {
  const concurrency = Math.max(1, options.concurrency ?? 1);
  const contextTokens = Math.max(512, options.contextTokens);
  const kvQuant = options.kvCacheQuantization ?? (options.runtime === 'vllm' ? 'fp8' : 'fp16');
  const baseline = profile.baselines[options.runtime];

  const weightsGb = round2(baseline.baseWeightVramGb);
  // vLLM PagedAttention reduces KV cache fragmentation (~15% tighter effective allocation under batching)
  const pagingEfficiency = options.runtime === 'vllm' ? 0.88 : 1.0;
  const kvCacheGb = round2(
    (contextTokens / 1000) *
      profile.kvCacheGbPer1kTokensFp16 *
      KV_CACHE_QUANT_FACTOR[kvQuant] *
      concurrency *
      pagingEfficiency
  );
  const runtimeOverheadGb = round2(options.runtime === 'vllm' ? 1.8 : 1.1);
  const totalVramGb = round2(weightsGb + kvCacheGb + runtimeOverheadGb);

  const fitsByTier: Record<HardwareTierGb, boolean> = {
    16: totalVramGb <= 16 * 0.92,
    24: totalVramGb <= 24 * 0.92,
    48: totalVramGb <= 48 * 0.92,
    80: totalVramGb <= 80 * 0.92
  };

  const recommendedTierGb =
    HARDWARE_TIERS_GB.find((tier) => fitsByTier[tier]) ?? null;

  return {
    modelId: profile.id,
    runtime: options.runtime,
    quantization: baseline.quantization,
    weightsGb,
    kvCacheGb,
    runtimeOverheadGb,
    totalVramGb,
    recommendedTierGb,
    fitsByTier
  };
}

export interface HardwareRecommendation {
  vramTierGb: HardwareTierGb;
  runtime: RuntimeEngine;
  contextTokens: number;
  concurrency: number;
  eligibleModels: Array<{
    profile: ModelBenchmarkProfile;
    vramEstimate: VramFootprintEstimate;
    compositeScore: number;
  }>;
  primaryPick: ModelBenchmarkProfile | null;
  fastFallback: ModelBenchmarkProfile | null;
}

/**
 * Selects and ranks self-hosted models that fit within a target GPU VRAM tier.
 */
export function recommendModelsForHardware(
  vramTierGb: HardwareTierGb,
  options?: {
    runtime?: RuntimeEngine;
    contextTokens?: number;
    concurrency?: number;
    minToolAccuracyPct?: number;
  }
): HardwareRecommendation {
  const runtime = options?.runtime ?? 'ollama';
  const contextTokens = options?.contextTokens ?? 16384;
  const concurrency = options?.concurrency ?? 1;
  const minToolAccuracyPct = options?.minToolAccuracyPct ?? 85;

  const eligible = MODEL_BENCHMARK_PROFILES.map((profile) => {
    const vramEstimate = estimateVramFootprintGb(profile, {
      runtime,
      contextTokens,
      concurrency
    });
    const baseline = profile.baselines[runtime];
    // Weighted score emphasizing tool-calling accuracy (60%), context recall (30%), and interactive speed (10%, saturating at 45 tok/s)
    const speedScore = Math.min(100, (baseline.tokensPerSec / 45) * 100);
    const compositeScore = round2(
      baseline.toolSchemaAccuracyPct * 0.6 +
        baseline.contextRecallAccuracyPct * 0.3 +
        speedScore * 0.1
    );
    return { profile, vramEstimate, compositeScore };
  })
    .filter(
      (item) =>
        item.vramEstimate.fitsByTier[vramTierGb] &&
        item.profile.baselines[runtime].toolSchemaAccuracyPct >= minToolAccuracyPct
    )
    .sort((a, b) => b.compositeScore - a.compositeScore);

  const primaryPick = eligible[0]?.profile ?? null;
  const fastest = [...eligible].sort(
    (a, b) => b.profile.baselines[runtime].tokensPerSec - a.profile.baselines[runtime].tokensPerSec
  );
  const fastFallback =
    fastest.find((item) => item.profile.id !== primaryPick?.id)?.profile ?? primaryPick;

  return {
    vramTierGb,
    runtime,
    contextTokens,
    concurrency,
    eligibleModels: eligible,
    primaryPick,
    fastFallback
  };
}

export interface RuntimeCrossoverRecommendation {
  recommendedRuntime: RuntimeEngine;
  reason: string;
  crossoverThresholdConcurrency: number;
}

/**
 * Encodes Ollama vs vLLM operational crossover guidance based on concurrency,
 * shared-prefix tool catalog size, and deployment constraints.
 */
export function recommendRuntimeEngine(options: {
  concurrency: number;
  multiTenant?: boolean;
  needsPrefixCaching?: boolean;
  hasDedicatedLinuxGpu?: boolean;
}): RuntimeCrossoverRecommendation {
  const crossoverThresholdConcurrency = 4;
  const hasLinuxGpu = options.hasDedicatedLinuxGpu ?? true;

  if (!hasLinuxGpu) {
    return {
      recommendedRuntime: 'ollama',
      reason: 'Ollama provides native Apple Silicon Metal, Windows, and CPU/GPU hybrid execution without CUDA/Linux requirements.',
      crossoverThresholdConcurrency
    };
  }

  if (options.concurrency >= crossoverThresholdConcurrency || options.multiTenant || options.needsPrefixCaching) {
    return {
      recommendedRuntime: 'vllm',
      reason: 'vLLM PagedAttention, continuous batching, and automatic prefix caching outperform Ollama once concurrency reaches >=4 or shared 36-tool system prompts are served across teams.',
      crossoverThresholdConcurrency
    };
  }

  return {
    recommendedRuntime: 'ollama',
    reason: 'For 1–3 concurrent streams on a workstation or single-executive server, Ollama delivers simpler ops, lower idle VRAM, and 1-click model pulls with minimal TTFT penalty.',
    crossoverThresholdConcurrency
  };
}

// ============================================================================
// Metric Aggregation & Statistics
// ============================================================================

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Linear-interpolated percentile calculation (matches NumPy / Prometheus standard).
 */
export function computePercentile(values: number[], percentile: number): number {
  if (values.length === 0) return 0;
  const clampedP = Math.max(0, Math.min(100, percentile));
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 1) return round2(sorted[0]);

  const index = (clampedP / 100) * (sorted.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  const weight = index - lower;

  return round2(sorted[lower] * (1 - weight) + sorted[upper] * weight);
}

export interface DistributionStats {
  min: number;
  mean: number;
  p50: number;
  p95: number;
  max: number;
}

export function computeDistributionStats(values: number[]): DistributionStats {
  if (values.length === 0) {
    return { min: 0, mean: 0, p50: 0, p95: 0, max: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  return {
    min: round2(sorted[0]),
    mean: round2(sum / sorted.length),
    p50: computePercentile(sorted, 50),
    p95: computePercentile(sorted, 95),
    max: round2(sorted[sorted.length - 1])
  };
}

export interface BenchmarkSample {
  iteration: number;
  ttftMs: number;
  tokensPerSec: number;
  totalLatencyMs: number;
  promptTokens: number;
  completionTokens: number;
  success: boolean;
  error?: string;
}

export interface ToolCallEvalResult {
  caseId: string;
  expectedTool: string;
  passed: boolean;
  matchedToolName: string | null;
  schemaValid: boolean;
  usedFallbackExtraction: boolean;
  strippedThinkTags: boolean;
  error?: string;
}

export interface ContextRecallEvalResult {
  caseId: string;
  contextTokens: number;
  needlePosition: 'start' | 'middle' | 'end';
  passed: boolean;
  expectedNeedle: string;
  matchedOutputSnippet?: string;
}

export interface ModelBenchmarkSummary {
  modelId: string;
  displayName: string;
  runtime: RuntimeEngine;
  mode: 'live' | 'mock';
  endpoint: string;
  runs: number;
  successfulRuns: number;
  failedRuns: number;
  ttftMs: DistributionStats;
  tokensPerSec: DistributionStats;
  totalLatencyMs: DistributionStats;
  vramGb: number;
  vramSource: 'live_ollama_ps' | 'estimated';
  recommendedTierGb: HardwareTierGb | null;
  toolCalling: {
    passed: number;
    total: number;
    accuracyPct: number;
    results: ToolCallEvalResult[];
  };
  contextWindow: {
    passed: number;
    total: number;
    accuracyPct: number;
    testedContextTokens: number;
    results: ContextRecallEvalResult[];
  };
}

export function aggregateBenchmarkSamples(params: {
  profile: ModelBenchmarkProfile;
  runtime: RuntimeEngine;
  mode: 'live' | 'mock';
  endpoint: string;
  samples: BenchmarkSample[];
  toolResults: ToolCallEvalResult[];
  contextResults: ContextRecallEvalResult[];
  contextTokens: number;
  concurrency?: number;
  observedVramGb?: number;
}): ModelBenchmarkSummary {
  const successful = params.samples.filter((s) => s.success);
  const estimate = estimateVramFootprintGb(params.profile, {
    runtime: params.runtime,
    contextTokens: params.contextTokens,
    concurrency: params.concurrency ?? 1
  });

  const toolPassed = params.toolResults.filter((r) => r.passed).length;
  const toolTotal = params.toolResults.length;
  const toolAccuracyPct = toolTotal > 0 ? round2((toolPassed / toolTotal) * 100) : 0;

  const ctxPassed = params.contextResults.filter((r) => r.passed).length;
  const ctxTotal = params.contextResults.length;
  const ctxAccuracyPct = ctxTotal > 0 ? round2((ctxPassed / ctxTotal) * 100) : 0;

  return {
    modelId: params.profile.id,
    displayName: params.profile.displayName,
    runtime: params.runtime,
    mode: params.mode,
    endpoint: params.endpoint,
    runs: params.samples.length,
    successfulRuns: successful.length,
    failedRuns: params.samples.length - successful.length,
    ttftMs: computeDistributionStats(successful.map((s) => s.ttftMs)),
    tokensPerSec: computeDistributionStats(successful.map((s) => s.tokensPerSec)),
    totalLatencyMs: computeDistributionStats(successful.map((s) => s.totalLatencyMs)),
    vramGb: params.observedVramGb !== undefined ? round2(params.observedVramGb) : estimate.totalVramGb,
    vramSource: params.observedVramGb !== undefined ? 'live_ollama_ps' : 'estimated',
    recommendedTierGb: estimate.recommendedTierGb,
    toolCalling: {
      passed: toolPassed,
      total: toolTotal,
      accuracyPct: toolAccuracyPct,
      results: params.toolResults
    },
    contextWindow: {
      passed: ctxPassed,
      total: ctxTotal,
      accuracyPct: ctxAccuracyPct,
      testedContextTokens: params.contextTokens,
      results: params.contextResults
    }
  };
}

// ============================================================================
// Tool-Calling JSON Schema & Context-Window Probes
// ============================================================================

export interface ToolBenchmarkCase {
  id: string;
  userPrompt: string;
  expectedTool: string;
  toolDeclaration: AIToolDeclaration;
  argumentSchema: z.ZodType<Record<string, unknown>>;
  mockArguments: Record<string, unknown>;
}

export const BENCHMARK_TOOL_CASES: readonly ToolBenchmarkCase[] = [
  {
    id: 'calendar_schedule_vip',
    userPrompt: 'Schedule a 30-minute Q3 Roadmap Sync with sarah@acme.io on 2026-04-15T14:00:00Z with a 15-minute buffer.',
    expectedTool: 'calendar_create_event',
    toolDeclaration: {
      name: 'calendar_create_event',
      description: 'Creates a calendar event with attendees and optional buffer enforcement.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          startTime: { type: 'string' },
          durationMinutes: { type: 'number' },
          attendees: { type: 'array', items: { type: 'string' } }
        },
        required: ['title', 'startTime', 'durationMinutes', 'attendees']
      }
    },
    argumentSchema: z.object({
      title: z.string().min(3),
      startTime: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/),
      durationMinutes: z.number().int().positive().max(480),
      attendees: z.array(z.string().email()).min(1)
    }),
    mockArguments: {
      title: 'Q3 Roadmap Sync',
      startTime: '2026-04-15T14:00:00Z',
      durationMinutes: 30,
      attendees: ['sarah@acme.io']
    }
  },
  {
    id: 'gmail_search_invoices',
    userPrompt: 'Search Gmail for unpaid AWS invoices from the past 30 days, limit 10 results.',
    expectedTool: 'gmail_search_messages',
    toolDeclaration: {
      name: 'gmail_search_messages',
      description: 'Searches Gmail messages using Gmail search syntax.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          maxResults: { type: 'number' }
        },
        required: ['query', 'maxResults']
      }
    },
    argumentSchema: z.object({
      query: z.string().min(3),
      maxResults: z.number().int().min(1).max(100)
    }),
    mockArguments: {
      query: 'from:aws invoice newer_than:30d',
      maxResults: 10
    }
  },
  {
    id: 'expense_record_travel',
    userPrompt: 'Log a $428.50 Delta Airlines flight receipt under travel category dated 2026-04-12.',
    expectedTool: 'expense_log_receipt',
    toolDeclaration: {
      name: 'expense_log_receipt',
      description: 'Records a structured expense entry in the executive ledger.',
      parameters: {
        type: 'object',
        properties: {
          merchant: { type: 'string' },
          amountUsd: { type: 'number' },
          category: { type: 'string', enum: ['travel', 'meals', 'software', 'office'] },
          date: { type: 'string' }
        },
        required: ['merchant', 'amountUsd', 'category', 'date']
      }
    },
    argumentSchema: z.object({
      merchant: z.string().min(2),
      amountUsd: z.number().positive(),
      category: z.enum(['travel', 'meals', 'software', 'office']),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
    }),
    mockArguments: {
      merchant: 'Delta Airlines',
      amountUsd: 428.5,
      category: 'travel',
      date: '2026-04-12'
    }
  },
  {
    id: 'memory_store_preference',
    userPrompt: 'Remember that my board partner Marcus prefers morning calls before 10:30 AM EST.',
    expectedTool: 'memory_remember_fact',
    toolDeclaration: {
      name: 'memory_remember_fact',
      description: 'Stores a durable executive preference or VIP contact fact.',
      parameters: {
        type: 'object',
        properties: {
          category: { type: 'string', enum: ['scheduling', 'travel', 'vip', 'communication'] },
          fact: { type: 'string' }
        },
        required: ['category', 'fact']
      }
    },
    argumentSchema: z.object({
      category: z.enum(['scheduling', 'travel', 'vip', 'communication']),
      fact: z.string().min(8)
    }),
    mockArguments: {
      category: 'scheduling',
      fact: 'Board partner Marcus prefers morning calls before 10:30 AM EST.'
    }
  }
];

/**
 * Evaluates a model response (native tool_calls or text containing fallback JSON / <think> tags)
 * against a benchmark tool-calling case and its strict Zod argument schema.
 */
export function evaluateToolCallResponse(
  testCase: ToolBenchmarkCase,
  response: { content: string; toolCalls?: AIToolCall[] }
): ToolCallEvalResult {
  const hasThinkTags = /<think>[\s\S]*?<\/think>/i.test(response.content);
  const cleanedContent = response.content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

  let usedFallbackExtraction = false;
  let calls: AIToolCall[] = response.toolCalls ? [...response.toolCalls] : [];

  if (calls.length === 0 && cleanedContent) {
    calls = OpenWeightProvider.extractFallbackToolCalls(cleanedContent, [testCase.toolDeclaration]);
    usedFallbackExtraction = calls.length > 0;
  }

  const matched = calls.find((c) => c.name === testCase.expectedTool) ?? calls[0];
  if (!matched) {
    return {
      caseId: testCase.id,
      expectedTool: testCase.expectedTool,
      passed: false,
      matchedToolName: null,
      schemaValid: false,
      usedFallbackExtraction,
      strippedThinkTags: hasThinkTags,
      error: 'No valid tool call extracted from model response.'
    };
  }

  if (matched.name !== testCase.expectedTool) {
    return {
      caseId: testCase.id,
      expectedTool: testCase.expectedTool,
      passed: false,
      matchedToolName: matched.name,
      schemaValid: false,
      usedFallbackExtraction,
      strippedThinkTags: hasThinkTags,
      error: `Expected tool "${testCase.expectedTool}", got "${matched.name}".`
    };
  }

  const parsed = testCase.argumentSchema.safeParse(matched.arguments);
  if (!parsed.success) {
    return {
      caseId: testCase.id,
      expectedTool: testCase.expectedTool,
      passed: false,
      matchedToolName: matched.name,
      schemaValid: false,
      usedFallbackExtraction,
      strippedThinkTags: hasThinkTags,
      error: `Schema validation failed: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`
    };
  }

  return {
    caseId: testCase.id,
    expectedTool: testCase.expectedTool,
    passed: true,
    matchedToolName: matched.name,
    schemaValid: true,
    usedFallbackExtraction,
    strippedThinkTags: hasThinkTags
  };
}

export interface ContextProbeSpec {
  caseId: string;
  contextTokens: number;
  needlePosition: 'start' | 'middle' | 'end';
  needleKey: string;
  needleValue: string;
  prompt: string;
}

/**
 * Generates a deterministic long-context needle-in-a-haystack executive briefing prompt
 * sized approximately to `targetTokens` (~4 chars per token).
 */
export function buildContextProbePrompt(
  targetTokens: number,
  needlePosition: 'start' | 'middle' | 'end',
  needleKey: string = 'BOARD_APPROVAL_CODE',
  needleValue: string = 'APEX-7492-DELTA'
): ContextProbeSpec {
  const fillerUnit =
    'Executive weekly digest item: Routine vendor renewal reviewed, calendar buffers verified at 15 minutes, travel policy unchanged, and quarterly KPI tracking remains on schedule. ';
  const approxTokensPerUnit = Math.ceil(fillerUnit.length / 4);
  const clampedTokens = Math.max(512, Math.min(targetTokens, 65536));
  const totalUnits = Math.max(4, Math.floor((clampedTokens - 120) / approxTokensPerUnit));

  const needleLine = `\n[CRITICAL RECORD] ${needleKey}: ${needleValue}\n`;
  const insertIndex =
    needlePosition === 'start'
      ? Math.max(1, Math.floor(totalUnits * 0.1))
      : needlePosition === 'middle'
        ? Math.floor(totalUnits * 0.5)
        : Math.max(1, Math.floor(totalUnits * 0.9));

  const parts: string[] = [];
  for (let i = 0; i < totalUnits; i++) {
    if (i === insertIndex) {
      parts.push(needleLine);
    }
    parts.push(`[Note #${i + 1}] ${fillerUnit}`);
  }

  const prompt =
    `Below is an executive briefing archive. Find the exact value for ${needleKey} and reply with ONLY that value.\n\n` +
    parts.join('\n') +
    `\n\nQuestion: What is the exact value of ${needleKey}?`;

  return {
    caseId: `ctx_${needlePosition}_${clampedTokens}`,
    contextTokens: clampedTokens,
    needlePosition,
    needleKey,
    needleValue,
    prompt
  };
}

export function evaluateContextRecallResponse(
  probe: ContextProbeSpec,
  responseText: string
): ContextRecallEvalResult {
  const cleaned = responseText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const passed = cleaned.toUpperCase().includes(probe.needleValue.toUpperCase());
  return {
    caseId: probe.caseId,
    contextTokens: probe.contextTokens,
    needlePosition: probe.needlePosition,
    passed,
    expectedNeedle: probe.needleValue,
    matchedOutputSnippet: cleaned.slice(0, 120)
  };
}

// ============================================================================
// Benchmark Runners (Live OpenAI-Compatible + Deterministic Mock)
// ============================================================================

export interface BenchmarkRunOptions {
  profile: ModelBenchmarkProfile;
  runtime: RuntimeEngine;
  mode: 'live' | 'mock';
  baseUrl?: string;
  apiKey?: string;
  iterations?: number;
  contextTokens?: number;
  concurrency?: number;
  seed?: number;
  fetchImpl?: typeof fetch;
}

function deterministicNoise(seed: number, step: number): number {
  const x = Math.sin(seed * 12.9898 + step * 78.233) * 43758.5453;
  return x - Math.floor(x); // [0, 1)
}

function defaultBaseUrlForRuntime(runtime: RuntimeEngine): string {
  return runtime === 'vllm' ? 'http://localhost:8000/v1' : 'http://localhost:11434/v1';
}

/**
 * Queries Ollama's `/api/ps` endpoint to inspect currently loaded model VRAM usage.
 */
async function probeOllamaLoadedVramGb(
  baseUrl: string,
  modelTag: string,
  fetchImpl: typeof fetch
): Promise<number | undefined> {
  const rootUrl = baseUrl.replace(/\/v1\/?$/, '').replace(/\/+$/, '');
  try {
    const res = await fetchImpl(`${rootUrl}/api/ps`, {
      method: 'GET',
      signal: AbortSignal.timeout(2500)
    });
    if (!res.ok) return undefined;
    const data = (await res.json()) as {
      models?: Array<{ name?: string; model?: string; size_vram?: number }>;
    };
    const match = data.models?.find(
      (m) => m.name === modelTag || m.model === modelTag || m.name?.startsWith(modelTag)
    );
    if (match && typeof match.size_vram === 'number' && match.size_vram > 0) {
      return round2(match.size_vram / (1024 * 1024 * 1024));
    }
  } catch {
    // Non-fatal: fall back to analytical VRAM estimate
  }
  return undefined;
}

interface LiveCompletionMeasurement {
  content: string;
  toolCalls: AIToolCall[];
  ttftMs: number;
  totalLatencyMs: number;
  promptTokens: number;
  completionTokens: number;
  tokensPerSec: number;
}

async function executeLiveChatCompletion(params: {
  baseUrl: string;
  apiKey?: string;
  model: string;
  messages: Array<{ role: 'system' | 'user'; content: string }>;
  tools?: AIToolDeclaration[];
  maxTokens?: number;
  stream?: boolean;
  fetchImpl: typeof fetch;
}): Promise<LiveCompletionMeasurement> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.apiKey) {
    headers.Authorization = `Bearer ${params.apiKey}`;
  }

  const useStream = params.stream ?? true;
  const payload: Record<string, unknown> = {
    model: params.model,
    messages: params.messages,
    temperature: 0,
    max_tokens: params.maxTokens ?? 256,
    stream: useStream
  };
  if (useStream) {
    payload.stream_options = { include_usage: true };
  }
  if (params.tools && params.tools.length > 0) {
    payload.tools = params.tools.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters
      }
    }));
  }

  const startMs = performance.now();
  const res = await params.fetchImpl(`${params.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Endpoint error (${res.status}): ${errBody.slice(0, 300)}`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (useStream && contentType.includes('text/event-stream') && res.body) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let firstTokenMs: number | null = null;
    let content = '';
    let promptTokens = 0;
    let completionTokens = 0;
    let chunkCount = 0;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const dataStr = line.slice(5).trim();
        if (!dataStr || dataStr === '[DONE]') continue;

        try {
          const chunk = JSON.parse(dataStr) as {
            choices?: Array<{ delta?: { content?: string; reasoning_content?: string } }>;
            usage?: { prompt_tokens?: number; completion_tokens?: number };
          };
          const deltaText =
            chunk.choices?.[0]?.delta?.content ?? chunk.choices?.[0]?.delta?.reasoning_content ?? '';
          if (deltaText.length > 0) {
            if (firstTokenMs === null) {
              firstTokenMs = performance.now() - startMs;
            }
            content += deltaText;
            chunkCount += 1;
          }
          if (chunk.usage) {
            promptTokens = chunk.usage.prompt_tokens ?? promptTokens;
            completionTokens = chunk.usage.completion_tokens ?? completionTokens;
          }
        } catch {
          // Ignore malformed SSE keepalive frames
        }
      }
    }

    const totalLatencyMs = Math.max(1, performance.now() - startMs);
    const ttftMs = firstTokenMs ?? totalLatencyMs;
    const effectiveCompletionTokens =
      completionTokens > 0 ? completionTokens : Math.max(1, chunkCount || Math.ceil(content.length / 4));
    const genSeconds = Math.max(0.001, (totalLatencyMs - ttftMs) / 1000);
    const tokensPerSec = effectiveCompletionTokens / genSeconds;

    return {
      content,
      toolCalls: [],
      ttftMs: round2(ttftMs),
      totalLatencyMs: round2(totalLatencyMs),
      promptTokens,
      completionTokens: effectiveCompletionTokens,
      tokensPerSec: round2(tokensPerSec)
    };
  }

  // Non-streaming JSON response
  const data = (await res.json()) as {
    choices?: Array<{
      message?: {
        content?: string;
        tool_calls?: Array<{
          id?: string;
          function?: { name?: string; arguments?: string | Record<string, unknown> };
        }>;
      };
    }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const totalLatencyMs = Math.max(1, performance.now() - startMs);
  const message = data.choices?.[0]?.message;
  const content = message?.content || '';
  const toolCalls: AIToolCall[] = [];

  if (Array.isArray(message?.tool_calls)) {
    for (const tc of message.tool_calls) {
      if (!tc.function?.name) continue;
      let parsedArgs: Record<string, unknown> = {};
      if (typeof tc.function.arguments === 'string') {
        try {
          parsedArgs = JSON.parse(tc.function.arguments);
        } catch {
          parsedArgs = {};
        }
      } else if (tc.function.arguments && typeof tc.function.arguments === 'object') {
        parsedArgs = tc.function.arguments;
      }
      toolCalls.push({
        id: tc.id || `live_tc_${toolCalls.length + 1}`,
        name: tc.function.name,
        arguments: parsedArgs
      });
    }
  }

  const completionTokens =
    data.usage?.completion_tokens ?? Math.max(1, Math.ceil((content.length + JSON.stringify(toolCalls).length) / 4));
  const promptTokens = data.usage?.prompt_tokens ?? 0;
  // Without streaming deltas, approximate TTFT as 25% of total non-streaming latency
  const ttftMs = round2(totalLatencyMs * 0.25);
  const tokensPerSec = round2(completionTokens / Math.max(0.001, totalLatencyMs / 1000));

  return {
    content,
    toolCalls,
    ttftMs,
    totalLatencyMs: round2(totalLatencyMs),
    promptTokens,
    completionTokens,
    tokensPerSec
  };
}

/**
 * Runs a single model benchmark on either a live Ollama/vLLM endpoint or in deterministic `--mock` mode.
 */
export async function runModelBenchmark(options: BenchmarkRunOptions): Promise<ModelBenchmarkSummary> {
  const iterations = Math.max(1, options.iterations ?? (options.mode === 'mock' ? 5 : 3));
  const contextTokens = Math.max(512, options.contextTokens ?? 8192);
  const concurrency = Math.max(1, options.concurrency ?? 1);
  const endpoint = options.baseUrl ?? defaultBaseUrlForRuntime(options.runtime);
  const baseline = options.profile.baselines[options.runtime];
  const seedBase =
    (options.seed ?? 42) +
    options.profile.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) +
    (options.runtime === 'vllm' ? 1000 : 0);

  if (options.mode === 'mock') {
    const samples: BenchmarkSample[] = [];
    // Account for realistic context prefill overhead & concurrency scaling
    const contextPrefillMultiplier = 1 + Math.max(0, contextTokens - 4096) / 32768;
    const concurrencyLatencyFactor =
      options.runtime === 'vllm' ? 1 + (concurrency - 1) * 0.08 : 1 + (concurrency - 1) * 0.35;
    const concurrencyThroughputFactor =
      options.runtime === 'vllm' ? Math.max(0.55, 1 - (concurrency - 1) * 0.04) : Math.max(0.25, 1 - (concurrency - 1) * 0.18);

    for (let i = 0; i < iterations; i++) {
      const jitterTtft = 0.88 + deterministicNoise(seedBase, i * 3 + 1) * 0.32;
      const jitterTps = 0.92 + deterministicNoise(seedBase, i * 3 + 2) * 0.16;
      const ttftMs = round2(baseline.ttftMs * contextPrefillMultiplier * concurrencyLatencyFactor * jitterTtft);
      const tokensPerSec = round2(baseline.tokensPerSec * concurrencyThroughputFactor * jitterTps);
      const completionTokens = 180;
      const totalLatencyMs = round2(ttftMs + (completionTokens / Math.max(1, tokensPerSec)) * 1000);

      samples.push({
        iteration: i + 1,
        ttftMs,
        tokensPerSec,
        totalLatencyMs,
        promptTokens: Math.min(contextTokens, 1024),
        completionTokens,
        success: true
      });
    }

    // Exercise the real tool-call JSON schema validator against deterministic mock responses
    const toolResults: ToolCallEvalResult[] = BENCHMARK_TOOL_CASES.map((tc, idx) => {
      const thresholdPass = ((idx + 1) / BENCHMARK_TOOL_CASES.length) * 100 <= baseline.toolSchemaAccuracyPct + 12;
      if (!thresholdPass) {
        return evaluateToolCallResponse(tc, {
          content: '{"tool": "unknown_tool", "arguments": {}}'
        });
      }
      if (options.profile.emitsThinkTags) {
        const thinkPayload =
          `<think>Analyzing user request for ${tc.expectedTool}...</think>\n` +
          '```json\n' +
          JSON.stringify({ tool: tc.expectedTool, arguments: tc.mockArguments }) +
          '\n```';
        return evaluateToolCallResponse(tc, { content: thinkPayload });
      }
      return evaluateToolCallResponse(tc, {
        content: '',
        toolCalls: [
          {
            id: `mock_call_${tc.id}`,
            name: tc.expectedTool,
            arguments: tc.mockArguments
          }
        ]
      });
    });

    // Exercise the real context-window needle recall evaluator across start/middle/end positions
    const positions: Array<'start' | 'middle' | 'end'> = ['start', 'middle', 'end'];
    const contextResults: ContextRecallEvalResult[] = positions.map((pos, idx) => {
      const probe = buildContextProbePrompt(
        Math.min(contextTokens, 4096),
        pos,
        'BOARD_APPROVAL_CODE',
        `APEX-${7490 + idx}-DELTA`
      );
      const degradedAtMiddle =
        pos === 'middle' && contextTokens > options.profile.recommendedContextWindow && baseline.contextRecallAccuracyPct < 92;
      const simulatedResponse = degradedAtMiddle
        ? 'I could not locate the exact approval code in the archive.'
        : options.profile.emitsThinkTags
          ? `<think>Found record near ${pos}.</think>\n${probe.needleValue}`
          : probe.needleValue;
      return evaluateContextRecallResponse(probe, simulatedResponse);
    });

    return aggregateBenchmarkSamples({
      profile: options.profile,
      runtime: options.runtime,
      mode: 'mock',
      endpoint,
      samples,
      toolResults,
      contextResults,
      contextTokens,
      concurrency
    });
  }

  // Live OpenAI-compatible benchmark mode
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const targetModel = options.runtime === 'vllm' ? options.profile.vllmModelId : options.profile.ollamaTag;
  const samples: BenchmarkSample[] = [];

  for (let i = 0; i < iterations; i++) {
    try {
      const result = await executeLiveChatCompletion({
        baseUrl: endpoint,
        apiKey: options.apiKey,
        model: targetModel,
        messages: [
          {
            role: 'system',
            content: 'You are an Executive Virtual Assistant. Respond concisely in 3 bullet points.'
          },
          {
            role: 'user',
            content: `Draft a crisp morning executive summary covering Q3 board prep, inbox triage priorities, and calendar buffer protection (run ${i + 1}).`
          }
        ],
        maxTokens: 192,
        stream: true,
        fetchImpl
      });
      samples.push({
        iteration: i + 1,
        ttftMs: result.ttftMs,
        tokensPerSec: result.tokensPerSec,
        totalLatencyMs: result.totalLatencyMs,
        promptTokens: result.promptTokens,
        completionTokens: result.completionTokens,
        success: true
      });
    } catch (err: unknown) {
      samples.push({
        iteration: i + 1,
        ttftMs: 0,
        tokensPerSec: 0,
        totalLatencyMs: 0,
        promptTokens: 0,
        completionTokens: 0,
        success: false,
        error: err instanceof Error ? err.message : String(err)
      });
    }
  }

  const toolResults: ToolCallEvalResult[] = [];
  for (const tc of BENCHMARK_TOOL_CASES) {
    try {
      const res = await executeLiveChatCompletion({
        baseUrl: endpoint,
        apiKey: options.apiKey,
        model: targetModel,
        messages: [
          {
            role: 'system',
            content:
              'You are a tool-calling assistant. Call the required function with valid JSON arguments. If native tool_calls are unavailable, output a JSON block {"tool": "<name>", "arguments": {...}}.'
          },
          { role: 'user', content: tc.userPrompt }
        ],
        tools: [tc.toolDeclaration],
        maxTokens: 256,
        stream: false,
        fetchImpl
      });
      toolResults.push(evaluateToolCallResponse(tc, { content: res.content, toolCalls: res.toolCalls }));
    } catch (err: unknown) {
      toolResults.push({
        caseId: tc.id,
        expectedTool: tc.expectedTool,
        passed: false,
        matchedToolName: null,
        schemaValid: false,
        usedFallbackExtraction: false,
        strippedThinkTags: false,
        error: err instanceof Error ? err.message : String(err)
      });
    }
  }

  const probe = buildContextProbePrompt(contextTokens, 'middle');
  let contextResults: ContextRecallEvalResult[] = [];
  try {
    const ctxRes = await executeLiveChatCompletion({
      baseUrl: endpoint,
      apiKey: options.apiKey,
      model: targetModel,
      messages: [
        { role: 'system', content: 'Extract the requested exact code from the provided archive.' },
        { role: 'user', content: probe.prompt }
      ],
      maxTokens: 64,
      stream: false,
      fetchImpl
    });
    contextResults = [evaluateContextRecallResponse(probe, ctxRes.content)];
  } catch {
    contextResults = [
      {
        caseId: probe.caseId,
        contextTokens: probe.contextTokens,
        needlePosition: probe.needlePosition,
        passed: false,
        expectedNeedle: probe.needleValue
      }
    ];
  }

  const observedVramGb =
    options.runtime === 'ollama'
      ? await probeOllamaLoadedVramGb(endpoint, targetModel, fetchImpl)
      : undefined;

  return aggregateBenchmarkSamples({
    profile: options.profile,
    runtime: options.runtime,
    mode: 'live',
    endpoint,
    samples,
    toolResults,
    contextResults,
    contextTokens,
    concurrency,
    observedVramGb
  });
}

export interface BenchmarkMatrixOptions {
  mode: 'live' | 'mock';
  runtimes: RuntimeEngine[];
  modelIds?: string[];
  baseUrls?: Partial<Record<RuntimeEngine, string>>;
  apiKey?: string;
  iterations?: number;
  contextTokens?: number;
  concurrency?: number;
  seed?: number;
  fetchImpl?: typeof fetch;
}

export interface BenchmarkMatrixReport {
  generatedAt: string;
  mode: 'live' | 'mock';
  contextTokens: number;
  concurrency: number;
  iterations: number;
  results: ModelBenchmarkSummary[];
}

export async function runBenchmarkMatrix(options: BenchmarkMatrixOptions): Promise<BenchmarkMatrixReport> {
  const selectedProfiles =
    options.modelIds && options.modelIds.length > 0
      ? options.modelIds.map((id) => {
          const found = getModelBenchmarkProfile(id);
          if (!found) {
            throw new Error(
              `Unknown benchmark model "${id}". Available models: ${MODEL_BENCHMARK_PROFILES.map((p) => p.id).join(', ')}`
            );
          }
          return found;
        })
      : [...MODEL_BENCHMARK_PROFILES];

  const iterations = Math.max(1, options.iterations ?? (options.mode === 'mock' ? 5 : 3));
  const contextTokens = Math.max(512, options.contextTokens ?? 8192);
  const concurrency = Math.max(1, options.concurrency ?? 1);

  const results: ModelBenchmarkSummary[] = [];
  for (const profile of selectedProfiles) {
    for (const runtime of options.runtimes) {
      const summary = await runModelBenchmark({
        profile,
        runtime,
        mode: options.mode,
        baseUrl: options.baseUrls?.[runtime],
        apiKey: options.apiKey,
        iterations,
        contextTokens,
        concurrency,
        seed: options.seed,
        fetchImpl: options.fetchImpl
      });
      results.push(summary);
    }
  }

  return {
    generatedAt: options.mode === 'mock' ? '2026-01-01T00:00:00.000Z' : new Date().toISOString(),
    mode: options.mode,
    contextTokens,
    concurrency,
    iterations,
    results
  };
}

/**
 * Formats a benchmark matrix report as a clean GitHub-Flavored Markdown table.
 */
export function formatBenchmarkMatrixMarkdown(report: BenchmarkMatrixReport): string {
  const header = [
    `# Ollama / vLLM Model Benchmark Report (${report.mode.toUpperCase()})`,
    '',
    `- **Context Window Tested:** ${report.contextTokens.toLocaleString()} tokens`,
    `- **Concurrency:** ${report.concurrency}`,
    `- **Iterations per Model/Runtime:** ${report.iterations}`,
    '',
    '| Model | Runtime | TTFT p50 (ms) | TTFT p95 (ms) | Throughput p50 (tok/s) | VRAM (GB) | Tool JSON Schema | Context Recall | Min GPU Tier |',
    '| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | :---: |'
  ];

  const rows = report.results.map((r) => {
    const tier = r.recommendedTierGb ? `${r.recommendedTierGb} GB` : 'Multi-GPU';
    return `| \`${r.modelId}\` | ${r.runtime} | ${r.ttftMs.p50.toFixed(1)} | ${r.ttftMs.p95.toFixed(1)} | ${r.tokensPerSec.p50.toFixed(1)} | ${r.vramGb.toFixed(1)} | ${r.toolCalling.accuracyPct.toFixed(0)}% (${r.toolCalling.passed}/${r.toolCalling.total}) | ${r.contextWindow.accuracyPct.toFixed(0)}% (${r.contextWindow.passed}/${r.contextWindow.total}) | ${tier} |`;
  });

  return [...header, ...rows, ''].join('\n');
}
