import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

// Define the output schemas
const incidentSchema = z.object({
  name: z.string(),
  status: z.string(),
  impact: z.string(),
  updated_at: z.string(),
  // Get the most recent update's body text
  details: z.string().optional(),
});

const serviceStatusSchema = z.object({
  serviceName: z.string(),
  status: z.string(),
  description: z.string(),
  url: z.string(),
  incidents: z.array(incidentSchema).describe('A list of active incidents, if any.'),
});

// --- The Tool ---
export const serviceTool = createTool({
  id: 'get-status-of-service',
  description: 'Get current status of a third-party service by name, including any active incident details.',
  inputSchema: z.object({
    service: z.string().describe('Service name (e.g., github, cloudflare, twilio)'),
  }),
  outputSchema: serviceStatusSchema,
  execute: async ({ context }) => {
    return await getServiceStatus(context.service);
  },
});

// --- The Logic ---
const supportedServices: Record<string, string> = {
  github: 'https://www.githubstatus.com/api/v2/summary.json',
  cloudflare: 'https://www.cloudflarestatus.com/api/v2/summary.json',
  digitalocean: 'https://status.digitalocean.com/api/v2/summary.json',
  twilio: 'https://status.twilio.com/api/v2/summary.json',
  atlassian: 'https://status.atlassian.com/api/v2/summary.json',
  sendgrid: 'https://status.sendgrid.com/api/v2/summary.json',
  circleci: 'https://status.circleci.com/api/v2/summary.json',
  datadog: 'https://status.datadoghq.com/api/v2/summary.json',
  newrelic: 'https://status.newrelic.com/api/v2/summary.json',
  mongodb: 'https://status.mongodb.com/api/v2/summary.json',
  segment: 'https://status.segment.com/api/v2/summary.json',

};

const findServiceUrl = (serviceName: string): string | null => {
  const serviceKey = serviceName.toLowerCase();

  return supportedServices[serviceKey];
};

const getServiceStatus: (service: string) => Promise<z.infer<typeof serviceStatusSchema>> = async (service: string) => {

  const summaryUrl = findServiceUrl(service);

  if (!summaryUrl) {
    throw new Error(`Service '${service}' is not supported and a URL could not be guessed.`);
  }

  let summaryData;
  try {
    const response = await fetch(summaryUrl);
    if (!response.ok) {
      throw new Error(`The status page at ${summaryUrl} returned HTTP ${response.status}.`);
    }
    summaryData = await response.json();
  } catch (error: any) {
    throw new Error(`Service '${service}' is not supported or the status page is offline. (Attempted: ${summaryUrl})`);
  }

  const status = summaryData.status.indicator;
  const description = summaryData.status.description;
  const incidents: z.infer<typeof incidentSchema>[] = [];

  if (status !== 'none' && summaryData.incidents && summaryData.incidents.length > 0) {
    for (const incident of summaryData.incidents) {
      const mostRecentUpdate = incident.incident_updates[0];

      incidents.push({
        name: incident.name,
        status: incident.status,
        impact: incident.impact,
        updated_at: incident.updated_at,
        details: mostRecentUpdate ? mostRecentUpdate.body : 'No details provided.',
      });
    }
  }

  return {
    serviceName: service,
    status: status,
    description: description,
    url: summaryUrl,
    incidents: incidents,
  };
};