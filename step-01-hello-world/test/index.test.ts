/// <reference path="../node_modules/@cloudflare/vitest-plugin/types/cloudflare-test.d.ts" />
import { SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";

interface JsonRpcResponse {
  jsonrpc: string;
  id: number | string | null;
  result?: {
    tools?: Array<{ name: string; description?: string }>;
    content?: Array<{ type: string; text?: string }>;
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

describe("learn-mcp-step-01 MCP server", () => {
  it("lists greet and get_time tools", async () => {
    const res = await callMcp({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
      params: {},
    });

    const toolNames = res.result?.tools?.map((t) => t.name) ?? [];
    expect(toolNames).toContain("greet");
    expect(toolNames).toContain("get_time");
  });

  it("handles 20 concurrent greet requests without mixing user state", async () => {
    const names = Array.from({ length: 20 }, (_, i) => `User-${i}`);

    const responses = await Promise.all(
      names.map((name, idx) =>
        callMcp({
          jsonrpc: "2.0",
          id: idx + 10,
          method: "tools/call",
          params: {
            name: "greet",
            arguments: { name },
          },
        }),
      ),
    );

    responses.forEach((res, idx) => {
      const expectedName = names[idx];
      const text = res.result?.content?.[0]?.text ?? "";
      expect(res.result?.isError).not.toBe(true);
      expect(text).toContain(`Hello, ${expectedName}!`);
    });
  });

  it("returns current time for get_time and handles invalid timezone", async () => {
    const valid = await callMcp({
      jsonrpc: "2.0",
      id: 100,
      method: "tools/call",
      params: {
        name: "get_time",
        arguments: { timezone: "Asia/Karachi" },
      },
    });
    expect(valid.result?.isError).not.toBe(true);
    expect(valid.result?.content?.[0]?.text).toContain("Asia/Karachi");

    const invalid = await callMcp({
      jsonrpc: "2.0",
      id: 101,
      method: "tools/call",
      params: {
        name: "get_time",
        arguments: { timezone: "Mars/Olympus" },
      },
    });
    expect(invalid.result?.isError).toBe(true);
    expect(invalid.result?.content?.[0]?.text).toContain("Invalid IANA timezone");
  });
});
