import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { routeTool } from '#core/router';

export async function startServer() {
  const server = new McpServer({
    name: 'typescript-docs-mcp',
    version: '0.1.0',
    description: 'TypeScript Docs MCP server exposing a generic TypeScript handbook query tool.',
  });

  // Main tool: generic TypeScript docs query
  server.tool(
    'typescript-docs',
    'TypeScript Docs MCP server exposing a generic TypeScript handbook query tool.',
    { question: z.string() },
    async ({ question }) => {
      try {
        const text = await routeTool({ tool: 'typescript-docs', question });
        return { content: [{ type: 'text', text }] };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return { content: [{ type: 'text', text: `Error: ${msg}` }] };
      }
    }
  );

  // STDIO transport for Copilot/VS Code
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
