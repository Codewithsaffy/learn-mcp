# Step 00: Readiness Check Notes

## Tool Versions

| Tool | Version | Status |
| --- | --- | --- |
| `node` | `v26.14.0` | OK (`>= 24.22.1`) |
| `npm` | `11.4.1` | OK |
| `git` | `git version 2.50.1.windows.1` | OK |
| `npx wrangler` | `4.171.0` | OK |

## Seven Readiness Checks

| Check | Passed? | What I read |
| --- | --- | --- |
| 1. Git and GitHub | Yes (forked, cloned; commit, tag `step-00-done`, and push) | Skipped (passed check) |
| 2. The terminal | Yes (all 4 tool versions verified; `$env:STOCKROOM_ENV = "dev"` printed `dev`) | Skipped (passed check) |
| 3. Reading TypeScript | Yes | Skipped (passed check) |
| 4. HTTP, JSON and APIs | Yes | Skipped (passed check) |
| 5. SQL basics | Yes | Skipped (passed check) |
| 6. Keeping secrets safe | Yes (`.dev.vars` in `.gitignore`, `wrangler secret put`, rotate leaked keys) | Skipped (passed check) |
| 7. Working with AI in this project | Yes (Antigravity configured with `AGENTS.md`, `.agents/skills/`, and never-commit rule) | Skipped (passed check) |

## Reflection

- **What I learned:** Set up the `learn-mcp` fork, verified the required Node/Wrangler toolchain, and configured `.agents/skills/` for Antigravity.
- **What was hard and how I got past it:** `git clone` hit an `schannel` TLS error in the sandbox and Node was below `24.22.1`, so I cloned from my own terminal and upgraded Node to `v26.14.0`.
- **What I will learn next on my own:** Building and deploying my first stateless remote MCP server on Cloudflare Workers in Step 01.
