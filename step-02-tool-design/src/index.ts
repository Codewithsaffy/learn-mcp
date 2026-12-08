import { env } from "cloudflare:workers";
import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

const NoteCategory = z.enum(["account", "follow_up", "pricing", "general"]);
type NoteCategory = z.infer<typeof NoteCategory>;

interface NoteRecord {
  id: string;
  title: string;
  category: NoteCategory;
  body: string;
  createdAt: string;
  updatedAt: string;
}

interface NoteMetadata {
  title: string;
  category: NoteCategory;
  updatedAt: string;
}

const NOTE_PREFIX = "note:";

function noteKey(id: string): string {
  return `${NOTE_PREFIX}${id}`;
}

/**
 * Builds a fresh stateless McpServer instance for a single incoming request.
 * All notes are persisted in Workers KV (`env.NOTES`), never in module memory.
 */
function createServer(): McpServer {
  const server = new McpServer({
    name: "learn-mcp-step-02",
    version: "0.1.0",
  });

  server.registerTool(
    "list_notes",
    {
      description:
        "List account note summaries (id, title, category, updatedAt) stored in Stockroom. Supports optional category filtering and cursor pagination. Does NOT return full note body text — call get_note with a note ID to read the full content.",
      inputSchema: {
        category: NoteCategory.optional().describe(
          "Optional category filter ('account', 'follow_up', 'pricing', or 'general'). Omit to list all categories.",
        ),
        limit: z
          .number()
          .int()
          .min(1)
          .max(50)
          .default(20)
          .describe("Maximum number of note summaries to return (1 to 50)."),
        cursor: z
          .string()
          .min(1)
          .optional()
          .describe("Pagination cursor returned by a previous list_notes call."),
      },
      annotations: {
        title: "List Account Notes",
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ category, limit, cursor }) => {
      const listed = await env.NOTES.list<NoteMetadata>({
        prefix: NOTE_PREFIX,
        limit,
        cursor,
      });

      const notes = listed.keys
        .map((key) => {
          const id = key.name.slice(NOTE_PREFIX.length);
          const meta = key.metadata;
          return {
            id,
            title: meta?.title ?? "(untitled)",
            category: meta?.category ?? "general",
            updatedAt: meta?.updatedAt ?? "",
          };
        })
        .filter((note) => (category ? note.category === category : true));

      const nextCursor = listed.list_complete ? undefined : listed.cursor;
      const lines = notes.map(
        (n) => `- ${n.id} | [${n.category}] ${n.title} (${n.updatedAt})`,
      );
      const summary =
        notes.length === 0
          ? "No notes found."
          : `Found ${notes.length} note(s)${category ? ` in '${category}'` : ""}${nextCursor ? " (more available via cursor)" : ""}:\n${lines.join("\n")}`;

      return {
        content: [{ type: "text", text: summary }],
        structuredContent: {
          notes,
          count: notes.length,
          ...(nextCursor ? { nextCursor } : {}),
        },
      };
    },
  );

  server.registerTool(
    "get_note",
    {
      description:
        "Fetch the full text and metadata of a single account note by its ID. Does NOT list all notes — call list_notes first if you do not have the note ID.",
      inputSchema: {
        id: z
          .string()
          .trim()
          .min(1, "Note ID is required.")
          .max(64)
          .describe("The unique note ID (for example, 'note_a1b2c3d4')."),
      },
      annotations: {
        title: "Get Account Note",
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ id }) => {
      const raw = await env.NOTES.get<NoteRecord>(noteKey(id), "json");
      if (!raw) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `Note '${id}' was not found. Call list_notes to see available note IDs.`,
            },
          ],
        };
      }

      return {
        content: [
          {
            type: "text",
            text: `[${raw.category}] ${raw.title} (${raw.id})\n\n${raw.body}`,
          },
        ],
        structuredContent: { note: raw },
      };
    },
  );

  server.registerTool(
    "create_note",
    {
      description:
        "Create and save a new Stockroom sales account note in Workers KV. Returns the created note with its generated ID. Use this when the user wants to record a customer call, follow-up, or pricing note.",
      inputSchema: {
        title: z
          .string()
          .trim()
          .min(1, "Title must not be empty.")
          .max(120, "Title must be 120 characters or fewer.")
          .describe("Short descriptive title (e.g. 'Karachi Foods price list')."),
        body: z
          .string()
          .trim()
          .min(1, "Body must not be empty.")
          .max(4000, "Body must be 4000 characters or fewer.")
          .describe("Full note details (who was contacted, key requests, dates)."),
        category: NoteCategory.default("account").describe(
          "Note category: 'account', 'follow_up', 'pricing', or 'general'. Defaults to 'account'.",
        ),
      },
      annotations: {
        title: "Create Account Note",
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    async ({ title, body, category }) => {
      const id = `note_${crypto.randomUUID().slice(0, 8)}`;
      const now = new Date().toISOString();

      const record: NoteRecord = {
        id,
        title,
        category,
        body,
        createdAt: now,
        updatedAt: now,
      };

      const metadata: NoteMetadata = {
        title,
        category,
        updatedAt: now,
      };

      await env.NOTES.put(noteKey(id), JSON.stringify(record), { metadata });

      return {
        content: [
          {
            type: "text",
            text: `Created note '${title}' with ID ${id} in category '${category}'.`,
          },
        ],
        structuredContent: { note: record },
      };
    },
  );

  server.registerTool(
    "delete_note",
    {
      description:
        "Permanently delete an account note by its ID. This action cannot be undone. Does NOT accept a title — call list_notes first if you need to look up the note ID.",
      inputSchema: {
        id: z
          .string()
          .trim()
          .min(1, "Note ID is required.")
          .max(64)
          .describe("The unique note ID to delete (for example, 'note_a1b2c3d4')."),
      },
      annotations: {
        title: "Delete Account Note",
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
      },
    },
    async ({ id }) => {
      const existing = await env.NOTES.get<NoteRecord>(noteKey(id), "json");
      if (!existing) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `Cannot delete: note '${id}' was not found. Call list_notes to check valid note IDs.`,
            },
          ],
        };
      }

      await env.NOTES.delete(noteKey(id));

      return {
        content: [
          {
            type: "text",
            text: `Deleted note '${existing.title}' (${id}).`,
          },
        ],
        structuredContent: {
          deleted: true,
          id,
          title: existing.title,
        },
      };
    },
  );

  return server;
}

const mcpHandler = createMcpHandler(createServer);

export default {
  async fetch(
    request: Request,
    envArg: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/mcp") {
      return mcpHandler(request, envArg, ctx);
    }

    if (url.pathname === "/") {
      return new Response("learn-mcp-step-02 is running. Connect at /mcp", {
        status: 200,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }

    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
