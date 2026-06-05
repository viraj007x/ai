# ⚡ AppForge — AI Application Compiler

> Transform natural language descriptions into working web applications through a multi-stage compiler pipeline.

**AppForge** is an engineered system — not a prompt trick — that behaves like a compiler for software generation:

```
Natural Language → Intent → Architecture → Schemas → Validation → Repair → Working App
```

## 🏗️ Architecture

AppForge uses a **6-stage compiler pipeline** where each stage has defined input/output contracts, independent validation, and targeted repair capabilities.

```
┌─────────────┐    ┌──────────────┐    ┌──────────────────┐
│   Stage 1    │───▶│   Stage 2    │───▶│     Stage 3      │
│   Intent     │    │   System     │    │     Schema       │
│  Extraction  │    │   Design     │    │   Generation     │
│  (GPT-4o-m)  │    │  (GPT-4o)   │    │    (GPT-4o)      │
└─────────────┘    └──────────────┘    └──────────────────┘
                                              │
                                              ▼
┌─────────────┐    ┌──────────────┐    ┌──────────────────┐
│   Stage 6    │◀──│   Stage 5    │◀──│     Stage 4      │
│   Runtime    │    │   Targeted   │    │   Cross-Layer    │
│  Execution   │    │    Repair    │    │   Validation     │
└─────────────┘    └──────────────┘    └──────────────────┘
```

### Pipeline Stages

| Stage | Purpose | Model | Output |
|-------|---------|-------|--------|
| **1. Intent Extraction** | Parse NL → structured requirements | GPT-4o-mini | Features, entities, roles, business rules |
| **2. System Design** | Requirements → app architecture | GPT-4o | Entities, pages, endpoints, auth config |
| **3. Schema Generation** | Architecture → executable configs | GPT-4o | UI, API, DB, Auth JSON schemas |
| **4. Validation** | 3-layer validation (structural → cross-layer → semantic) | None (deterministic) | Validation report with score |
| **5. Repair** | Auto-fix + targeted LLM repair | GPT-4o | Fixed configuration |
| **6. Runtime** | Config → live interactive app | None (React renderer) | Working web application |

### Key Design Decisions

- **Not a single prompt** — Each stage has a specific system prompt, input contract, and output schema
- **Validation between every stage** — Zod schemas enforce structural correctness, custom rules check cross-layer consistency
- **Targeted repair, not blind retry** — Auto-repair handles deterministic fixes (missing IDs, primary keys); LLM repair fixes only broken layers with error context
- **Schema-first design** — All 4 output schemas (UI, API, DB, Auth) are defined as Zod schemas and enforced at generation time
- **Cost-optimized** — Uses GPT-4o-mini for simple stages (intent extraction), GPT-4o for precision-critical stages (design, schema gen)

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- OpenAI API key (GPT-4o access)

### Installation

```bash
git clone <repo-url>
cd appforge
npm install
```

### Development

```bash
npm run dev
# Open http://localhost:3000
```

### Usage

1. Enter your OpenAI API key in the header
2. Type or select an application description
3. Click **⚡ Compile Application**
4. Watch the pipeline stages execute in real-time
5. View generated schemas (UI, API, DB, Auth tabs)
6. Switch to **Preview** tab to see the live working app

## 📁 Project Structure

```
src/
├── app/                          # Next.js App Router
│   ├── page.tsx                  # Main compiler interface
│   ├── page.module.css           # Page styles
│   ├── globals.css               # Design system
│   ├── layout.tsx                # Root layout
│   ├── preview/page.tsx          # Live app preview (iframe)
│   └── api/
│       ├── compile/route.ts      # Compilation endpoint
│       └── evaluate/route.ts     # Evaluation framework endpoint
│
├── compiler/                     # Core compiler pipeline
│   ├── index.ts                  # Pipeline orchestrator
│   ├── stages/
│   │   ├── 01-intent-extraction.ts
│   │   ├── 02-system-design.ts
│   │   ├── 03-schema-generation.ts
│   │   └── 04-refinement.ts
│   ├── schemas/                  # Zod schema definitions
│   │   ├── intent.schema.ts
│   │   ├── design.schema.ts
│   │   ├── app-config.schema.ts
│   │   └── validation-report.schema.ts
│   ├── validator/                # 3-layer validation engine
│   │   ├── index.ts              # Orchestrator
│   │   ├── structural.ts         # Zod parsing validation
│   │   ├── cross-layer.ts        # UI↔API↔DB↔Auth consistency
│   │   └── semantic.ts           # Business logic validation
│   └── repair/                   # Intelligent repair engine
│       ├── index.ts              # Repair orchestrator
│       └── strategies.ts         # Deterministic auto-fix rules
│
├── runtime/                      # App execution engine
│   └── renderer.tsx              # React-based config interpreter
│
└── lib/                          # Shared utilities
    ├── llm.ts                    # LLM client with retry logic
    ├── constants.ts              # System constants
    └── utils.ts                  # Utility functions
```

