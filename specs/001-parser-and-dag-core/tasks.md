# Tasks — 001-parser-and-dag-core

Status: **Not started** (SDD & empty skeleton only). **Não executar nenhuma tarefa nesta sessão.**

- [ ] T01 — Esqueleto de pastas e módulos (lexer, parser, dag, engine, errors) com arquivos vazios/placeholders.
- [ ] T02 — Implementar lexer v1 (tokens: número, referência A1, operadores, parênteses, EOF, erro léxico).
- [ ] T03 — Implementar parser recursivo descendente com precedência e AST discriminada.
- [ ] T04 — Implementar estrutura do DAG (adição/remoção de arestas, nós célula).
- [ ] T05 — Implementar detecção de ciclos diretos e indiretos (eager no set).
- [ ] T06 — Implementar ordenação topológica (Kahn) e recalculo incremental do subgrafo afetado.
- [ ] T07 — Implementar tipos discriminados de erro de célula (#CYCLE!, #DIV/0!, #REF!, #NAME?, #VALUE!).
- [ ] T08 — Implementar camada de transação: set/get com histórico undo/redo.
- [ ] T09 — Testes de propriedade com fast-check: invariantes do DAG (aciclicidade, conexão) e consistência de undo/redo.
- [ ] T10 — Testes de aceitação (AC-1..AC-12) e cenários de borda (seção 7 do spec).
- [ ] T11 — Implementar lexer, parser e Bytecode Compiler/VM (compilação de fórmulas v1 para bytecode e execução por VM de pilha).
- [ ] T12 — Implementar Range Index (índice de intervalos/segmentos particionado por coluna) com ranges como nós de primeira classe e agregações incrementais (SUM, COUNT, MIN, MAX).
- [ ] T13 — Implementar Incremental Lookup Planner (Hash Index e Sorted Index) para VLOOKUP, MATCH e SUMIFS, com escolha automática do índice baseado no predicado.
- [ ] T14 — Implementar Identidade Estável de Linha (RowId) com Order-Statistic Tree (OSST) para mapeamento RowId <-> índice visual da linha em O(log N).
- [ ] T15 — Implementar oráculo diferencial O(N) com fast-check para sequências aleatórias de edições, chaves duplicadas, type mismatches, ciclos, shifts e undo/redo, exigindo equivalência exata de valores e erros.
- [ ] T16 — Implementar benchmarks para medir latência de edição e lookup em cenários de 1M células e ranges de 100k linhas, com objetivo de <5ms p99.