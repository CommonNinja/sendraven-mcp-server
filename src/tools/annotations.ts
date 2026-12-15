/**
 * MCP tool annotations: a human title and the behaviour hints a client uses to
 * decide what needs the user's confirmation.
 *
 * Claude's Connectors Directory requires every tool to carry a `title` and the
 * applicable `readOnlyHint` or `destructiveHint`, and clients such as Claude
 * and Cursor ask before running a tool that is not read-only. Kept in one
 * table, keyed by tool name, so the classification can be read and reviewed
 * as a whole; `annotationsFor()` throws for a tool that has none, so a new tool
 * cannot ship unclassified.
 *
 * The hints follow the MCP spec: `destructiveHint` defaults to true for a tool
 * that is not read-only, so every additive write says `false` explicitly.
 * Anything that puts mail on its way to another person is `openWorldHint`:
 * it reaches outside the workspace and cannot be taken back. Removing,
 * deleting, cancelling or overwriting is destructive; so is deciding an
 * approval, because a rejection discards the draft and an approval sends it.
 */

export interface ToolAnnotations {
  title: string;
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
}

// destructiveHint is meaningless when readOnlyHint is true, but OpenAI's plugin
// review requires every hint to be stated, so read-only tools say `false`.
const read = (title: string): ToolAnnotations => ({
  title,
  readOnlyHint: true,
  destructiveHint: false,
  openWorldHint: false,
});
const write = (title: string, extra: Partial<ToolAnnotations> = {}): ToolAnnotations => ({
  title,
  readOnlyHint: false,
  destructiveHint: false,
  openWorldHint: false,
  ...extra,
});
const destroy = (title: string, extra: Partial<ToolAnnotations> = {}): ToolAnnotations => ({
  title,
  readOnlyHint: false,
  destructiveHint: true,
  openWorldHint: false,
  ...extra,
});
/** Puts email on its way to people outside the workspace. */
const send = (title: string): ToolAnnotations => write(title, { openWorldHint: true });