## ✅ Validation & Repair Engine

The most critical component — a 3-layer validation system:

### Layer 1: Structural Validation
- Zod schema parsing for all 4 config layers
- Catches: invalid JSON, missing fields, wrong types, invalid enums
- **100% deterministic** — no LLM needed

### Layer 2: Cross-Layer Validation
7 consistency rules:
1. API endpoint entities must have matching DB tables
2. UI component data sources must reference valid API endpoints
3. Auth roles in UI/API must be defined in Auth config
4. DB foreign keys must reference existing tables
5. Navigation routes must match page routes
6. Route guards must reference valid roles
7. Form fields should align with DB columns

### Layer 3: Semantic Validation
Business logic checks:
1. Every table has a primary key
2. Protected routes have route guards
3. CRUD completeness for entities with tables/forms
4. Non-public pages have access rules
5. Enum columns have enumValues defined

### Repair Strategy
```
1. Auto-repair (deterministic, free, instant)
   ├── Add missing ID/primary key columns
   ├── Fix orphan navigation items
   ├── Generate missing route guards
   └── Add default enum values

2. Targeted LLM repair (only if auto-repair insufficient)
   ├── Feed specific errors + current config to LLM
   ├── Fix only the broken layers
   └── Max 3 attempts before graceful failure
```

## 🎯 Evaluation Framework

20 test cases accessible via `POST /api/evaluate`:

### 10 Real Product Prompts
CRM, Project Manager, E-Commerce, Restaurant Booking, LMS, Inventory Management, Social Media Dashboard, HR System, Event Management, Healthcare Appointments

### 10 Edge Cases
Empty prompt, single word, contradictory requirements, vague input, mixed-language, excessive complexity, conflicting roles, tech jargon overload, changing requirements, prompt injection

### Tracked Metrics
| Metric | Description |
|--------|-------------|
| Success Rate | % producing valid config |
| Retries/Request | Average repair attempts |
| Failure Types | Categorized error breakdown |
| Latency | End-to-end compilation time |
| Validation Score | 0-100 quality score |
| Cost/Compile | Token usage × model pricing |

## 💰 Cost vs Quality Tradeoff

| Stage | Model | Why |
|-------|-------|-----|
| Intent Extraction | GPT-4o-mini ($0.15/1M) | Simple extraction task |
| System Design | GPT-4o ($2.50/1M) | Needs architectural reasoning |
| Schema Generation | GPT-4o ($2.50/1M) | Precision critical |
| Repair | GPT-4o ($2.50/1M) | Complex error resolution |

**Estimated cost per compilation**: $0.03–$0.15 depending on complexity and repair cycles.

## 🧩 Runtime Engine

The runtime is a self-contained React application that interprets generated configs:

- **Hash-based routing** — navigates between generated pages
- **Dynamic components** — renders forms, tables, charts, stats from config
- **In-memory data store** — CRUD operations with filtering, sorting, pagination
- **Auth simulation** — login/logout, role switching, route guards
- **Seed data** — pre-populated tables for realistic demos
- **Error boundaries** — graceful handling of malformed configs

## 🔧 Failure Handling

| Scenario | System Response |
|----------|----------------|
| Empty/nonsensical input | Structured error with suggestion |
| Vague prompt | Generates with documented assumptions + ambiguities |
| Conflicting requirements | Resolves with priority rules, documents decision |
| Invalid LLM JSON output | Auto-repair with fallback parsing |
| Schema validation failure | Targeted re-generation of failing layer |
| Cross-layer inconsistency | Refinement stage reconciles conflicts |
| Runtime render failure | Graceful fallback UI with error details |
| API timeout | Exponential backoff retry (max 3) |
| Prompt injection | System prompt isolation, no behavior change |

## 🛠️ Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Validation**: Zod v4
- **LLM**: OpenAI GPT-4o / GPT-4o-mini
- **Styling**: Vanilla CSS (glassmorphic dark theme)
- **Runtime**: React (client-side rendering)

## License

MIT
