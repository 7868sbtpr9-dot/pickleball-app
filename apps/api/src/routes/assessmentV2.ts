import type { FastifyInstance } from "fastify";
import { assertClientEventId } from "../errors.js";
import type { Authenticate } from "../plugins/authenticate.js";
import { tokenPayload } from "../plugins/authenticate.js";
import type { AssessmentV2Body, AssessmentV2Service } from "../services/assessmentV2Service.js";

interface AssessmentV2RoutesOptions {
  service: AssessmentV2Service;
  authenticate: Authenticate;
}

interface IdParams {
  id: string;
}

export async function assessmentV2Routes(
  app: FastifyInstance,
  opts: AssessmentV2RoutesOptions,
): Promise<void> {
  app.get("/assessments/v2/catalog", async () => opts.service.catalog());

  app.post<{ Body: AssessmentV2Body }>(
    "/assessments/v2/sessions",
    { preHandler: opts.authenticate },
    async (request, reply) => {
      const session = opts.service.create(
        tokenPayload(request).profileId,
        request.body ?? {},
        assertClientEventId(request.headers["x-client-event-id"]),
      );
      reply.code(201);
      return session;
    },
  );

  app.patch<{ Params: IdParams; Body: AssessmentV2Body }>(
    "/assessments/v2/sessions/:id",
    { preHandler: opts.authenticate },
    async (request) => opts.service.update(
      tokenPayload(request).profileId,
      request.params.id,
      request.body ?? {},
    ),
  );

  app.post<{ Params: IdParams }>(
    "/assessments/v2/sessions/:id/complete",
    { preHandler: opts.authenticate },
    async (request) => opts.service.complete(tokenPayload(request).profileId, request.params.id),
  );

  app.get<{ Params: IdParams }>(
    "/assessments/v2/sessions/:id",
    { preHandler: opts.authenticate },
    async (request) => opts.service.detail(tokenPayload(request).profileId, request.params.id),
  );

  app.get("/assessments/v2/history", { preHandler: opts.authenticate }, async (request) => {
    return opts.service.history(tokenPayload(request).profileId);
  });

  app.get("/assessments/v2/drafts", { preHandler: opts.authenticate }, async (request) => {
    return opts.service.drafts(tokenPayload(request).profileId);
  });
}
