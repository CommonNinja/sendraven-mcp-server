import { z } from "zod";
import { idempotencyHeader, request } from "../client";

const COLOR_ROLES = ["primary", "secondary", "accent", "background", "surface", "text", "muted", "other"] as const;

export const getBrandKitTool = {
  name: "get_brand_kit",
  description:
    "Read the workspace's brand kit: name, colours (hex and role), heading and body fonts, logos, style (corner " +
    "shape, notes, dos and don'ts), tone of voice and imagery (notes on the brand's picture style, and up to 12 " +
    "of its own pictures, each with kind, description and use). generate_campaign designs with it when enabled " +
    "is true, and may place one of the kit's pictures in an email. Each logo's and picture's url is a hosted " +
    "image on the workspace's own tracking domain, ready for an <img src> in a campaign or template; it is null " +
    "(hosted false) while the workspace has no live tracking domain or no card. " +
    "A workspace that never set up a kit answers an empty, disabled one with updated_at null: say so and point " +
    "the person to the Brand kit page in the dashboard, where a brand guide, deck or website can be imported.",
  schema: {},
  handler: async () => request("GET", "/v1/brand-kit"),
};

export const updateBrandKitTool = {
  name: "update_brand_kit",
  description:
    "Change the workspace's brand kit; fields left out stay as they are. colors and fonts REPLACE the whole " +
    "list, so to add one colour, get_brand_kit first and pass the full list back. style is merged field by " +
    "field. A font with the same role and family keeps the brand's own uploaded font files; a new family is " +
    "used from Google Fonts when Google has it, otherwise as a system font with its fallback. Logos cannot be " +
    "set or removed here (they are files uploaded on the dashboard's Brand kit page); passing them answers 422. " +
    "imagery: notes replaces the picture-style notes; images, when passed, is the FULL list of pictures to keep, " +
    "in order, each named by the url get_brand_kit returned, with kind, description or use to change (left " +
    "out = unchanged). A picture left out of the list is REMOVED, so get_brand_kit first and pass every picture " +
    "you mean to keep. Pictures cannot be added here (they are added on the Brand kit page or by an import): a " +
    "url not in the kit answers 422. width, height and origin cannot be changed. Omit imagery to leave it alone. " +
    "enabled false makes generate_campaign ignore the kit. Returns the kit as get_brand_kit reads it. A 422 " +
    "invalid_request names the field: fix it and retry, do not resend unchanged.",
  schema: {
    name: z.string().max(80).optional().describe("The brand's name"),
    enabled: z.boolean().optional().describe("false: AI campaign generation ignores the kit"),
    colors: z
      .array(
        z.object({
          hex: z.string().describe("Six-digit hex, e.g. #1a73e8"),
          role: z.enum(COLOR_ROLES),
          name: z.string().max(40).optional().describe("A label, e.g. Ocean blue"),
        }),
      )
      .max(12)
      .optional()
      .describe("The full colour list (replaces the current one), up to 12"),
    fonts: z
      .array(
        z.object({
          role: z.enum(["heading", "body"]),
          family: z.string().describe("Font family name, e.g. Poppins. Letters, numbers and spaces"),
          fallback: z.enum(["sans-serif", "serif", "monospace", "cursive"]).optional(),
        }),
      )
      .max(2)
      .optional()
      .describe("The full font list (replaces the current one): at most one heading and one body font"),
    style: z
      .object({
        corners: z.enum(["sharp", "soft", "round", "pill"]).optional(),
        notes: z.string().max(1500).optional().describe("A few sentences on the look"),
        dos: z.array(z.string().max(200)).max(12).optional(),
        donts: z.array(z.string().max(200)).max(12).optional(),
      })
      .optional()
      .describe("Merged into the current style field by field"),
    voice: z.string().max(2000).optional().describe("Tone of voice, short Markdown"),
    imagery: z
      .object({
        notes: z.string().max(1000).optional().describe("The brand's picture style in a few sentences; replaces the current notes"),
        images: z
          .array(
            z.object({
              url: z.string().describe("The picture's url exactly as get_brand_kit returned it"),
              kind: z.enum(["photo", "illustration", "graphic"]).optional(),
              description: z.string().max(300).optional().describe("What the picture shows and how it feels"),
              use: z.string().max(120).optional().describe("Where in an email it fits, e.g. hero for a product launch"),
            }),
          )
          .max(12)
          .optional()
          .describe("The full list of pictures to keep, in order; any kit picture left out is removed. Cannot add pictures"),
      })
      .optional()
      .describe("Imagery notes and pictures; omit to leave imagery unchanged"),
  },
  handler: async (args: Record<string, unknown>) => request("PATCH", "/v1/brand-kit", args),
};

