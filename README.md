# app-spec-mcp-server

A standalone MCP server that exposes app specification PDFs as tools for **Maia** in Mendix Studio Pro 11.8+. Drop a PDF into `specs/`, start the server, connect Studio Pro, and prompt Maia to generate a domain model from it.

## How it works

```
Studio Pro 11.8 (MCP Host)
    └─ Maia for Domain Model
           │  calls tools
           ▼
app-spec-mcp-server (Node.js/TypeScript)
    POST http://localhost:3000/mcp
           │
           ├─ read_app_spec    → reads PDF → returns full spec text
           └─ list_spec_files  → lists available PDFs in specs/
```

Transport: **Streamable HTTP** (MCP protocol v2025-03-26), stateless — one fresh server instance per request.

## Requirements

- Node.js 18+
- Mendix Studio Pro 11.8+

## Setup

```bash
npm install
cp .env.example .env
npm run build
```

## Usage

1. Drop your app spec PDF into `specs/`:
   ```bash
   cp /path/to/my-app-spec.pdf specs/
   ```

2. Start the server:
   ```bash
   npm start
   # app-spec MCP server running at http://localhost:3000/mcp
   ```

3. In Studio Pro 11.8, go to **Edit → Preferences → Maia** and add an MCP server:
   - **URL:** `http://localhost:3000/mcp`

4. Open a domain model, click **Maia for Domain Model**, and use this prompt:
   ```
   Use the read_app_spec tool to read the app specification, then generate a domain model from it.
   ```

## Configuration

Copy `.env.example` to `.env` and adjust as needed:

| Variable   | Default    | Description                        |
|------------|------------|------------------------------------|
| `PORT`     | `3000`     | Port the HTTP server listens on    |
| `SPEC_DIR` | `./specs`  | Directory to look for PDF files    |

## Tools

### `read_app_spec`

Reads a PDF from `specs/` and returns its full text content, formatted with instructions for Maia to identify entities, attributes, and associations.

| Parameter  | Type     | Required | Description                                               |
|------------|----------|----------|-----------------------------------------------------------|
| `fileName` | `string` | No       | PDF filename (e.g. `my-app-spec.pdf`). Defaults to the first PDF found. |

### `list_spec_files`

Lists all PDF files available in the `specs/` directory.

## Verification

```bash
# List available tools
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'

# List spec files
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"list_spec_files","arguments":{}}}'

# Read spec (uses first PDF found)
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"read_app_spec","arguments":{}}}'
```

## Project structure

```
app-spec-mcp-server/
├── src/
│   └── index.ts       # MCP server: tools + Streamable HTTP transport
├── specs/
│   └── .gitkeep       # Drop PDF files here
├── .env.example
├── package.json
└── tsconfig.json
```