export const TOOL_ANNOTATIONS: Record<string, ToolAnnotations> = {
  // Signup forms
  list_forms: read("List signup forms"),
  create_form: write("Create signup form"),
  update_form: write("Update signup form", { idempotentHint: true }),
  list_form_submissions: read("List form submissions"),

  // Email
  send_email: send("Send email"),
  list_emails: read("List sent emails"),
  get_email: read("Get email"),
  cancel_scheduled_email: destroy("Cancel scheduled email", { idempotentHint: true }),
  update_email_tags: write("Update email tags", { idempotentHint: true }),
  list_scheduled_emails: read("List scheduled emails"),
  get_email_metrics: read("Get email metrics"),

  // Inbox and threads
  list_threads: read("List conversation threads"),
  get_thread: read("Get conversation thread"),
  reply_to_message: send("Reply in thread"),
  mark_thread_handled: write("Mark thread handled", { idempotentHint: true }),

  // Templates
  list_templates: read("List templates"),
  // Replaces the template with that slug: an overwrite.
  save_template: destroy("Save template", { idempotentHint: true }),
  render_template: read("Preview template"),
  send_template_email: send("Send template email"),

  // Hosted images
  list_media: read("List hosted images"),
  // Stores nothing outside the workspace, but the image gets a public URL
  // and source_url has our servers fetch an address the caller names.
  upload_media: write("Upload image", { idempotentHint: true, openWorldHint: true }),
  // Breaks the image in mail already delivered.
  delete_media: destroy("Delete hosted image"),

  // Approvals
  list_pending_approvals: read("List pending approvals"),
  decide_approval: destroy("Approve or reject held email", { openWorldHint: true }),

  // Sending domains
  list_sending_domains: read("List sending domains"),
  add_sending_domain: write("Add sending domain"),
  verify_sending_domain: write("Check sending domain DNS", { idempotentHint: true }),
  set_utm_tags: write("Set UTM tags", { idempotentHint: true }),

  // Suppressions
  list_suppressions: read("List suppressions"),
  // Suppressing ends the address's automation enrolments and cancels its scheduled
  // sends, which removing the suppression does not bring back.
  add_suppression: destroy("Suppress address", { idempotentHint: true }),
  suppress_many: destroy("Suppress addresses in bulk", { idempotentHint: true, openWorldHint: true }),
  remove_suppression: destroy("Remove suppression", { idempotentHint: true }),

  // Campaigns
  list_broadcasts: read("List campaigns"),
  get_broadcast: read("Get campaign"),
  get_broadcast_metrics: read("Get campaign metrics"),
  preview_broadcast: read("Preview campaign"),
  list_broadcast_recipients: read("List campaign recipients"),
  // Sends nothing, but the draft gets a public web version (web_version_url).
  create_broadcast: write("Create campaign draft", { openWorldHint: true }),
  send_broadcast: send("Send or schedule campaign"),
  resume_broadcast: send("Resume paused campaign"),
  pick_broadcast_winner: send("Pick A/B test winner"),
  delete_broadcast: destroy("Delete campaign"),
  // An AI generation that saves a draft: nothing is sent and nothing is
  // published (a generated draft has no web version unless one is turned on).
  // It uses up an AI allowance, which is why the description says so.
  generate_campaign: write("Generate campaign draft with AI"),

  // Brand kit
  get_brand_kit: read("Get brand kit"),
  // colors and fonts replace the lists they are given: an overwrite.
  update_brand_kit: destroy("Update brand kit", { idempotentHint: true }),

  // Automations
  list_automations: read("List automations"),
  get_automation: read("Get automation"),
  get_automation_metrics: read("Get automation step metrics"),
  list_automation_enrollments: read("List automation enrollments"),
  create_automation: write("Create automation"),
  update_automation: destroy("Update automation"),
  // Activating starts mailing everyone enrolled.
  set_automation_status: write("Activate or pause automation", { idempotentHint: true, openWorldHint: true }),
  enroll_in_automation: send("Enroll contact in automation"),
  emit_event: send("Emit automation event"),

  // Topics and preferences
  list_conversion_goals: read("List conversion goals"),
  create_conversion_goal: write("Create conversion goal"),
  get_conversion_metrics: read("Get conversion metrics"),
  list_topics: read("List topics"),
  // Renaming, or changing default_subscribed on, an existing topic overwrites it.
  save_topic: destroy("Save topic", { idempotentHint: true }),
  import_topic_preferences: write("Import topic preferences", { idempotentHint: true }),
  get_email_preferences: read("Get email preferences"),
  // Opting out of a topic ends that topic's automation enrolments.
  set_email_preferences: destroy("Set email preferences", { idempotentHint: true }),

  // Contacts and audiences
  list_audiences: read("List audiences"),
  create_audience: write("Create audience"),
  // A new audience membership starts any contact_added sequence, which mails the contact.
  add_contact: write("Add contact", { openWorldHint: true }),
  // Overwrites existing contacts' fields and can start contact_added sequences.
  import_contacts: destroy("Import contacts", { openWorldHint: true }),
  get_contact: read("Get contact"),
  find_contact: read("Find contact"),
  update_contact: destroy("Update contact", { idempotentHint: true }),
  // A tag rule can end an enrolment or start a sequence that mails the contact.
  tag_contact: destroy("Tag contact", { idempotentHint: true, openWorldHint: true }),
  remove_from_audience: destroy("Remove contact from audience", { idempotentHint: true }),
  delete_contact: destroy("Delete contact", { idempotentHint: true }),
  list_segments: read("List segments"),
  create_segment: write("Create segment"),
  count_segment: read("Count segment"),
  list_tags: read("List tags"),

  // Operations
  list_webhooks: read("List webhook endpoints"),
  list_webhook_deliveries: read("List webhook deliveries"),
  delete_automation: destroy("Delete automation"),
  get_usage: read("Get usage and sending status"),
};

export function annotationsFor(toolName: string): ToolAnnotations {
  const a = TOOL_ANNOTATIONS[toolName];
  if (!a) throw new Error(`Tool ${toolName} has no annotations in src/tools/annotations.ts`);
  return a;
}
