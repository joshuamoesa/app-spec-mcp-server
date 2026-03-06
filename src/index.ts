import 'dotenv/config'
import express from 'express'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import pdfParse from 'pdf-parse'
import fs from 'fs'
import path from 'path'
import { z } from 'zod'

const PORT = parseInt(process.env.PORT || '3000')
const SPEC_DIR = path.resolve(process.env.SPEC_DIR || './specs')

// Build a fresh McpServer per request (required in stateless mode by SDK v1.9+)
function createServer(): McpServer {
  const server = new McpServer({ name: 'app-spec-server', version: '1.0.0' })

  // Tool 1: read_app_spec
  server.registerTool(
    'read_app_spec',
    {
      description:
        'Reads an app specification PDF and returns its full text content. ' +
        'Use this tool to understand the entities, attributes, and business rules ' +
        'needed when generating a domain model.',
      inputSchema: {
        fileName: z
          .string()
          .optional()
          .describe(
            'Name of the PDF file inside the specs directory (e.g. "my-app-spec.pdf"). ' +
            'If omitted, the first PDF found in the directory is used.'
          ),
      },
    },
    async ({ fileName }) => {
      const files = fs.readdirSync(SPEC_DIR).filter(f => f.endsWith('.pdf'))
      if (files.length === 0) {
        return { content: [{ type: 'text', text: 'No PDF spec files found in ' + SPEC_DIR }] }
      }
      const target = fileName || files[0]
      const filePath = path.join(SPEC_DIR, target)
      if (!fs.existsSync(filePath)) {
        return { content: [{ type: 'text', text: `File not found: ${target}` }] }
      }
      const buffer = fs.readFileSync(filePath)
      const data = await pdfParse(buffer)
      const text = [
        `=== APP SPECIFICATION: ${target} ===`,
        '',
        data.text.trim(),
        '',
        '=== END OF SPECIFICATION ===',
        '',
        'Use the above specification to generate a domain model.',
        'Identify: entities (nouns), attributes (properties), and associations (relationships).',
      ].join('\n')
      return { content: [{ type: 'text', text }] }
    }
  )

  // Tool 2: list_spec_files
  server.registerTool(
    'list_spec_files',
    {
      description: 'Lists all available app specification PDF files in the specs directory.',
      inputSchema: {},
    },
    async () => {
      const files = fs.existsSync(SPEC_DIR)
        ? fs.readdirSync(SPEC_DIR).filter(f => f.endsWith('.pdf'))
        : []
      const text = files.length
        ? 'Available spec files:\n' + files.map(f => `  - ${f}`).join('\n')
        : 'No spec files found in ' + SPEC_DIR
      return { content: [{ type: 'text', text }] }
    }
  )

  return server
}

// --- Streamable HTTP Transport (v2025-03-26) ---
// A new server + transport is created per request (SDK stateless mode requirement)
const app = express()
app.use(express.json())

async function handleMcp(req: express.Request, res: express.Response): Promise<void> {
  const server = createServer()
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined })
  await server.connect(transport)
  await transport.handleRequest(req, res, req.body)
}

app.post('/mcp', handleMcp)
app.get('/mcp', handleMcp)
app.delete('/mcp', handleMcp)

app.listen(PORT, () => {
  console.error(`app-spec MCP server running at http://localhost:${PORT}/mcp`)
})
