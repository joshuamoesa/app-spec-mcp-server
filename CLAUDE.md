# CLAUDE.md

## Project overview

Standalone Node.js/TypeScript MCP server. Reads PDF app specifications from a `specs/` directory and exposes them as tools over Streamable HTTP (MCP protocol v2025-03-26) for consumption by Maia in Mendix Studio Pro 11.8+.

## Commands

```bash
npm run build   # compile TypeScript → dist/
npm start       # run compiled server (requires .env or env vars)
npm run dev     # run with ts-node + --watch (no build step needed)
```

Start on a custom port:
```bash
PORT=3010 SPEC_DIR=./specs node dist/index.js
```

## Architecture

- **Single file:** all logic lives in `src/index.ts`
- **Stateless transport:** a fresh `McpServer` + `StreamableHTTPServerTransport` is created for every incoming HTTP request — required by `@modelcontextprotocol/sdk` v1.9+ in stateless mode (`sessionIdGenerator: undefined`). Reusing a single transport instance across requests causes a 500 error after the first request.
- **Tools:** `read_app_spec` and `list_spec_files` — registered via `server.registerTool()` inside a `createServer()` factory function called per request.
- **PDF parsing:** `pdf-parse` — synchronous file read, async parse.

## Key implementation detail

The original plan used a single shared transport (one `await server.connect(transport)` at startup). This worked for the first request only. The fix:

```typescript
async function handleMcp(req, res) {
  const server = createServer()   // fresh instance each time
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined })
  await server.connect(transport)
  await transport.handleRequest(req, res, req.body)
}
```

## Environment variables

| Variable   | Default   | Notes                        |
|------------|-----------|------------------------------|
| `PORT`     | `3000`    |                              |
| `SPEC_DIR` | `./specs` | resolved to absolute path    |

## Testing

```bash
# Requires Accept: application/json, text/event-stream — omitting it returns 406
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

Response format is SSE (`event: message\ndata: {...}\n\n`).

## Dependencies

- `@modelcontextprotocol/sdk` — MCP server + Streamable HTTP transport
- `express` — HTTP server
- `pdf-parse` — PDF text extraction
- `dotenv` — env config
- `zod` — input schema for tool parameters
