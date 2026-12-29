# Tasks — 001-parser-and-dag-core

Status: **Not started** (SDD & empty skeleton only). **Não executar nenhuma tarefa nesta sessão.**

- [ ] T01 — Esqueleto de pastas e módulos (lexer, parser, dag, engine, errors) com arquivos vazios/placeholders.
- [ ] T02 — Implementar lexer v1 (tokens: número, referência A1, operadores, parênteses, EOF, erro léxico).
- [ ] T03 — Implementar parser recursivo descendente com precedência e AST discriminada.
- [ ] T04 — Implementar estrutura do DAG (adição/remoção de arestas, nós célula).
- [ ] T05 — Implementar detecção de ciclos diretos e indiretos (eager no set).
- [ ] T06 — Implementar ordenação topológica (Kahn) e recalculo incremental do subgrafo afetado.
- [ ] T07 — Implementar tipos discriminados de erro de célula (#CYCLE!, #DIV/0!, #NAME?, #VALUE!).
- [ ] T08 — Implementar camada de transação: set/get com histórico undo/redo.
- [ ] T09 — Testes de propriedade com fast-check: invariantes do DAG (aciclicidade, conexão) e consistência de undo/redo.
- [ ] T10 — Testes de aceitação (AC-1..AC-12) e cenários de borda (seção 7 do spec).