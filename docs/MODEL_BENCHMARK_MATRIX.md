# Ollama & vLLM Self-Hosted Model Benchmark Matrix

This guide helps engineering and security teams select, size, and verify open-weight LLMs for **Virtual Assistant** on self-hosted infrastructure using **Ollama** or **vLLM**.

All reference figures below correspond to the typed catalog and VRAM calculator in [`src/lib/ai/benchmark.ts`](../src/lib/ai/benchmark.ts) and can be reproduced locally (against a live GPU server) or deterministically in CI using [`scripts/benchmark_models.ts`](../scripts/benchmark_models.ts).

---

## 1. Executive Quick-Pick by Hardware Tier

| GPU / Memory Tier | Representative Hardware | Primary Recommended Model | Fast Fallback | Recommended Runtime | Typical Concurrency |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **16 GB VRAM** | RTX 4060 Ti 16GB, RTX 4080, L4 (low-mem), T4, MacBook Pro 24GB | **`qwen2.5:14b`** *(Q4_K_M / AWQ-4bit)* | `qwen2.5:7b` | Ollama (1–3 users) | 1–2 |
| **24 GB VRAM** | RTX 3090, RTX 4090, NVIDIA L4, A10G, Mac Studio 36GB | **`qwen2.5:14b`** *(32K ctx)* or **`qwen2.5:32b`** *(AWQ-4bit / Q8 KV)* | `mistral-nemo:12b` | Ollama (1–3) / vLLM (4+) | 1–6 |
| **48 GB VRAM** | RTX 6000 Ada, NVIDIA L40S, A40, 2× RTX 4090, Mac Studio 64GB | **`qwen2.5:32b`** *(AWQ/FP8)* or **`deepseek-r1:32b`** *(reasoning)* | `qwen2.5:14b` *(high batch)* | vLLM (team) / Ollama (solo) | 4–16 |
| **80 GB VRAM** | NVIDIA A100 80GB, H100 80GB, H200, Mac Studio 128GB | **`llama3.3:70b`** *(FP8 / Q4_K_M)* | `qwen2.5:32b` *(high batch)* | vLLM (production) | 8–32+ |

> **Default Virtual Assistant Choice:** **`qwen2.5:14b`** offers the strongest tool-calling JSON schema reliability per gigabyte of VRAM across Virtual Assistant's 36+ registered tools while fitting comfortably in a single 16 GB GPU at 16K context.

---

## 2. Ollama vs vLLM Model Benchmark Matrix

Reference benchmark measurements below represent single-stream interactive performance (`concurrency = 1`, `context = 8,192 tokens`, 5 measured iterations) on tier-matched GPUs, evaluating:

1. **TTFT (Time-to-First-Token):** End-to-end prefill latency until the first SSE token delta arrives.
2. **Throughput (tok/s):** Steady-state decode speed after TTFT.
3. **VRAM Footprint (GB):** Weights + KV cache (FP16 on Ollama default, FP8 KV on vLLM) + CUDA/runtime overhead.
4. **Tool-Calling JSON Schema Accuracy:** Strict Zod validation across Virtual Assistant tool schemas (`calendar_create_event`, `gmail_search_messages`, `expense_log_receipt`, `memory_remember_fact`), including `<think>` tag stripping and fallback extraction via [`OpenWeightProvider`](../src/lib/ai/openweight.ts).
5. **Context-Window Needle Recall:** Exact retrieval of embedded executive briefing facts across start, middle, and end positions.

