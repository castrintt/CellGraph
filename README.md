# CellGraph

Headless, zero-dependency reactive spreadsheet calculation engine built in TypeScript (custom lexer/parser, DAG, topological incremental recalculation, transactional undo/redo).

## Why This Exists

A lightweight, embeddable calculation engine for TypeScript projects that need spreadsheet-like formula evaluation without external runtime dependencies. All logic is self-contained: a hand-rolled lexer/parser, an in‑memory DAG of cell dependencies, and topological incremental recalculation. No network, no DOM, no native modules.

## Core Architecture (1‑4)

1. **Lexer & Parser (v1)** — Custom recursive‑descent parser respecting EBNF grammar; supports numeric literals, cell references (A1‑style multi‑letter columns), `+ - * /`, parentheses, and unary +/-.
2. **DAG Dependency Graph** — Directed graph where edge A→B means “A depends on B”. Eager cycle detection (direct and indirect). Errors marked `#CYCLE!` when a cycle is detected and cannot be broken.
3. **Incremental Topological Recalculation** — On any mutation, only the sub‑graph affected by the changed cell is recomputed, using Kahn’s algorithm (BFS on in‑degree) to guarantee correct evaluation order. Full‑sheet recompute is **forbidden**.
4. **Transactional Undo/Redo** — History stack of cell mutations; each undo/redo restores/ reapplies state. Property‑based tests (fast‑check) enforce invariants (DAG acyclicity, value consistency).

## Planned Milestones (M1‑M4)

| Milestone | Goal |
|-----------|------|
| **M1** | Parser v1 + DAG core (feature 001) — specs approved, empty skeleton ready for T01. |
| **M2** | Incremental recalculation engine; only affected sub‑graph recomputed. |
| **M3** | Undo/redo + property‑based invariants (fast‑check) for DAG consistency. |
| **M4** | Cell‑error types (#CYCLE!, #DIV/0!, #NAME?, #VALUE!) + full acceptance suite (AC‑1..AC‑12). |

## Tech Stack

- **TypeScript strict mode** (`strict: true` in `tsconfig.json`).
- **Vitest** as test runner.
- **fast‑check** for property‑based testing (devDependency, added later).
- **MIT license**.

## Status

**SDD / empty skeleton** — ready for Task 01 (T01). No implementation code has been written yet. All that exists is documentation SDD, skeleton files (`src/index.ts`, `tests/smoke.test.ts`) and the configuration files (`tsconfig.json`, `vitest.config.ts`, `.gitignore`).

## SDD Documents

- **Constitution**: `.specify/memory/constitution.md`
- **Spec**: `specs/001-parser-and-dag-core/spec.md`
- **Plan**: `specs/001-parser-and-dag-core/plan.md`
- **Tasks**: `specs/001-parser-and-dag-core/tasks.md`

## Scripts

```bash
npm run build      # Compile TypeScript
npm test           # Run Vitest suite
npm run typecheck  # Type‑check without emitting
npm run lint       # Lint placeholder
```