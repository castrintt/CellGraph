---
title: "001-parser-and-dag-core feature spec"
feature: "parser-and-dag-core"
status: "SDD / empty skeleton"
---

# Spec — Parser e Core do DAG (Feature 001)

## 1. Visão geral

Implementar o núcleo da engine de planilha headless CellGraph:
- Lexer/parser custom (zero dependências externas) para fórmulas v1.
- Grafo de dependências (DAG) de células com detecção de ciclos diretos e indiretos.
- Bytecode Compiler e Stack-Based VM (compilação de fórmulas para bytecode executado por VM de pilha; proibido avaliador tree-walking lento sobre AST no caminho quente).
- Range Index (sem explosão de arestas) para ranges e agregações incrementais.
- Incremental Lookup Planner para VLOOKUP, MATCH e SUMIFS.
- Recalculo incremental estritamente do subgrafo afetado, em ordem topológica.
- Erros tipados de célula: #CYCLE!, #DIV/0!, #REF!, #NAME?, #VALUE!.

## 2. Escopo da feature 001

Inclui:
- Análise léxica e sintática de fórmulas v1 conforme seção 3.
- Representação da AST com tipos discriminados.
- Compilação de fórmulas v1 para bytecode (Bytecode Compiler) e execução por Stack-Based VM.
- Estrutura do DAG de dependências célula → células dependentes (com detecção de ciclos).
- Recuperação quando o ciclo é quebrado (edição remove aresta do ciclo).
- Range Index (índice de intervalos/segmentos particionado por coluna) com ranges (ex: A1:A100000) como nós de primeira classe; agregações (SUM, COUNT, MIN, MAX) atualizam incrementalmente em O(log N).
- Incremental Lookup Planner (Hash Index e Sorted Index) para VLOOKUP, MATCH e SUMIFS.
- Identidade Estável de Linha (RowId) com Order-Statistic Tree (OSST) para mapeamento RowId <-> índice visual da linha.
- API mínima de transação: set(cell, formula) / get(cell) / undo / redo (assinaturas apenas; sem implementação).
- Erros de célula tipados.

