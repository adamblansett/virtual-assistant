import { describe, it, expect } from 'vitest';
import {
  MODEL_BENCHMARK_PROFILES,
  BENCHMARK_TOOL_CASES,
  getModelBenchmarkProfile,
  estimateVramFootprintGb,
  recommendModelsForHardware,
  recommendRuntimeEngine,
  computePercentile,
  computeDistributionStats,
  aggregateBenchmarkSamples,
  evaluateToolCallResponse,
  buildContextProbePrompt,
  evaluateContextRecallResponse,
  runModelBenchmark,
  runBenchmarkMatrix,
  formatBenchmarkMatrixMarkdown
} from '@/lib/ai/benchmark';
import { parseBenchmarkCliArgs } from '../../scripts/benchmark_models';

describe('Ollama / vLLM Model Benchmark Matrix & Calculator', () => {
  it('contains recommended self-hosted model profiles across Qwen, Llama, Mistral, and DeepSeek families', () => {
    const ids = MODEL_BENCHMARK_PROFILES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);

    expect(ids).toContain('qwen2.5:7b');
    expect(ids).toContain('qwen2.5:14b');
    expect(ids).toContain('qwen2.5:32b');
    expect(ids).toContain('llama3.1:8b');
    expect(ids).toContain('llama3.3:70b');
    expect(ids).toContain('mistral-nemo:12b');
    expect(ids).toContain('deepseek-r1:14b');
    expect(ids).toContain('deepseek-r1:32b');

    for (const profile of MODEL_BENCHMARK_PROFILES) {
      expect(profile.parameterCountB).toBeGreaterThan(0);
      expect(profile.maxContextWindow).toBeGreaterThanOrEqual(profile.recommendedContextWindow);
      expect(profile.baselines.ollama.tokensPerSec).toBeGreaterThan(0);
      expect(profile.baselines.vllm.tokensPerSec).toBeGreaterThan(0);
      expect(profile.baselines.ollama.ttftMs).toBeGreaterThan(0);
      expect(profile.baselines.vllm.ttftMs).toBeGreaterThan(0);
    }
  });

  it('resolves model profiles by canonical ID, Ollama tag, or vLLM HuggingFace ID', () => {
    expect(getModelBenchmarkProfile('qwen2.5:14b')?.id).toBe('qwen2.5:14b');
    expect(getModelBenchmarkProfile('Qwen/Qwen2.5-14B-Instruct')?.id).toBe('qwen2.5:14b');
    expect(getModelBenchmarkProfile('deepseek-ai/DeepSeek-R1-Distill-Qwen-14B')?.id).toBe('deepseek-r1:14b');
    expect(getModelBenchmarkProfile('nonexistent-model')).toBeUndefined();
  });

  it('estimates VRAM footprint accurately across context windows, concurrency, and KV cache quantization', () => {
    const qwen14 = getModelBenchmarkProfile('qwen2.5:14b')!;
    const ollama8k = estimateVramFootprintGb(qwen14, {
      runtime: 'ollama',
      contextTokens: 8192,
      concurrency: 1
    });
    const ollama32k = estimateVramFootprintGb(qwen14, {
      runtime: 'ollama',
      contextTokens: 32768,
      concurrency: 1
    });
    const ollama32kQ8Kv = estimateVramFootprintGb(qwen14, {
      runtime: 'ollama',
      contextTokens: 32768,
      concurrency: 1,
      kvCacheQuantization: 'q8_0'
    });
    const ollamaConcurrent = estimateVramFootprintGb(qwen14, {
      runtime: 'ollama',
      contextTokens: 8192,
      concurrency: 4
    });

    expect(ollama8k.fitsByTier[16]).toBe(true);
    expect(ollama8k.recommendedTierGb).toBe(16);
    expect(ollama32k.kvCacheGb).toBeGreaterThan(ollama8k.kvCacheGb);
    expect(ollama32kQ8Kv.kvCacheGb).toBeLessThan(ollama32k.kvCacheGb);
    expect(ollamaConcurrent.kvCacheGb).toBeCloseTo(ollama8k.kvCacheGb * 4, 1);

    // Oversized configuration (Llama 3.3 70B FP8 at 32K context, concurrency 4) requires Multi-GPU
    const llama70 = getModelBenchmarkProfile('llama3.3:70b')!;
    const oversized = estimateVramFootprintGb(llama70, {
      runtime: 'vllm',
      contextTokens: 32768,
      concurrency: 4
    });
    expect(oversized.fitsByTier[80]).toBe(false);
    expect(oversized.recommendedTierGb).toBeNull();
  });

  it('recommends appropriate models per hardware tier and models Ollama vs vLLM crossover', () => {
    const rec16 = recommendModelsForHardware(16, { runtime: 'ollama', contextTokens: 16384 });
    expect(rec16.primaryPick?.id).toBe('qwen2.5:14b');
    expect(rec16.fastFallback).not.toBeNull();
    expect(rec16.eligibleModels.every((m) => m.vramEstimate.fitsByTier[16])).toBe(true);

    const rec80 = recommendModelsForHardware(80, { runtime: 'vllm', contextTokens: 8192 });
    expect(rec80.eligibleModels.some((m) => m.profile.id === 'llama3.3:70b')).toBe(true);

    const soloEngine = recommendRuntimeEngine({ concurrency: 1, hasDedicatedLinuxGpu: true });
    expect(soloEngine.recommendedRuntime).toBe('ollama');

    const teamEngine = recommendRuntimeEngine({ concurrency: 8, hasDedicatedLinuxGpu: true });
    expect(teamEngine.recommendedRuntime).toBe('vllm');

    const macEngine = recommendRuntimeEngine({ concurrency: 6, hasDedicatedLinuxGpu: false });
    expect(macEngine.recommendedRuntime).toBe('ollama');
  });

  it('computes percentiles (p50/p95) and aggregates benchmark sample distributions accurately', () => {
    expect(computePercentile([], 50)).toBe(0);
    expect(computePercentile([42], 95)).toBe(42);
    expect(computePercentile([300, 100, 200, 400, 500], 50)).toBe(300);
    expect(computePercentile([300, 100, 200, 400, 500], 95)).toBe(480);

    const stats = computeDistributionStats([120, 100, 140, 200, 160]);
    expect(stats.min).toBe(100);
    expect(stats.max).toBe(200);
    expect(stats.mean).toBe(144);
    expect(stats.p50).toBe(140);
    expect(stats.p95).toBe(192);

    const profile = getModelBenchmarkProfile('qwen2.5:14b')!;
    const summary = aggregateBenchmarkSamples({
      profile,
      runtime: 'ollama',
      mode: 'live',
      endpoint: 'http://localhost:11434/v1',
      contextTokens: 8192,
      samples: [
        { iteration: 1, ttftMs: 200, tokensPerSec: 60, totalLatencyMs: 3200, promptTokens: 500, completionTokens: 180, success: true },
        { iteration: 2, ttftMs: 240, tokensPerSec: 64, totalLatencyMs: 3050, promptTokens: 500, completionTokens: 180, success: true },
        { iteration: 3, ttftMs: 300, tokensPerSec: 56, totalLatencyMs: 3500, promptTokens: 500, completionTokens: 180, success: true },
        { iteration: 4, ttftMs: 0, tokensPerSec: 0, totalLatencyMs: 0, promptTokens: 0, completionTokens: 0, success: false, error: 'timeout' }
      ],
      toolResults: [
        { caseId: 'c1', expectedTool: 't1', passed: true, matchedToolName: 't1', schemaValid: true, usedFallbackExtraction: false, strippedThinkTags: false },
        { caseId: 'c2', expectedTool: 't2', passed: false, matchedToolName: 't2', schemaValid: false, usedFallbackExtraction: false, strippedThinkTags: false, error: 'bad field' }
      ],
      contextResults: [
        { caseId: 'ctx_middle_8192', contextTokens: 8192, needlePosition: 'middle', passed: true, expectedNeedle: 'APEX-7492-DELTA' }
      ],
      observedVramGb: 11.42
    });

    expect(summary.runs).toBe(4);
    expect(summary.successfulRuns).toBe(3);
    expect(summary.failedRuns).toBe(1);
    expect(summary.ttftMs.p50).toBe(240);
    expect(summary.ttftMs.p95).toBe(294);
    expect(summary.tokensPerSec.mean).toBe(60);
    expect(summary.toolCalling.accuracyPct).toBe(50);
    expect(summary.contextWindow.accuracyPct).toBe(100);
    expect(summary.vramGb).toBe(11.42);
    expect(summary.vramSource).toBe('live_ollama_ps');
  });

  it('validates native tool calls, fallback JSON + <think> stripping, and rejects invalid schemas', () => {
    const calendarCase = BENCHMARK_TOOL_CASES[0];

    // 1. Native valid tool call
    const nativeRes = evaluateToolCallResponse(calendarCase, {
      content: '',
      toolCalls: [{ id: 'tc1', name: calendarCase.expectedTool, arguments: calendarCase.mockArguments }]
    });
    expect(nativeRes.passed).toBe(true);
    expect(nativeRes.schemaValid).toBe(true);
    expect(nativeRes.usedFallbackExtraction).toBe(false);

    // 2. DeepSeek-R1 style <think> + fenced JSON fallback
    const thinkRes = evaluateToolCallResponse(calendarCase, {
      content: `<think>Need to schedule meeting.</think>\n\`\`\`json\n${JSON.stringify({
        tool: calendarCase.expectedTool,
        arguments: calendarCase.mockArguments
      })}\n\`\`\``
    });
    expect(thinkRes.passed).toBe(true);
    expect(thinkRes.strippedThinkTags).toBe(true);
    expect(thinkRes.usedFallbackExtraction).toBe(true);

    // 3. Invalid argument schema (bad email + negative duration)
    const invalidRes = evaluateToolCallResponse(calendarCase, {
      content: '',
      toolCalls: [
        {
          id: 'tc2',
          name: calendarCase.expectedTool,
          arguments: { title: 'Sync', startTime: 'not-a-date', durationMinutes: -10, attendees: ['not-an-email'] }
        }
      ]
    });
    expect(invalidRes.passed).toBe(false);
    expect(invalidRes.schemaValid).toBe(false);
    expect(invalidRes.error).toContain('Schema validation failed');
  });

  it('builds and evaluates context-window needle recall probes', () => {
    const probe = buildContextProbePrompt(2048, 'middle', 'BOARD_APPROVAL_CODE', 'APEX-9988-SIGMA');
    expect(probe.prompt).toContain('BOARD_APPROVAL_CODE: APEX-9988-SIGMA');
    expect(probe.prompt.length).toBeGreaterThan(2000);

    const passEval = evaluateContextRecallResponse(probe, '<think>located it</think>\nAPEX-9988-SIGMA');
    expect(passEval.passed).toBe(true);

    const failEval = evaluateContextRecallResponse(probe, 'Unable to find approval code.');
    expect(failEval.passed).toBe(false);
  });

  it('runs deterministic --mock benchmark matrix and produces repeatable Markdown output', async () => {
    const run1 = await runBenchmarkMatrix({
      mode: 'mock',
      runtimes: ['ollama', 'vllm'],
      modelIds: ['qwen2.5:7b', 'qwen2.5:14b', 'deepseek-r1:14b'],
      iterations: 5,
      contextTokens: 8192
    });
    const run2 = await runBenchmarkMatrix({
      mode: 'mock',
      runtimes: ['ollama', 'vllm'],
      modelIds: ['qwen2.5:7b', 'qwen2.5:14b', 'deepseek-r1:14b'],
      iterations: 5,
      contextTokens: 8192
    });

    expect(run1).toEqual(run2);
    expect(run1.results).toHaveLength(6);

    const md = formatBenchmarkMatrixMarkdown(run1);
    expect(md).toContain('# Ollama / vLLM Model Benchmark Report (MOCK)');
    expect(md).toContain('`qwen2.5:14b`');
    expect(md).toContain('`deepseek-r1:14b`');
    expect(md).toContain('| TTFT p50 (ms) | TTFT p95 (ms) |');
  });

  it('measures SSE streaming TTFT, tok/s, tool accuracy, context recall, and Ollama /api/ps VRAM in live mode', async () => {
    const profile = getModelBenchmarkProfile('qwen2.5:14b')!;
    const encoder = new TextEncoder();

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/ps')) {
        return new Response(
          JSON.stringify({ models: [{ name: 'qwen2.5:14b', size_vram: 10.5 * 1024 ** 3 }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const body = JSON.parse(String(init?.body || '{}'));
      if (body.stream) {
        const sse = [
          'data: {"choices":[{"delta":{"content":"- Priority 1: "}}]}\n\n',
          'data: {"choices":[{"delta":{"content":"Review Q3 board deck."}}]}\n\n',
          'data: {"choices":[{"delta":{}}],"usage":{"prompt_tokens":45,"completion_tokens":20}}\n\n',
          'data: [DONE]\n\n'
        ].join('');
        const stream = new ReadableStream({
          start(controller) {
            controller.enqueue(encoder.encode(sse));
            controller.close();
          }
        });
        return new Response(stream, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' }
        });
      }

      // Non-streaming tool call or context recall
      if (Array.isArray(body.tools) && body.tools.length > 0) {
        const toolName = body.tools[0].function.name;
        const matchCase = BENCHMARK_TOOL_CASES.find((c) => c.expectedTool === toolName)!;
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: '',
                  tool_calls: [
                    {
                      id: 'call_live_1',
                      function: {
                        name: toolName,
                        arguments: JSON.stringify(matchCase.mockArguments)
                      }
                    }
                  ]
                }
              }
            ],
            usage: { prompt_tokens: 120, completion_tokens: 40 }
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          choices: [{ message: { content: 'APEX-7492-DELTA' } }],
          usage: { prompt_tokens: 900, completion_tokens: 8 }
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const summary = await runModelBenchmark({
      profile,
      runtime: 'ollama',
      mode: 'live',
      baseUrl: 'http://localhost:11434/v1',
      iterations: 2,
      contextTokens: 2048,
      fetchImpl: mockFetch
    });

    expect(summary.successfulRuns).toBe(2);
    expect(summary.failedRuns).toBe(0);
    expect(summary.ttftMs.p50).toBeGreaterThanOrEqual(0);
    expect(summary.tokensPerSec.p50).toBeGreaterThan(0);
    expect(summary.toolCalling.accuracyPct).toBe(100);
    expect(summary.contextWindow.accuracyPct).toBe(100);
    expect(summary.vramGb).toBe(10.5);
    expect(summary.vramSource).toBe('live_ollama_ps');
  });

  it('parses CLI arguments cleanly for both mock and live runs', () => {
    const mockArgs = parseBenchmarkCliArgs(['--mock', '--format', 'json', '--context-tokens', '16384']);
    expect(mockArgs.mode).toBe('mock');
    expect(mockArgs.runtimes).toEqual(['ollama', 'vllm']);
    expect(mockArgs.iterations).toBe(5);
    expect(mockArgs.format).toBe('json');
    expect(mockArgs.contextTokens).toBe(16384);

    const liveArgs = parseBenchmarkCliArgs([
      '--runtime',
      'vllm',
      '--base-url',
      'http://gpu-host:8000/v1',
      '--models',
      'qwen2.5:14b,qwen2.5:32b',
      '--iterations',
      '4'
    ]);
    expect(liveArgs.mode).toBe('live');
    expect(liveArgs.runtimes).toEqual(['vllm']);
    expect(liveArgs.vllmBaseUrl).toBe('http://gpu-host:8000/v1');
    expect(liveArgs.modelIds).toEqual(['qwen2.5:14b', 'qwen2.5:32b']);
    expect(liveArgs.iterations).toBe(4);
  });
});
