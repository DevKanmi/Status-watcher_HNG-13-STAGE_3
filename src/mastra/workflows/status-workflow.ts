import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';

// Defines the structure for a service's status information.
const statusSchema = z.object({
  serviceName: z.string(),
  statusIndicator: z.string(),
  statusDescription: z.string(),
  lastChecked: z.string(),
});

// A dictionary mapping user-friendly service names to their public API endpoints.
const serviceEndpoints: Record<string, string> = {
  github: 'https://www.githubstatus.com/api/v2/summary.json',
  cloudflare: 'https://www.cloudflarestatus.com/api/v2/summary.json',
  slack: 'https://status.slack.com/api/v2/summary.json',
  mongodb: 'https://status.mongodb.com/api/v2/summary.json',
  digitalocean: 'https://status.digitalocean.com/api/v2/summary.json',
  atlassian: 'https://status.atlassian.com/api/v2/summary.json',
  stripe: 'https://status.stripe.com/api/v2/summary.json',
  discord: 'https://discordstatus.com/api/v2/summary.json',
  notion: 'https://status.notion.so/api/v2/summary.json',
  heroku: 'https://status.heroku.com/api/v2/summary.json',
};

// This is the core step that performs the status check.
const fetchServiceStatus = createStep({
  id: 'fetch-service-status',
  description: 'Fetches the current status for a given third-party service',
  inputSchema: z.object({
    serviceName: z.string().describe('The service to get the status for (e.g., github, cloudflare)'),
  }),
  outputSchema: statusSchema,
  execute: async ({ inputData }) => {
    if (!inputData) {
      throw new Error('Input data not found');
    }

    const serviceKey = inputData.serviceName.toLowerCase();
    const serviceUrl = serviceEndpoints[serviceKey];

    if (!serviceUrl) {
      throw new Error(
        `Service '${inputData.serviceName}' is not supported. Supported services are: ${Object.keys(serviceEndpoints).join(', ')}.`
      );
    }

    const response = await fetch(serviceUrl);
    if (!response.ok) {
        throw new Error(`Failed to fetch status for ${inputData.serviceName}. Status: ${response.status}`);
    }

    const data = (await response.json()) as {
      status: {
        indicator: string;
        description: string;
      };
    };

    const statusResult = {
      serviceName: inputData.serviceName,
      statusIndicator: data.status.indicator,
      statusDescription: data.status.description,
      lastChecked: new Date().toISOString(),
    };

    return statusResult;
  },
});

// The main workflow for an on-demand status check.
const statusCheckWorkflow = createWorkflow({
  id: 'status-check-workflow',
  inputSchema: z.object({
    serviceName: z.string().describe('The service to get the status for'),
  }),
  outputSchema: statusSchema,
})
  .then(fetchServiceStatus);

statusCheckWorkflow.commit();

export { statusCheckWorkflow };