| Model | Runtime | Quantization | TTFT Ref (ms) | Throughput Ref (tok/s) | Weights (GB) | Est. VRAM @ 8K (GB) | Est. VRAM @ 32K (GB) | Tool Schema Acc. | Context Recall | Native Tools | `<think>` Tags |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: | :---: |
| **`qwen2.5:7b`** | Ollama | `Q4_K_M` | 145 | 94 | 4.7 | 6.3 | 7.6 | 93.5% | 91.0% | Yes | No |
| **`qwen2.5:7b`** | vLLM | `FP8` | 95 | 128 | 8.2 | 10.2 | 10.9 | 95.0% | 93.0% | Yes | No |
| **`llama3.1:8b`** | Ollama | `Q4_K_M` | 155 | 89 | 4.9 | 7.0 | 10.1 | 87.5% | 90.0% | Yes | No |
| **`llama3.1:8b`** | vLLM | `FP8` | 105 | 121 | 8.6 | 10.9 | 12.4 | 89.5% | 92.0% | Yes | No |
| **`mistral-nemo:12b`** | Ollama | `Q4_K_M` | 210 | 68 | 7.5 | 9.9 | 13.7 | 90.5% | 92.5% | Yes | No |
| **`mistral-nemo:12b`** | vLLM | `FP8` | 145 | 96 | 13.0 | 15.4 | 17.3 | 92.0% | 94.0% | Yes | No |
| **`qwen2.5:14b`** | Ollama | `Q4_K_M` | 235 | 62 | 9.0 | 11.6 | 16.3 | **96.5%** | 95.0% | Yes | No |
| **`qwen2.5:14b`** | vLLM | `AWQ-4bit` | 150 | 94 | 9.8 | 12.3 | 14.6 | **97.5%** | 96.0% | Yes | No |
| **`deepseek-r1:14b`** | Ollama | `Q4_K_M` | 310 | 58 | 9.0 | 11.6 | 16.3 | 86.0% | 94.5% | Fallback | Yes |
| **`deepseek-r1:14b`** | vLLM | `AWQ-4bit` | 215 | 86 | 9.8 | 12.3 | 14.6 | 88.5% | 95.5% | Fallback | Yes |
| **`qwen2.5:32b`** | Ollama | `Q4_K_M` | 380 | 36 | 19.8 | 22.9* | 29.1 | **98.0%** | 97.0% | Yes | No |
| **`qwen2.5:32b`** | vLLM | `AWQ-4bit` | 240 | 61 | 19.2 | 22.0 | 25.0 | **98.5%** | 97.5% | Yes | No |
| **`deepseek-r1:32b`** | Ollama | `Q4_K_M` | 460 | 34 | 19.8 | 22.9* | 29.1 | 90.0% | 96.5% | Fallback | Yes |
| **`deepseek-r1:32b`** | vLLM | `FP8` | 295 | 54 | 34.0 | 36.8 | 39.8 | 92.0% | 97.5% | Fallback | Yes |
| **`llama3.3:70b`** | Ollama | `Q4_K_M` | 620 | 21 | 42.5 | 46.2 | 53.8 | 97.5% | 98.0% | Yes | No |
| **`llama3.3:70b`** | vLLM | `FP8` | 340 | 46 | 69.5 | 72.5 | 76.3† | **98.5%** | **98.5%** | Yes | No |

\* *With `OLLAMA_KV_CACHE_TYPE=q8_0`, `qwen2.5:32b` and `deepseek-r1:32b` drop to ~22.0 GB at 8K context and fit inside a single 24 GB GPU.*  
† *Llama 3.3 70B FP8 at 32K+ context or concurrency ≥ 2 requires 2× 80 GB GPUs (`--tensor-parallel-size 2`) or AWQ-4bit (~41 GB weights).*

---

## 3. Hardware Sizing Tables (16 GB / 24 GB / 48 GB / 80 GB VRAM)

VRAM budgets below apply a **92% usable ceiling** (e.g., 14.7 GB usable on a 16 GB card, 22.1 GB on 24 GB, 44.2 GB on 48 GB, 73.6 GB on 80 GB) to preserve headroom for CUDA activations and fragmentation.

### 3.1 16 GB VRAM Tier (14.7 GB Usable)
*Workstations, laptops (RTX 4060 Ti 16GB / RTX 4080 / T4), and solo private deployments.*

| Model | Runtime & Quant | Safe Max Context (c=1) | Safe Concurrency @ 8K | Recommended Workload |
| :--- | :--- | ---: | :---: | :--- |
| **`qwen2.5:14b`** | Ollama `Q4_K_M` | 16,384 | 1–2 | Default executive assistant (all 36+ tools) |
| **`qwen2.5:14b`** | vLLM `AWQ-4bit` (`fp8` KV) | 32,768 | 2–3 | Small team / low-latency API |
| **`mistral-nemo:12b`** | Ollama `Q4_K_M` | 32,768 | 2 | Long-thread multilingual email drafting |
| **`qwen2.5:7b`** | Ollama `Q4_K_M` | 65,536 | 4+ | Ultra-fast triage & background cron routines |
| **`deepseek-r1:14b`** | Ollama `Q4_K_M` | 16,384 | 1 | Contract analysis & deep reasoning tasks |

### 3.2 24 GB VRAM Tier (22.1 GB Usable)
*RTX 3090 / RTX 4090 / NVIDIA L4 / A10G — sweet spot for single-GPU private hosting.*

