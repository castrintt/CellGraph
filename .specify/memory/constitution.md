# Memory Constitution — CellGraph Tests

- **100% headless** — engine roda sem DOM, navegador ou qualquer ambiente gráfico; zero dependências de runtime (sem libs externas de parsing ou grafos).
- **TypeScript strict mode** (`strict: true`). Tipos discriminados para nós da AST e erros de célula (#CYCLE!, #DIV/0!, #NAME?, #VALUE!).
- **Proibição de recálculo completo da planilha** — toda mutação recalcula estritamente o subgrafo afetado, em ordem topológica.
- **Testes obrigatórios de propriedade** (property-based testing com fast-check) garantindo invariantes do DAG (aciclicidade, fechamento de precedentes) e consistência de undo/redo.
- Todas as especificações vivem em `specs/` e `.specify/memory/`; implementação só inicia após aprovação do spec/plano e criação das tasks.