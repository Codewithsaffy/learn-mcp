# Good vs. Bad MCP Tool Design (Step 02 Comparison)

This compares the well-designed notes toolset in `src/index.ts` against the deliberately poor example in `src/bad-tool-example.ts`.

| Aspect | Bad Design (`src/bad-tool-example.ts`) | Good Design (`src/index.ts`) | Why the Good Version Wins |
| --- | --- | --- | --- |
| **Tool granularity & naming** | Single `do_stuff` tool mixing read, create, and delete. | Four clear tools: `list_notes`, `get_note`, `create_note`, `delete_note`. | Models search tool names/descriptions; splitting read vs. write lets hosts auto-approve reads and prompt before deletes. |
| **Descriptions** | No tool or parameter descriptions. | Explains what each tool does, what it returns, and when to use sibling tools. | The model never reads TypeScript code — descriptions are the entire UI contract. |
| **Schemas** | Loose `z.string()` for `action`, `key`, `val`. | Zod 4 constraints: `z.enum(...)` categories, `.min()`/`.max()`, `.int()`, `.default()`, and `.describe()` on every field. | Invalid calls fail early with clear schema guidance instead of guessing `"add"` vs `"create"`. |
| **Annotations** | None (host assumes worst case for every call). | `title`, `readOnlyHint`, `destructiveHint`, and `idempotentHint` set on every tool. | Claude and ChatGPT can show safe confirmation dialogs for `delete_note` while allowing `list_notes` / `get_note` smoothly. |
| **Outputs & errors** | Returns `"ok"` or empty string; throws raw `Error("bad action")`. | Returns human-readable text + `structuredContent` with IDs; returns `isError: true` with a next-step hint (`"Call list_notes..."`). | The model gets IDs for follow-up calls and can recover from missing notes without crashing. |
| **State** | Module-level `Map` in Worker memory. | Persisted in Cloudflare Workers KV (`env.NOTES`). | Cloudflare runs multiple Worker isolates; in-memory `Map` loses notes between requests. |