| Model | Runtime & Quant | Safe Max Context (c=1) | Safe Concurrency @ 8K | Recommended Workload |
| :--- | :--- | ---: | :---: | :--- |
| **`qwen2.5:32b`** | vLLM `AWQ-4bit` (`fp8` KV) | 8,192 | 1 | Maximum local accuracy on a single 24 GB card |
| **`qwen2.5:14b`** | vLLM `AWQ-4bit` (`fp8` KV) | 65,536 | 8+ | Team deployment (4–8 concurrent users) |
| **`qwen2.5:14b`** | Ollama `Q4_K_M` (`q8_0` KV) | 65,536 | 4 | Solo executive + heavy background scheduler |
| **`mistral-nemo:12b`** | vLLM `FP8` (`fp8` KV) | 65,536 | 6 | High-precision structured JSON & summaries |
| **`qwen2.5:7b`** | vLLM `FP8` (`fp8` KV) | 131,072 | 16+ | High-throughput webhook & Slack/Telegram bot |

### 3.3 48 GB VRAM Tier (44.2 GB Usable)
*RTX 6000 Ada / NVIDIA L40S / A40 / 2× RTX 4090 — department & multi-executive tier.*

| Model | Runtime & Quant | Safe Max Context (c=1) | Safe Concurrency @ 16K | Recommended Workload |
| :--- | :--- | ---: | :---: | :--- |
| **`qwen2.5:32b`** | vLLM `AWQ-4bit` (`fp8` KV) | 131,072 | 8–12 | Best all-around team production model |
| **`deepseek-r1:32b`** | vLLM `FP8` (`fp8` KV) | 32,768 | 2–4 | Security/audit triage & complex conflict resolution |
| **`qwen2.5:14b`** | vLLM `FP8` / `AWQ-4bit` | 131,072 | 24+ | High-concurrency multi-tenant assistant |
| **`llama3.3:70b`** | Ollama `Q4_K_M` *(tight)* | 4,096 | 1 | Only via `OLLAMA_KV_CACHE_TYPE=q8_0`; prefer 80 GB |

### 3.4 80 GB VRAM Tier (73.6 GB Usable)
*NVIDIA A100 80GB / H100 80GB / H200 — enterprise frontier open-weight hosting.*

| Model | Runtime & Quant | Safe Max Context (c=1) | Safe Concurrency @ 16K | Recommended Workload |
| :--- | :--- | ---: | :---: | :--- |
| **`llama3.3:70b`** | vLLM `FP8` (`fp8` KV) | 8,192 (1× GPU) / 65K+ (2× GPU) | 1 (1×) / 16+ (2×) | Frontier executive ghostwriting & multi-agent delegation |
| **`llama3.3:70b`** | Ollama `Q4_K_M` | 65,536 | 4–6 | Full-context board dossiers on 1× 80 GB GPU |
| **`deepseek-r1:32b`** | vLLM `FP8` (`fp8` KV) | 131,072 | 12–16 | Dedicated audit & planning reasoning pool |
| **`qwen2.5:32b`** | vLLM `AWQ-4bit` | 131,072 | 32+ | Enterprise-scale shared assistant fleet |

---

## 4. Ollama vs vLLM Crossover Guidance

Choose **Ollama** vs **vLLM** based on concurrency, prompt prefix reuse, and operational surface area:

| Decision Factor | Choose **Ollama** | Choose **vLLM** |
| :--- | :--- | :--- |
| **Concurrent Streams** | **1–3** (single executive, laptop, dev box) | **4–32+** (team deployment, multi-channel webhooks + scheduler) |
| **Memory Management** | Static KV reservation per `OLLAMA_NUM_PARALLEL` slot | **PagedAttention** dynamic block allocation (~15–30% tighter KV memory) |
| **36+ Tool System Prompt** | Re-prefills on context shifts unless pinned | **Automatic Prefix Caching (`--enable-prefix-caching`)** cuts repeat TTFT by 40–70% |
| **Platform Support** | Linux, macOS Apple Silicon (Metal), Windows | Linux + NVIDIA CUDA / AMD ROCm GPUs |
| **Model Management** | 1-click UI `ollama pull` + zero-config GGUF | HuggingFace model IDs, AWQ/FP8 weights, Prometheus `/metrics` |
| **Idle Resource Usage** | Auto-unloads models after `OLLAMA_KEEP_ALIVE` (5m) | Keeps weights pinned in GPU VRAM for predictable p99 latency |

