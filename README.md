# CellGraph

Headless, zero-dependency reactive spreadsheet calculation engine built in TypeScript (custom lexer/parser, Bytecode Compiler & Stack-Based VM, DAG, Range Index, Incremental Lookup Planner, topological incremental recalculation, transactional undo/redo).

## Why This Exists

A lightweight, embeddable calculation engine for TypeScript projects that need spreadsheet-like formula evaluation without external runtime dependencies. All logic is self-contained: a hand-rolled lexer/parser, a Bytecode Compiler targeting a stack-based VM, an in‑memory DAG of cell dependencies, a Range Index without edge explosion, and an Incremental Lookup Planner. No network, no DOM, no native modules.

## Core Architecture (1‑7)

1. **Lexer & Parser (v1)** — Custom recursive‑descent parser respecting EBNF grammar; supports numeric literals, cell references (A1‑style multi‑letter columns), `+ - * /`, parentheses, and unary +/-; output feeds the Bytecode Compiler.
2. **Bytecode Compiler & Stack‑Based VM** — Fórmulas compilam para uma sequência de opcodes executados por VM de pilha; proibido avaliador tree‑walking lento sobre AST no caminho quente. O bytecode é reutilizado entre recalculos do mesmo subgrafo.
3. **DAG Dependency Graph** — Directed graph where edge A→B means “A depends on B”. Eager cycle detection (direct and indirect). Errors marked `#CYCLE!` when a cycle is detected and cannot be broken.
4. **Range Index (sem explosão de arestas)** — Ranges (ex: A1:A100000) são nós de primeira classe em um índice de intervalos/segmentos particionado por coluna, evitando criar 100M de arestas quando 1.000+ fórmulas referenciam ranges de 100k linhas. Agregações (SUM, COUNT, MIN, MAX) atualizam incrementalmente em O(log N).
5. **Incremental Lookup Planner** — Para VLOOKUP, MATCH e SUMIFS, o planner inspeciona o predicado e escolhe automaticamente:
   - Hash Index (preservando order de first-match para buscas exatas e buckets para SUMIFS de igualdade).
   - Sorted Index (para predicados de faixa e buscas binárias).
   - Atualização incremental sem reescanear 100k linhas.
6. **Identidade Estável de Linha (RowId)** — Tanto os buckets do Hash Index quanto as entradas do Sorted Index são indexados por um RowId estável (ID interno monotônico), pareado com uma Order‑Statistic Tree (OSST) mapeando RowId ↔ índice visual da linha em O(log N), para que insertRow/deleteRow não quebrem índices.
7. **Transactional Undo/Redo** — History stack of cell mutations; each undo/redo restores/ reapplies state. Property‑based tests (fast‑check) enforce invariants (DAG acyclicity, value consistency, index consistency, oracle differential).

## Planned Milestones (M1‑M5)

| Milestone | Goal |
|-----------|------|
| **M1** | Lexer, Parser e Bytecode Compiler/VM (feature 001) — specs approved, empty skeleton ready for T01. |
| **M2** | Dependency DAG com detecção de ciclos e incremental recalculation. |
| **M3** | Range Index (sem explosão de arestas) + agregações incrementais. |
| **M4** | Incremental Lookup Planner (Hash Index + Sorted Index) + RowId estável + OSST. |
| **M5** | Oráculo diferencial fast-check + benchmarks (< 5ms p99). |

## Tech Stack

- **TypeScript strict mode** (`strict: true` in `tsconfig.json`).
- **Vitest** as test runner.
- **fast‑check** for property‑based testing and oracle differential (devDependency, added later).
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