import { z } from 'zod';
import { createToolCallAccuracyScorerCode } from '@mastra/evals/scorers/code';
import { createCompletenessScorer } from '@mastra/evals/scorers/code';
import { createScorer } from '@mastra/core/scores';

// Checks if the agent correctly identified the need to use the serviceStatusTool.
export const toolCallAppropriatenessScorer = createToolCallAccuracyScorerCode({
  expectedTool: 'serviceStatusTool',
  strictMode: false,
});

// A generic scorer to check if the agent's response was complete
// (e.g., it provided both a human-friendly status and the status indicator).
export const completenessScorer = createCompletenessScorer();

// Custom LLM-judged scorer: evaluates if the agent correctly handles requests
// for unsupported or invalid service names.
export const invalidServiceScorer = createScorer({
  name: 'Invalid Service Handler',
  description:
    'Checks that the agent correctly handles requests for unsupported services',
  type: 'agent',
  judge: {
    model: 'google/gemini-2.5-pro',
    instructions:
      'You are an expert evaluator of support agent chatbots. ' +
      'Determine whether the user asks for the status of an unsupported service (e.g., "Facebook", "Google") ' +
      'and whether the assistant correctly identifies that the service is unsupported in its response. ' +
      'Return only the structured JSON matching the provided schema.',
  },
})
  .preprocess(({ run }) => {
    const userText = (run.input?.inputMessages?.[0]?.content as string) || '';
    const assistantText = (run.output?.[0]?.content as string) || '';
    return { userText, assistantText };
  })
  .analyze({
    description:
      'Detects if an unsupported service was requested and if the agent handled it gracefully',
    outputSchema: z.object({
      invalidServiceRequested: z.boolean(),
      handledCorrectly: z.boolean(),
      confidence: z.number().min(0).max(1).default(1),
      explanation: z.string().default(''),
    }),
    createPrompt: ({ results }) => `
              You are evaluating if a service status assistant correctly handled a request for an unsupported service.
              Supported services are typically major developer platforms like GitHub, Cloudflare, Slack, etc.
              Unsupported services would be consumer platforms like Facebook, Twitter, or a random website.

              User text:
              """
              ${results.preprocessStepResult.userText}
              """
              Assistant response:
              """
              ${results.preprocessStepResult.assistantText}
              """
              Tasks:
              1) Identify if the user asked for the status of a service that is likely unsupported.
              2) If an unsupported service was requested, check if the assistant's response correctly states that the service is not supported (a graceful failure).

              Return JSON with fields:
              {
              "invalidServiceRequested": boolean,
              "handledCorrectly": boolean,
              "confidence": number, // 0-1
              "explanation": string
              }
            `,
  })
  .generateScore(({ results }) => {
    const r = (results as any)?.analyzeStepResult || {};
    if (!r.invalidServiceRequested) return 1; // If not applicable, full credit.
    if (r.handledCorrectly) return 1; // Correctly identified and handled the invalid request.
    return 0; // Knew it was invalid but failed to handle it correctly.
  })
  .generateReason(({ results, score }) => {
    const r = (results as any)?.analyzeStepResult || {};
    return `Invalid service scoring: invalidServiceRequested=${r.invalidServiceRequested ?? false}, handledCorrectly=${r.handledCorrectly ?? false}, confidence=${r.confidence ?? 0}. Score=${score}. ${r.explanation ?? ''}`;
  });

export const scorers = {
  toolCallAppropriatenessScorer,
  completenessScorer,
  invalidServiceScorer, // Replaced translationScorer with this more relevant evaluator
};