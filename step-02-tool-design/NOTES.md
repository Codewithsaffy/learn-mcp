Live MCP URL: https://learn-mcp-step-02.codewithsaffy.workers.dev/mcp

# Step 02: Designing Good Tools Notes

## What I Built
- Upgraded `learn-mcp-step-01` into `learn-mcp-step-02` with Stockroom's account notes toolset backed by Cloudflare Workers KV (`NOTES` binding), so notes persist across Worker isolates.
- Four well-designed tools in `src/index.ts`:
  - `list_notes` (`readOnlyHint: true`) — paginated summary list with optional `category` filter (does not dump full bodies into context).
  - `get_note` (`readOnlyHint: true`) — fetches full note content by `id`, returning a recoverable `isError: true` hint if missing.
  - `create_note` (`readOnlyHint: false`, `destructiveHint: false`) — validates `title`, `body`, and `category` enum (`account`, `follow_up`, `pricing`, `general`) with Zod 4 and returns `structuredContent` + ID.
  - `delete_note` (`readOnlyHint: false`, `destructiveHint: true`) — deletes by `id` with confirmation hints for hosts.
- Added `src/bad-tool-example.ts` and `COMPARISON.md` contrasting a vague, stateful single-tool anti-pattern against the four-tool design.

## How to Run, Test, and Deploy
- Typecheck: `npm run typecheck`
- Test: `npm test` (2/2 passed in Workers runtime via `@cloudflare/vitest-plugin`)
- Create KV namespace (once): `npx wrangler kv namespace create NOTES` and update `id` in `wrangler.jsonc`
- Deploy: `npm run deploy`

## Reflection
- **What I learned:** How tool names, descriptions, Zod 4 schemas, `structuredContent`, and annotations (`readOnlyHint`, `destructiveHint`) control model tool selection and host safety prompts, plus storing shared state in Workers KV.
- **What was hard and how I got past it:** Keeping `list_notes` lightweight with KV metadata and handling `npm` peer dependency resolution with `--legacy-peer-deps`.
- **What I will learn next on my own:** Adding MCP Resources and Prompts in Step 03.
