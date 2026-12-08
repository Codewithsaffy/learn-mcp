Live MCP URL: https://learn-mcp-step-01.codewithsaffy.workers.dev/mcp

# Step 01: Hello World MCP Server Notes

## What I Built
- A stateless remote MCP server on Cloudflare Workers (`learn-mcp-step-01`) exposing `/mcp` via `createMcpHandler` (`agents/mcp/server`) and `@modelcontextprotocol/server` v2.
- Two tools validated with Zod 4: `greet` (returns a greeting for a required `name`) and `get_time` (returns current time for an optional IANA `timezone`, with a recoverable error on invalid timezones).
- Verified statelessness with `@cloudflare/vitest-plugin` by sending 20 concurrent `greet` calls.

## How to Run, Test, and Deploy
- Install: `npm install --legacy-peer-deps`
- Typecheck: `npm run typecheck`
- Test: `npm test`
- Local dev: `npm run dev` (serves `http://localhost:8787/mcp`)
- Deploy: `npx wrangler login` then `npm run deploy`

## Reflection
- **What I learned:** How to build a stateless remote MCP server with AI (`createMcpHandler` + Zod 4), test it in MCP Inspector, and deploy it to Cloudflare Workers (`workers.dev`) for Claude and ChatGPT.
- **What was hard and how I got past it:** Setting up MCP Inspector with Streamable HTTP (switching from `stdio`), registering the `workers.dev` subdomain, and waiting for DNS propagation before testing.
- **What I will learn next on my own:** Designing better MCP tools with annotations, recoverable errors, and Workers KV storage in Step 02.
