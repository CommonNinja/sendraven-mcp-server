/**
 * Writes src/tools/output-schemas.ts: an MCP outputSchema for each read tool,
 * built from the 200 response the public API documents for the same route in
 * web/lib/openapi.ts (DEV-15910). The read tools return that response
 * unchanged, so the two cannot honestly differ; generating keeps them in step.
 *
 * Run from mcp-server/ after changing a documented response:
 *   npx tsx scripts/gen-output-schemas.ts
 *
 * Needs the web package beside this one, so the output is committed: the
 * published package builds without it.
 *
 * Every field is optional, so a field the API leaves out never fails a call.
 * Types are strict: MCP clients validate structuredContent against the JSON
 * Schema they were sent, so a documented type that drifted from what the API
 * sends would turn a working read into an error. The integration suite checks
 * every GET response on these routes against these schemas
 * (web/lib/__tests__/integration/response-schema.setup.ts), so drift fails CI
 * instead.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { openApiDocument } from "../../web/lib/openapi";

/** Tool name → the GET route it calls. */
const TOOL_ROUTES: Record<string, string> = {
  list_emails: "/v1/emails",
  list_scheduled_emails: "/v1/emails",
  get_email: "/v1/emails/{id}",
  get_email_metrics: "/v1/emails/metrics",
  list_threads: "/v1/threads",
  get_thread: "/v1/threads/{id}",
  list_sending_domains: "/v1/domains",
  list_broadcasts: "/v1/broadcasts",
  get_broadcast: "/v1/broadcasts/{id}",
  get_broadcast_metrics: "/v1/broadcasts/{id}/metrics",
  list_templates: "/v1/templates",
  list_audiences: "/v1/audiences",
  list_segments: "/v1/segments",
  find_contact: "/v1/contacts",
  get_contact: "/v1/contacts/{id}",
  list_tags: "/v1/contacts/tags",
  list_automations: "/v1/automations",
  get_automation: "/v1/automations/{id}",
  list_suppressions: "/v1/suppressions",
  list_topics: "/v1/topics",
  list_forms: "/v1/forms",
  list_media: "/v1/media",
  get_brand_kit: "/v1/brand-kit",
  list_conversion_goals: "/v1/conversion-goals",
  list_webhooks: "/v1/webhook-endpoints",
  list_pending_approvals: "/v1/approvals",
  get_usage: "/v1/usage",
};

type Schema = Record<string, unknown>;
const doc = openApiDocument() as {
  paths: Record<string, Record<string, { responses?: Record<string, { content?: Record<string, { schema?: Schema }> }> }>>;
  components: { schemas: Record<string, Schema> };
};

/** Follows $ref, and merges allOf into one object (EmailWithEvents is Email plus events). */
function resolve(s: Schema | undefined): Schema | undefined {
  let cur = s;
  for (let i = 0; cur && typeof cur.$ref === "string" && i < 10; i++) {
    cur = doc.components.schemas[(cur.$ref as string).split("/").pop()!];
  }
  if (cur && Array.isArray(cur.allOf)) {
    const parts = (cur.allOf as Schema[]).map((p) => resolve(p) ?? {});
    const properties = Object.assign({}, ...parts.map((p) => (p.properties ?? {}) as Schema));
    return { type: "object", description: cur.description, properties };
  }
  return cur;
}

/** A schema's own type, and whether null is allowed (3.1 type arrays, or anyOf with a null branch). */
function typeOf(raw: Schema): { type?: string; nullable: boolean; inner: Schema } {
  const s = resolve(raw) ?? {};
  if (Array.isArray(s.anyOf)) {
    const branches = (s.anyOf as Schema[]).filter((b) => b.type !== "null");
    const nullable = branches.length < (s.anyOf as Schema[]).length;
    if (branches.length === 1) {
      const t = typeOf(branches[0]);
      return { ...t, nullable: nullable || t.nullable };
    }
    return { type: undefined, nullable, inner: s };
  }
  const types = Array.isArray(s.type) ? (s.type as string[]) : s.type ? [s.type as string] : [];
  const nonNull = types.filter((t) => t !== "null");
  return { type: nonNull.length === 1 ? nonNull[0] : undefined, nullable: types.includes("null"), inner: s };
}

/** A zod expression for one field; objects nest one level (`depth`), anything deeper is passed through. */
function zodFor(raw: Schema, depth: number): string {
  const { type, nullable, inner } = typeOf(raw);
  let expr: string;
  switch (type) {
    case "string":
      expr = "z.string()";
      break;
    case "integer":
    case "number":
      expr = "z.number()";
      break;
    case "boolean":
      expr = "z.boolean()";
      break;
    case "array": {
      const items = resolve(inner.items as Schema | undefined);
      expr = `z.array(${items ? zodFor(items, depth) : "z.unknown()"})`;
      break;
    }
    case "object":
      expr = depth > 0 && inner.properties ? objectFor(inner, depth - 1) : "z.object({}).passthrough()";
      break;
    default:
      expr = "z.unknown()";
  }
  return nullable ? `${expr}.nullable()` : expr;
}

function objectFor(s: Schema, depth: number): string {
  const props = (s.properties ?? {}) as Record<string, Schema>;
  // Names and types only: the field descriptions live in /openapi.json, and repeating them here would add
  // thousands of tokens to every client's tools/list for no new information.
  const fields = Object.entries(props).map(([name, p]) => `${JSON.stringify(name)}: ${zodFor(p, depth)}.optional()`);
  return `z.object({ ${fields.join(", ")} }).passthrough()`;
}

/** The file's contents. Exported so a test can hold the committed file to the current document. */
export function renderOutputSchemas(): string {
  const out: string[] = [
    "// Generated by scripts/gen-output-schemas.ts from web/lib/openapi.ts. Do not edit by hand.",
    'import { z } from "zod";',
    "",
    "/** outputSchema for each read tool: the documented 200 response of the route it calls (DEV-15910). */",
    "export const OUTPUT_SCHEMAS: Record<string, z.ZodTypeAny> = {",
  ];
  for (const [tool, path] of Object.entries(TOOL_ROUTES)) {
    const op = doc.paths[path]?.get;
    if (!op) throw new Error(`${tool}: no GET ${path} in the OpenAPI document`);
    const schema = resolve(op.responses?.["200"]?.content?.["application/json"]?.schema);
    if (!schema || typeOf(schema).type !== "object" || !schema.properties) {
      throw new Error(`${tool}: GET ${path} does not document an object 200 response`);
    }
    // Two levels: a list envelope and its items, or a record and its nested objects.
    out.push(`  ${tool}: ${objectFor(schema, 2)},`);
  }
  out.push("};", "");
  out.push(
    "/** The GET route each schema describes, for the integration check that holds the API to them. */",
    `export const OUTPUT_ROUTES: Record<string, string> = ${JSON.stringify(TOOL_ROUTES, null, 2)};`,
    "",
  );
  return out.join("\n");
}

export const OUTPUT_SCHEMAS_FILE = join(__dirname, "..", "src", "tools", "output-schemas.ts");

if (process.argv[1] && /gen-output-schemas\.ts$/.test(process.argv[1])) {
  writeFileSync(OUTPUT_SCHEMAS_FILE, renderOutputSchemas());
  console.log(`wrote ${Object.keys(TOOL_ROUTES).length} output schemas to ${OUTPUT_SCHEMAS_FILE}`);
}
