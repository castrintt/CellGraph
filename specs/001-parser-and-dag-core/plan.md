---
title: "001-parser-and-dag-core technical plan"
feature: "parser-and-dag-core"
status: "SDD / empty skeleton"
---

# Plan — Parser e Core do DAG (Feature 001)

## Objetivo

Especificar o esqueleto e as etapas atômicas para entregar a feature 001 (parser v1 + Bytecode Compiler/VM + DAG de dependências + Range Index + Incremental Lookup Planner + Oráculo Diferencial), sem escrever código de implementação nesta fase.

## Visão geral da solução (planejada, sem código)

- Módulo `lexer`: tokeniza fórmulas v1 (números, referências A1, operadores, parênteses, espaços, EOF).
- Módulo `parser`: descendente recursivo produzindo AST com tipos discriminados (Literal, CellRef, RangeRef, BinaryOp, UnaryOp, LookupCall).
- Módulo `bytecode`: Bytecode Compiler que transforma AST em sequência de opcodes; Stack-Based VM que executa o bytecode (proibido avaliador tree-walking lento sobre AST no caminho quente).
- Módulo `dag`: grafo de dependências célula → precedentes, ordenação topológica (Kahn), detecção de ciclos e recuperação.
- Módulo `range-index`: índice de intervalos/segmentos particionado por coluna; ranges como nós de primeira classe; agregações incrementais SUM, COUNT, MIN, MAX em O(log N).
- Módulo `lookup`: Incremental Lookup Planner para VLOOKUP, MATCH e SUMIFS; Hash Index (busca exata, first-match order, buckets para SUMIFS de igualdade) e Sorted Index (predicados de faixa e buscas binárias).
- Módulo `row-id`: RowId estável (ID interno monotônico) + Order-Statistic Tree (OSST) mapeando RowId <-> índice visual da linha em O(log N).
- Módulo `engine`: coordenador de transações set/get/undo/redo e recalculo incremental do subgrafo afetado.
- Módulo `errors`: tipos discriminados #CYCLE!, #DIV/0!, #REF!, #NAME?, #VALUE!.
- Módulo `oracle` (test-only): oráculo diferencial ingênuo O(N) com recálculo completo + linear scan usando fast-check.

## Prioridade das sessões

### Primeiras ~8 horas (Core)

1. Lexer, Parser e Bytecode Compiler/VM.
2. Dependency DAG com detecção de ciclos e recuperação.
3. Range/Interval Index + agregações incrementais (SUM, COUNT, MIN, MAX).
4. Lookup Planner incremental (VLOOKUP, MATCH, SUMIFS) com Hash Index e Sorted Index indexados por RowId estável + Order-Statistic Tree.
5. Oráculo diferencial O(N) + fuzzing com fast-check + benchmarks (< 5ms p99).

### Sessões posteriores

- Edições estruturais completas: insertRow, deleteRow, insertCol, deleteCol com reescrita de referências e #REF!.
- Multi-sheet.
- Arestas dinâmicas: INDIRECT/OFFSET.
- Undo/redo transacional completo.

## Restrições

- Zero dependências de runtime no core.
- TypeScript strict mode.
- Nenhum recalculo de planilha inteira; apenas subgrafo afetado em ordem topológica.
- Escala: 1.000.000 de células populadas e ranges de 100.000 linhas; edições e lookups < 5ms (p99); memória limitada.
- Nenhum código de implementação nesta fase (apenas specs + esqueleto).
- Testes de propriedade obrigatórios com fast-check (invariantes do DAG, consistência de undo/redo, equivalência exata contra o oráculo O(N)).

## Marco de entrega

- Specs aprovadas (spec.md, plan.md, tasks.md).
- Skeleton vazio em src/ (index.ts placeholder) e tests/ (smoke.test.ts).
- typecheck e testes de smoke passando.

## Não-escopo desta feature

- Persistência/serialização, UI, multi-sheet, arestas dinâmicas (INDIRECT/OFFSET), edições estruturais completas (ficam para sessões posteriores), recálculo completo de planilha.