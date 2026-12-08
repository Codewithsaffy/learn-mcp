/// <reference path="../node_modules/@cloudflare/vitest-plugin/types/cloudflare-test.d.ts" />
import { SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";

interface JsonRpcResponse {
  jsonrpc: string;
  id: number | string | null;
  result?: {
    tools?: Array<{
      name: string;
      description?: string;
      annotations?: {
        title?: string;
        readOnlyHint?: boolean;
        destructiveHint?: boolean;
      };
    }>;
    content?: Array<{ type: string; text?: string }>;
    structuredContent?: Record<string, unknown>;
    isError?: boolean;
  };
  error?: { code: number; message: string };
}

async function callMcp(body: Record<string, unknown>): Promise<JsonRpcResponse> {
  const response = await SELF.fetch("https://example.com/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify(body),
  });

  expect(response.status).toBe(200);
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("text/event-stream")) {
    const text = await response.text();
    const dataLine = text
      .split("\n")
      .find((line: string) => line.startsWith("data: "));
    if (!dataLine) {
      throw new Error(`No SSE data line in response: ${text}`);
    }
    return JSON.parse(dataLine.slice("data: ".length)) as JsonRpcResponse;
  }

  return (await response.json()) as JsonRpcResponse;
}

describe("learn-mcp-step-02 notes MCP server", () => {
  it("lists all four notes tools with required annotations", async () => {
    const res = await callMcp({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
      params: {},
    });

    const tools = res.result?.tools ?? [];
    const byName = new Map(tools.map((t) => [t.name, t]));

    expect([...byName.keys()].sort()).toEqual([
      "create_note",
      "delete_note",
      "get_note",
      "list_notes",
    ]);

    expect(byName.get("list_notes")?.annotations?.readOnlyHint).toBe(true);
    expect(byName.get("get_note")?.annotations?.readOnlyHint).toBe(true);
    expect(byName.get("create_note")?.annotations?.readOnlyHint).toBe(false);
    expect(byName.get("delete_note")?.annotations?.destructiveHint).toBe(true);
  });

  it("creates, lists, gets, and deletes a note in Workers KV", async () => {
    const created = await callMcp({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: {
        name: "create_note",
        arguments: {
          title: "Karachi Foods price list",
          body: "Called Ali at Karachi Foods, wants updated price list on Friday.",
          category: "follow_up",
        },
      },
    });

    expect(created.result?.isError).not.toBe(true);
    const createdNote = created.result?.structuredContent?.note as {
      id: string;
      title: string;
      category: string;
    };
    expect(createdNote.id).toMatch(/^note_/);
    expect(createdNote.category).toBe("follow_up");

    const listed = await callMcp({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "list_notes",
        arguments: { category: "follow_up" },
      },
    });
    const listData = listed.result?.structuredContent as {
      notes: Array<{ id: string }>;
    };
    expect(listData.notes.some((n) => n.id === createdNote.id)).toBe(true);
    expect(listed.result?.content?.[0]?.text).toContain(createdNote.id);
    expect(listed.result?.content?.[0]?.text).toContain("Karachi Foods price list");

    const fetched = await callMcp({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "get_note",
        arguments: { id: createdNote.id },
      },
    });
    expect(fetched.result?.content?.[0]?.text).toContain("Called Ali at Karachi Foods");

    const deleted = await callMcp({
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: {
        name: "delete_note",
        arguments: { id: createdNote.id },
      },
    });
    expect(deleted.result?.structuredContent?.deleted).toBe(true);

    const afterDelete = await callMcp({
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: {
        name: "get_note",
        arguments: { id: createdNote.id },
      },
    });
    expect(afterDelete.result?.isError).toBe(true);
    expect(afterDelete.result?.content?.[0]?.text).toContain("list_notes");
  });
});
