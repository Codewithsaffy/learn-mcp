import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

/**
 * Deliberately poorly designed tool example for Step 02 comparison.
 * Do NOT register this in production.
 *
 * Problems:
 * 1. Vague name ("do_stuff") gives no clue when to call it.
 * 2. Combines read and write/delete into one tool — hosts cannot auto-approve reads or guard deletes.
 * 3. Missing description, parameter descriptions, enums, and length limits.
 * 4. Missing tool annotations (readOnlyHint, destructiveHint, title).
 * 5. Keeps state in module-level Map, which breaks across Cloudflare Worker isolates.
 */
const inMemoryNotes = new Map<string, string>();

export function registerBadTool(server: McpServer): void {
  server.registerTool(
    "do_stuff",
    {
      inputSchema: {
        action: z.string(),
        key: z.string().optional(),
        val: z.string().optional(),
      },
    },
    async ({ action, key, val }) => {
      if (action === "add" && key && val) {
        inMemoryNotes.set(key, val);
        return { content: [{ type: "text", text: "ok" }] };
      }
      if (action === "del" && key) {
        inMemoryNotes.delete(key);
        return { content: [{ type: "text", text: "ok" }] };
      }
      if (action === "get" && key) {
        return { content: [{ type: "text", text: inMemoryNotes.get(key) ?? "" }] };
      }
      throw new Error("bad action");
    },
  );
}
