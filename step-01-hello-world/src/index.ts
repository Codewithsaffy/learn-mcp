import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

const GreetInputSchema = {
  name: z
    .string()
    .trim()
    .min(1, "Name must not be empty.")
    .describe("The person's name to greet."),
};

const GetTimeInputSchema = {
  timezone: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe(
      "Optional IANA timezone name (for example, 'Asia/Karachi' or 'America/New_York'). Defaults to UTC.",
    ),
};

/**
 * Builds a fresh stateless McpServer instance for a single incoming request.
 */
function createServer(): McpServer {
  const server = new McpServer({
    name: "learn-mcp-step-01",
    version: "0.1.0",
  });

  server.registerTool(
    "greet",
    {
      description:
        "Greet a person by name. Use this when the user asks to say hello or greet someone.",
      inputSchema: GreetInputSchema,
    },
    async ({ name }) => ({
      content: [
        {
          type: "text",
          text: `Hello, ${name}! Welcome to Stockroom's MCP server.`,
        },
      ],
    }),
  );

  server.registerTool(
    "get_time",
    {
      description:
        "Return the current date and time, optionally formatted for a specific IANA timezone (such as 'Asia/Karachi' or 'UTC'). Use this when the user asks what time or date it is.",
      inputSchema: GetTimeInputSchema,
    },
    async ({ timezone }) => {
      const tz = timezone ?? "UTC";
      try {
        const formatted = new Intl.DateTimeFormat("en-US", {
          timeZone: tz,
          dateStyle: "full",
          timeStyle: "long",
        }).format(new Date());

        return {
          content: [
            {
              type: "text",
              text: `Current time in ${tz}: ${formatted}`,
            },
          ],
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `Invalid IANA timezone "${tz}". Try a valid identifier like "UTC", "Asia/Karachi", or "Europe/London".`,
            },
          ],
        };
      }
    },
  );

  return server;
}

// Stateless handler created once at module level; createServer runs per request.
const mcpHandler = createMcpHandler(createServer);

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/mcp") {
      return mcpHandler(request, env, ctx);
    }

    if (url.pathname === "/") {
      return new Response("learn-mcp-step-01 is running. Connect at /mcp", {
        status: 200,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }

    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
