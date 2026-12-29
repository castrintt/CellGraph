---
title: "001-parser-and-dag-core technical plan"
feature: "parser-and-dag-core"
status: "SDD / empty skeleton"
---

# Plan — Parser e Core do DAG (Feature 001)

## Objetivo

Especificar o esqueleto e as etapas atômicas para entregar a feature 001 (parser v1 + DAG de dependências com recalculo incremental), sem escrever código de implementação nesta fase.

## Visão geral da solução (planejada, sem código)

- Módulo `lexer`: tokeniza fórmulas v1 (números, referências A1, operadores, parênteses, espaços, EOF).
- Módulo `parser`: descendente recursivo produzindo AST com tipos discriminados (Literal, CellRef, BinaryOp, UnaryOp).
- Módulo `dag`: grafo de dependências célula → precedentes, ordenação topológica (Kahn), detecção de ciclos.
- Módulo `engine`: coordenador de transações set/get/undo/redo e recalculo incremental do subgrafo afetado.
- Módulo `errors`: tipos discriminados #CYCLE!, #DIV/0!, #NAME?, #VALUE!.
- Testes: vitest + fast-check (property-based) para invariantes do DAG e consistência undo/redo.

## Restrições

- Zero dependências de runtime.
- TypeScript strict mode.
- Nenhum recalculo de planilha inteira; apenas subgrafo afetado em ordem topológica.
- Nenhum código de implementação nesta fase (apenas specs + esqueleto).

## Marco de entrega

- Specs aprovadas (spec.md, plan.md, tasks.md).
- Skeleton vazio em src/ (index.ts placeholder) e tests/ (smoke.test.ts).
- typecheck e testes de smoke passando.

## Não-escopo desta feature

- Funções de planilha, persistência, UI, recalculo completo de planilha.