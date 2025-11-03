
import { Mastra } from '@mastra/core/mastra';
import { PinoLogger } from '@mastra/loggers';
import { LibSQLStore } from '@mastra/libsql';
import { statusCheckWorkflow } from './workflows/status-workflow';
import { statusAgent } from './agents/status-agent';
import { toolCallAppropriatenessScorer, completenessScorer, invalidServiceScorer} from './scorers/status-scorer';
import { a2aAgentRoute } from './routes/status.route';

export const mastra = new Mastra({
  workflows: { statusCheckWorkflow },
  agents: { statusAgent },
  scorers: { toolCallAppropriatenessScorer, completenessScorer, invalidServiceScorer },
  storage: new LibSQLStore({
    url: ":memory:",
  }),
  logger: new PinoLogger({
    name: 'Mastra',
    level: 'info',
  }),

  observability: {
    // Enables DefaultExporter and CloudExporter for AI tracing
    default: { enabled: true },
  },
  server: {
    build:{
      swaggerUI: true,
      openAPIDocs: true
    },
    apiRoutes:[a2aAgentRoute]
  },
});
