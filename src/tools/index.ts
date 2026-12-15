/**
 * The registry: every tool the server exposes, in the order they are listed
 * to clients.
 *
 * Kept in its own module so it can be read without starting a server —
 * `scripts/export-tools.ts` writes the names and descriptions to
 * `web/lib/content/mcp-tools.json`, which is what the marketing site renders.
 * The site used to state the count by hand and was wrong within a month.
 */
import {
  cancelEmailTool,
  updateEmailTagsTool,
  getEmailTool,
  listEmailsTool,
  sendEmailTool,
} from "./emails";
import { addDomainTool, listDomainsTool, setUtmTagsTool, verifyDomainTool } from "./domains";
import {
  addSuppressionTool,
  listSuppressionsTool,
  removeSuppressionTool,
} from "./suppressions";
import {
  createBroadcastTool,
  deleteBroadcastTool,
  getBroadcastMetricsTool,
  getBroadcastTool,
  listBroadcastsTool,
  pickBroadcastWinnerTool,
  previewBroadcastTool,
  resumeBroadcastTool,
  sendBroadcastTool,
} from "./broadcasts";
import { getThreadTool, listThreadsTool, markThreadHandledTool, replyToMessageTool } from "./threads";
import { listTemplatesTool, renderTemplateTool, saveTemplateTool, sendTemplateTool } from "./templates";
import { deleteMediaTool, listMediaTool, uploadMediaTool } from "./media";
import { generateCampaignTool, getBrandKitTool, updateBrandKitTool } from "./brand-kit";
import { decideApprovalTool, listApprovalsTool } from "./approvals";
import {
  createAutomationTool,
  deleteAutomationTool,
  getAutomationTool,
  getAutomationMetricsTool,
  emitEventTool,
  enrollTool,
  listAutomationEnrollmentsTool,
  listAutomationsTool,
  setAutomationStatusTool,
  updateAutomationTool,
} from "./automations";
import {
  getPreferencesTool,
  importTopicPreferencesTool,
  listTopicsTool,
  saveTopicTool,
  setPreferencesTool,
} from "./topics";
import { createFormTool, listFormSubmissionsTool, listFormsTool, updateFormTool } from "./forms";
import { createConversionGoalTool, getConversionMetricsTool, listConversionGoalsTool } from "./conversions";
import {
  addContactTool,
  createAudienceTool,
  createSegmentTool,
  importContactsTool,
  countSegmentTool,
  deleteContactTool,
  findContactTool,
  getContactTool,
  listAudiencesTool,
  listSegmentsTool,
  listTagsTool,
  removeFromAudienceTool,
  tagContactTool,
  updateContactTool,
} from "./audiences";
import {
  batchSuppressTool,
  broadcastRecipientsTool,
  getUsageTool,
  listScheduledTool,
  listWebhookEventsTool,
  listWebhooksTool,
  metricsTool,
} from "./operations";

/**
 * The MCP SDK bundles its own copy of zod, so a schema built against our
 * dependency is structurally identical but nominally different. Describing the
 * shape loosely here keeps the tool definitions readable and colocated with
 * their handlers, at the cost of one cast at registration.
 */
export interface ToolDef {
  name: string;
  description: string;
  schema: Record<string, unknown>;
  handler: (args: Record<string, unknown>) => Promise<unknown>;
}

export const TOOLS: ToolDef[] = [
  sendEmailTool,
  listEmailsTool,
  getEmailTool,
  cancelEmailTool,
  updateEmailTagsTool,
  listDomainsTool,
  addDomainTool,
  verifyDomainTool,
  setUtmTagsTool,
  listSuppressionsTool,
  addSuppressionTool,
  removeSuppressionTool,
  createBroadcastTool,
  getBroadcastTool,
  getBroadcastMetricsTool,
  listBroadcastsTool,
  previewBroadcastTool,
  sendBroadcastTool,
  pickBroadcastWinnerTool,
  resumeBroadcastTool,
  deleteBroadcastTool,
  generateCampaignTool,
  getBrandKitTool,
  updateBrandKitTool,
  listThreadsTool,
  getThreadTool,
  replyToMessageTool,
  markThreadHandledTool,
  listTemplatesTool,
  renderTemplateTool,
  sendTemplateTool,
  saveTemplateTool,
  listMediaTool,
  uploadMediaTool,
  deleteMediaTool,
  listApprovalsTool,
  decideApprovalTool,
  listAutomationsTool,
  getAutomationTool,
  getAutomationMetricsTool,
  listAutomationEnrollmentsTool,
  createAutomationTool,
  updateAutomationTool,
  setAutomationStatusTool,
  deleteAutomationTool,
  enrollTool,
  emitEventTool,
  listConversionGoalsTool,
  createConversionGoalTool,
  getConversionMetricsTool,
  listTopicsTool,
  getPreferencesTool,
  setPreferencesTool,
  saveTopicTool,
  importTopicPreferencesTool,
  listFormsTool,
  createFormTool,
  updateFormTool,
  listFormSubmissionsTool,
  listAudiencesTool,
  createAudienceTool,
  addContactTool,
  importContactsTool,
  getContactTool,
  updateContactTool,
  listSegmentsTool,
  createSegmentTool,
  listTagsTool,
  countSegmentTool,
  metricsTool,
  listScheduledTool,
  batchSuppressTool,
  listWebhooksTool,
  listWebhookEventsTool,
  broadcastRecipientsTool,
  getUsageTool,
  findContactTool,
  removeFromAudienceTool,
  deleteContactTool,
  tagContactTool,
];