Não inclui (features futuras):
- Funções de planilha completas (além de SUM, COUNT, MIN, MAX e as lookups listadas).
- Persistência/serialização.
- UI ou qualquer dependência de DOM/browser.
- Edições estruturais completas (insertRow/deleteRow/insertCol/deleteCol com reescrita de referências e #REF!).
- Multi-sheet.
- Arestas dinâmicas (INDIRECT/OFFSET).
- Recálculo de planilha inteira (proibido pela constituição).

## 3. Gramática formal (EBNF) — fórmulas v1

<Formula> ::= <Expression>
<Expression> ::= <Term> { ("+" | "-") <Term> }
<Term> ::= <Factor> { ("*" | "/") <Factor> }
<Factor> ::= <NumberLiteral> | <CellReference> | "(" <Expression> ")" | ("+" | "-") <Factor>
<NumberLiteral> ::= <Digit> { <Digit> } [ "." <Digit> { <Digit> } ]
<CellReference> ::= <ColumnLetter> { <ColumnLetter> } <RowNumber>
<ColumnLetter> ::= "A" | "B" | ... | "Z"
<RowNumber> ::= <Digit> { <Digit> }
<Digit> ::= "0" | ... | "9"

Precedência (maior para menor):
1. Parênteses e operadores unários + -
2. * e /
3. + e - (binários)
Associatividade: esquerda para esquerda para binários.

Espaços em branco são ignorados entre tokens.

## 4. Estrutura do DAG de dependências

### 4.1 Nós e arestas
- Cada célula é um nó identificado por coordenada (coluna, linha).
- Aresta direcionada A → B significa: A depende de B (B é precedente de A; alterar B invalida A).

### 4.2 Representação interna de coordenadas (decisão arquitetural)
- Coordenada armazenada como par (coluna: number base-0, linha: number base-0) internamente.
- Entrada/saída em notação A1 (ex: "A1", "AA100").

### 4.3 Ordenação topológica
- Estratégia: algoritmo de Kahn (BFS por graus de entrada) para recalculo incremental.
- Em alternativa DFS com pós-ordem pode ser usada para detecção de ciclo; decisão a travar antes do /speckit.plan.

### 4.4 Detecção de ciclos
- Ciclo direto: A1 referência a si mesmo (A1 → A1).
- Ciclo indireto: cadeia A1 → B1 → C1 → A1.
- Detecção em tempo de inserção de aresta (antes de adicionar aresta depende→precedente).
- Quando ciclo detectado, a fórmula envolvida recebe erro #CYCLE! e a aresta não é criada (ou é criada mas marcação de ciclo impede recalculo — decisão arquitetural).

### 4.5 Recuperação quando o ciclo é quebrado
- Remoção/edição de fórmula que rompe o ciclo deve restaurar a consistência do DAG: os nós previamente em erro #CYCLE! são reavaliados no próximo recalculo do subgrafo afetado.
- Invariante: após qualquer mutação bem-sucedida, o DAG é acíclico.

## 5. Bytecode Compiler & Stack-Based VM

- Pipeline de compilação: lexer → parser (EBNF da seção 3) → AST → bytecode.
- Formato de bytecode: sequência de opcodes (por exemplo: push literal, push referência de célula, push range, binary ops `+ - * /`, unary `+ -`, control flow/branch para condicionais quando suportado) executada sobre uma stack.
- A VM de bytecode opera em ordem topológica dos operandos; não executa walk sobre a AST no caminho quente (proibição: avaliador tree-walking lento sobre AST).
- O bytecode de uma fórmula v1 é reutilizado entre recalculos do mesmo subgrafo; o recalculo incremental reavalia apenas os operandos afetados, nunca a fórmula inteira quando possível.
- Erros de avaliação (divisão por zero, referência inexistente, tipos inválidos) produzem valores de célula de tipo erro (#DIV/0!, #REF!, #NAME?, #VALUE!), que propagam normalmente pelo DAG.

## 6. Estrutura do Range Index (sem explosão de arestas)

- Ranges (ex: A1:A100000) são nós de primeira classe, representados como intervalos `[início, fim]` sobre linhas da coluna.
- Índice de intervalos/segmentos particionado por coluna; não é criado nenhum nó/aresta por linha individual dentro de um range.
- Evitar a criação de 100M de arestas quando 1.000+ fórmulas referenciam ranges de 100k linhas.
- Agregações (SUM, COUNT, MIN, MAX) atualizam incrementalmente em O(log N) quando os operandos do agregado mudam.

## 7. Incremental Lookup Planner

- Para VLOOKUP, MATCH e SUMIFS o planner inspeciona o predicado:
  - busca exata → Hash Index (preservando ordem de first-match para buscas exatas e buckets para SUMIFS de igualdade);
  - comparações de faixa (>, >=, <, <=) ou buscas aproximadas/binárias → Sorted Index.
- Identidade Estável de Linha (RowId): tanto os buckets do Hash Index quanto as entradas do Sorted Index são indexados por um RowId estável (ID interno monotônico), pareado com uma Order-Statistic Tree (OSST) mapeando RowId <-> índice visual da linha em O(log N).
- Atualização incremental sob edições sem reescanear 100k linhas.

## 8. Escala e Latência

- Suportar 1.000.000 de células populadas e ranges de 100.000 linhas.
- Edições e lookups propagando em < 5ms (p99).
- Memória limitada e zero recálculo completo da planilha.

## 9. Oráculo Diferencial

- Sequências aleatórias de edições, chaves duplicadas, type mismatches, ciclos, shifts estruturais e undo/redo comparando o kernel indexado contra um oráculo ingênuo O(N) (recálculo completo + linear scan).
- Exigir equivalência exata de valores e erros (#CYCLE!, #DIV/0!, #REF!, #VALUE!, #NAME?) a cada mutação.

## 10. Erros de célula (tipos discriminados)

- #CYCLE! — referência circular direta ou indireta.
- #DIV/0! — divisão por zero.
- #REF! — referência para linha fora do intervalo suportado.
- #NAME? — referência de célula ou identificador desconhecido/inválido.
- #VALUE! — tipo de operando inválido para o operador.

## 11. Critérios de aceitação mensuráveis

| ID | Critério | Mensurável |
|----|----------|------------|
| AC-1 | Parser aceita literais numéricos inteiros e decimais | "3.14" → 3.14 |
| AC-2 | Parser aceita referências A1 simples e multi-letra (coluna AA, AAA) | "AA100" válido |
| AC-3 | Precedência respeitada: 1 + 2 * 3 = 7; (1 + 2) * 3 = 9 | avaliação estática |
| AC-4 | Operadores unários + e - funcionam | "-5" = -5; "+3" = 3 |
| AC-5 | Espaços em branco ignorados | "1 + 2" == "1+2" |
| AC-6 | Ciclo direto detectado | set(A1, "=A1+1") → #CYCLE! |
| AC-7 | Ciclo indireto detectado | A1="=B1+1", B1="=C1+1", C1="=A1+1" → #CYCLE! em todos |
| AC-8 | Quebra de ciclo recupera consistência | edição de C1 remove ciclo → células reavaliadas sem #CYCLE! |
| AC-9 | Recalculo só do subgrafo afetado | alterar A1 não recalcula células não conectadas no DAG |
| AC-10 | Ordem topológica respeitada | precedentes calculados antes de dependentes |
| AC-11 | Undo restaena estado anterior; redo re-aplica | consistência de undo/redo verificada por testes de propriedade |
| AC-12 | Zero dependências de runtime | package.json sem dependencies |
| AC-13 | Fórmulas v1 compilam para bytecode e executam via VM de pilha | sem avaliar AST como hot path |
| AC-14 | Ranges de 100k linhas não geram 100M de arestas | índice de intervalos/particionado por coluna |
| AC-15 | Planner escolhe Hash Index para busca exata e SUMIFS igualdade; Sorted Index para comparações de faixa | primeira-match order e O(log N) lookups |
| AC-16 | RowId estável mantém íntegros após edições estruturais | OSST mapeia RowId <-> índice visual em O(log N) |
| AC-17 | Latência de edição/lookup < 5ms (p99) com 1M células | benchmarks medidos |
| AC-18 | Oráculo differential com fast-check exige equivalência exata de valores e erros a cada mutação | sequências aleatórias (edições, duplicatas, type mismatches, ciclos, shifts, undo/redo) |

## 12. Cenários de borda

- Fórmula vazia → erro de sintaxe.
- Referência a coluna inválida (ex: "1A") → erro léxico.
- Número com múltiplos pontos decimais ("1.2.3") → erro léxico.
- Divisão por zero em tempo de avaliação → #DIV/0!.
- Referência a linha fora do intervalo suportado → #REF!.
- Referência a célula não declarada no contexto atual → #NAME? (decisão: células são criadas implicitamente ao serem referenciadas? ou #NAME?! Decisão arquitetural a travar).
- Parênteses desbalanceados → erro de sintaxe.
- Ciclo que envolve a própria célula sendo editada.
- Range excedendo o suporte (ex: A1:A2000000 com limite de 1.000.000 de células) → #REF! ou tratamento de erro definido.
- Undo/redo além dos limites (pilha vazia) → no-op.
- Recalculo após edição que desconecta subgrafo (nós órfãos mantêm último valor válido).

## 13. Decisões arquiteturais a travar antes do /speckit.plan

1. Representação interna de coordenadas: par (coluna base-0, linha base-0) vs índice linear único.
2. Estratégia de ordenação topológica: Kahn (BFS, graus de entrada) vs DFS com pós-ordem.
3. Estratégia de detecção de ciclo: detecção eager no momento de set() (grafo sempre acíclico) vs lazy (permitir aresta, marcar ciclo, detectar no recalculo).
4. Tratamento de células referenciadas mas nunca definidas: tratado como #NAME? ou como célula vazia (valor 0/vazio)? Decidir.
5. Modelo de transação: set() atômico por célula vs lote de múltiplas células em uma transação.
6. Armazenamento de fórmulas: texto original vs AST compilada; cache de AST.
7. Estrutura do erro de célula: tipo discriminado com mensagens parametrizadas.
8. Representação do Range Index: intervalo fechado [início, fim] por coluna vs segmentos particionados; decisão sobre granularidade.
9. Representação do Bytecode: conjunto de opcodes determinístico (padrão de opcodes fixo) vs opcode livre; definição da pilha e do PC.
10. Estratégia do Lookup Planner: heurística de seleção entre Hash Index e Sorted Index (ex: comparador de custo) e tratamento de multi-critério.
11. RowId: gerador de IDs monotônicos internos; OSST para mapeamento visual; definição da linha "virtual" sem célula.