### Crossover Rule of Thumb
1. **Stay on Ollama** when running for 1–3 users, running on Apple Silicon/Windows, or prioritizing zero-ops Docker Compose simplicity (`docker-compose.yml` bundles Ollama out of the box).
2. **Switch to vLLM** as soon as **concurrency reaches ≥ 4**, when multiple Slack/Telegram/web users share the same Virtual Assistant instance, or when you need **Automatic Prefix Caching** so the ~2,500-token Virtual Assistant tool catalog isn't re-evaluated on every turn.

### Production Launch Recipes

#### Ollama (Single-User / Small Team, Quantized KV Cache)
```bash
OLLAMA_FLASH_ATTENTION=1 \
OLLAMA_KV_CACHE_TYPE=q8_0 \
OLLAMA_NUM_PARALLEL=2 \
ollama serve

ollama pull qwen2.5:14b
```

#### vLLM (Production Team Server with Prefix Caching & Native Tool Calling)
```bash
vllm serve Qwen/Qwen2.5-14B-Instruct \
  --port 8000 \
  --api-key "$OPEN_WEIGHT_API_KEY" \
  --max-model-len 32768 \
  --kv-cache-dtype fp8 \
  --enable-prefix-caching \
  --enable-auto-tool-choice \
  --tool-call-parser hermes
```

Point Virtual Assistant at vLLM by setting in `.env`:
```env
AI_PROVIDER=open_weight
OLLAMA_BASE_URL=http://localhost:8000/v1
OPEN_WEIGHT_MODEL=Qwen/Qwen2.5-14B-Instruct
OPEN_WEIGHT_API_KEY=your-vllm-token
```

---

## 5. Tool-Calling & Context-Window Behavior Notes

- **Native vs Fallback Tool Calling:** Qwen 2.5, Llama 3.1/3.3, and Mistral Nemo support native OpenAI-compatible `tool_calls`. Models that emit reasoning traces (`deepseek-r1:14b`, `deepseek-r1:32b`) frequently emit JSON tool blocks inside text after `<think>...</think>` blocks; [`OpenWeightProvider`](../src/lib/ai/openweight.ts) automatically strips `<think>` blocks and extracts `<tool_call>` or fenced JSON payloads.
- **Reasoning Token Budget:** DeepSeek-R1-Distill models spend 150–600 tokens inside `<think>` before emitting the visible answer or tool call. Use them for **audit analysis, conflict resolution, and contract synthesis**, and keep **`qwen2.5:14b` or `qwen2.5:32b`** for low-latency interactive tool dispatch.
- **Context Window vs RAG:** Although modern models advertise 128K context windows, needle recall degrades in the middle ("lost-in-the-middle") and KV cache memory grows linearly with context length. Virtual Assistant intentionally caps planning prompts by pulling only top-K facts via Hybrid Semantic RAG (`SemanticSearchEngine`) rather than stuffing entire inboxes into context.

---

## 6. Reproducible Benchmark Commands

The harness in [`scripts/benchmark_models.ts`](../scripts/benchmark_models.ts) supports both **deterministic offline CI mode** and **live OpenAI-compatible endpoints** (Ollama and vLLM).

### Deterministic Offline CI Mode (Zero GPU Required)
```bash
# Run full 8-model × 2-runtime matrix in deterministic mock mode
npm run benchmark:mock

# Export JSON report for CI diffing / dashboards
npx tsx scripts/benchmark_models.ts --mock --context-tokens 16384 --concurrency 4 --format json --out data/benchmark-mock.json
```

### Live Local Ollama Benchmark
```bash
# Benchmark Qwen 2.5 7B and 14B against your local Ollama daemon
npm run benchmark -- \
  --runtime ollama \
  --base-url http://localhost:11434/v1 \
  --models qwen2.5:7b,qwen2.5:14b \
  --iterations 5 \
  --context-tokens 16384
```

### Live vLLM Benchmark
```bash
# Benchmark Qwen 2.5 14B on vLLM with Bearer authentication
npm run benchmark -- \
  --runtime vllm \
  --base-url http://localhost:8000/v1 \
  --api-key "$OPEN_WEIGHT_API_KEY" \
  --models qwen2.5:14b \
  --iterations 5 \
  --context-tokens 32768 \
  --format markdown \
  --out data/vllm-benchmark.md
```

### Side-by-Side Ollama vs vLLM Comparison
```bash
npm run benchmark -- \
  --runtime both \
  --ollama-url http://localhost:11434/v1 \
  --vllm-url http://localhost:8000/v1 \
  --models qwen2.5:14b,qwen2.5:32b \
  --iterations 5
```
