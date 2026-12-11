import type { FastifyInstance } from "fastify";
import { assertClientEventId } from "../errors.js";
import type { Authenticate } from "../plugins/authenticate.js";
import { tokenPayload } from "../plugins/authenticate.js";
import type { AssessmentService } from "../services/assessmentService.js";

interface AssessmentRoutesOptions {
  service: AssessmentService;
  authenticate: Authenticate;
}

interface IdParams {
  id: string;
}

interface TestParams {
  testId: string;
}

export async function assessmentRoutes(
  app: FastifyInstance,
  opts: AssessmentRoutesOptions,
): Promise<void> {
  app.get("/tests", async () => opts.service.listTests());

  app.post<{ Body: { scores: unknown } }>(
    "/assessments/self",
    { preHandler: opts.authenticate },
    async (request, reply) => {
      const report = opts.service.submitSelf(
        tokenPayload(request).profileId,
        request.body?.scores,
        assertClientEventId(request.headers["x-client-event-id"]),
      );
      reply.code(201);
      return report;
    },
  );

  app.get("/assessments/me", { preHandler: opts.authenticate }, async (request) => {
    return opts.service.history(tokenPayload(request).profileId);
  });

  app.get<{ Params: IdParams }>(
    "/assessments/:id/report",
    { preHandler: opts.authenticate },
    async (request) => opts.service.report(request.params.id, tokenPayload(request).profileId),
  );

  app.post<{ Params: IdParams }>(
    "/assessments/:id/recalculate",
    { preHandler: opts.authenticate },
    async (request) => opts.service.recalculate(request.params.id, tokenPayload(request).profileId),
  );

  app.get("/tests/results/me", { preHandler: opts.authenticate }, async (request) => {
    return opts.service.testHistory(tokenPayload(request).profileId);
  });

  app.post<{
    Params: TestParams;
    Body: {
      attempts: unknown;
      successes: unknown;
      tester?: unknown;
      environment?: unknown;
      testedAt?: unknown;
    };
  }>(
    "/tests/:testId/results",
    { preHandler: opts.authenticate },
    async (request, reply) => {
      const result = opts.service.submitTestResult(
        tokenPayload(request).profileId,
        request.params.testId,
        request.body,
        assertClientEventId(request.headers["x-client-event-id"]),
      );
      reply.code(201);
      return result;
    },
  );
}
