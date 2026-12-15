# glossarist-mcp

MCP server for glossarist terminology data — npm package `glossarist-mcp`.
> **Documentation:** <https://www.glossarist.org/docs/software/glossarist-mcp> — part of the [Glossarist suite](https://www.glossarist.org/docs/software/) (8 products, one concept model).


- **Tools** (read-only): `search_concepts`, `search_concepts_semantic`, `get_concept`, `get_lineage`, `list_editions`, `resolve_citation`, `resolve_entity`, `ask_register`, `list_registers` — the semantic-search, entity-resolution, and grounded-answer tools are served by a live glossarist-server backend; local stdio data backends refuse them honestly
- **Transports**: stdio (`npx glossarist-mcp ./register.gcr` — works locally on any GCR package or datasets directory) and Streamable HTTP (used by glossarist-server's `/mcp` route, wired to its D1/R2 backend)
- **Protocol**: official `@modelcontextprotocol/sdk` (owner-confirmed); our code is the tool layer only

Answers carry concept IRIs and clause citations — the same validated model humans use.