export const generateCampaignTool = {
  name: "generate_campaign",
  description:
    "Write a campaign email with AI from a prompt, designed in the workspace's brand kit (get_brand_kit), with " +
    "pictures drawn for it unless images is false, and save it as a DRAFT campaign. It sends nothing: show the " +
    "person the result (subject, notes, the draft's id), then use get_broadcast, preview_broadcast and " +
    "send_broadcast as for any draft. It takes one to two minutes when images are drawn; call it once and wait, " +
    "never call it again because it seems slow. Each call is an AI generation and they are limited: a Free " +
    "workspace gets exactly one, ever, and paid plans share a monthly AI limit, so put everything the person " +
    "wants (offer, audience, call to action, facts, links, tone) into one prompt rather than generating " +
    "several times; to change a draft afterwards, edit it rather than regenerating. 402 plan_limit_reached " +
    "means that allowance is used up: tell the person, do not retry. audience_id and identity_id (a marketing " +
    "sending domain, from list_sending_domains) are required unless create_draft is false, and are checked " +
    "before anything is generated; a 422 naming a field means fix that id. 500 internal_error means generation " +
    "failed and nothing was used up, so one retry is fine. notes explains anything left out (for example images, " +
    "when the workspace has no live tracking domain or card); pass it on. Where one of the brand kit's own " +
    "pictures fits the email it may be placed instead of a drawn one: images_created counts pictures drawn, " +
    "brand_images_used counts brand kit pictures placed.",
  schema: {
    prompt: z
      .string()
      .min(1)
      .max(4000)
      .describe("What the email is about, in detail: the offer, who it is for, the call to action, facts and links to include"),
    audience_id: z.string().optional().describe("Audience id from list_audiences. Required unless create_draft is false"),
    identity_id: z
      .string()
      .optional()
      .describe("Id of a MARKETING sending domain from list_sending_domains. Required unless create_draft is false"),
    segment_id: z.string().optional().describe("A saved segment of that audience, from list_segments"),
    topic_key: z.string().optional().describe("Topic the campaign is sent under, from list_topics"),
    name: z.string().max(200).optional().describe("Draft name; defaults to the generated one"),
    from_name: z.string().optional().describe("Display name on the From header"),
    from_local: z.string().optional().describe("Local part of the From address, e.g. hello"),
    reply_to: z.string().optional().describe("Reply-To address"),
    use_brand_kit: z.boolean().optional().describe("Design with the brand kit when it is enabled. Default true"),
    images: z
      .boolean()
      .optional()
      .describe("Put pictures in the email: drawn ones, or the brand kit's own where they fit. Default true; false (no pictures at all) is faster"),
    create_draft: z
      .boolean()
      .optional()
      .describe("Save as a draft campaign. Default true; false only returns the email (subject, html)"),
    idempotency_key: z
      .string()
      .min(1)
      .max(255)
      .optional()
      .describe(
        "Optional but recommended. A unique string for this one generation, e.g. 'spring-sale-2027'. If the call " +
          "times out, retrying with the same key and identical arguments returns the first result instead of " +
          "generating (and using up an allowance) again. 409 idempotency_in_progress means it is still running: " +
          "wait a minute and retry with the same key",
      ),
  },
  handler: async (args: Record<string, unknown>) => {
    const { idempotency_key, ...body } = args;
    return request("POST", "/v1/broadcasts/generate", body, idempotencyHeader(idempotency_key));
  },
};
