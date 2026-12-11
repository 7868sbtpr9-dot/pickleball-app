import type { FastifyInstance } from "fastify";
import { assertClientEventId } from "../errors.js";
import type { Authenticate } from "../plugins/authenticate.js";
import { tokenPayload } from "../plugins/authenticate.js";
import type { TrainingService } from "../services/trainingService.js";

interface TrainingRoutesOptions {
  service: TrainingService;
  authenticate: Authenticate;
}

interface IdParams {
  id: string;
}

interface DrillQuery {
  skill?: unknown;
  level?: unknown;
  needsPartner?: unknown;
  q?: unknown;
}

interface ContextQuery {
  availableMinutes?: unknown;
  hasPartner?: unknown;
  hasCourt?: unknown;
}

export async function trainingRoutes(app: FastifyInstance, opts: TrainingRoutesOptions): Promise<void> {
  app.get<{ Querystring: DrillQuery }>("/drills", async (request) => opts.service.listDrills(request.query));
  app.get<{ Params: IdParams }>("/drills/:id", async (request) => opts.service.drill(request.params.id));

  app.get<{ Querystring: ContextQuery }>(
    "/training/recommendations",
    { preHandler: opts.authenticate },
    async (request) => opts.service.recommendations(tokenPayload(request).profileId, request.query),
  );

  app.post<{
    Body: ContextQuery & { horizonDays?: unknown; startDate?: unknown };
  }>(
    "/training/plans/generate",
    { preHandler: opts.authenticate },
    async (request, reply) => {
      const plan = opts.service.generatePlan(
        tokenPayload(request).profileId,
        request.body ?? {},
        assertClientEventId(request.headers["x-client-event-id"]),
      );
      reply.code(201);
      return plan;
    },
  );

  app.get("/training/plans", { preHandler: opts.authenticate }, async (request) =>
    opts.service.plans(tokenPayload(request).profileId),
  );
  app.get<{ Params: IdParams }>(
    "/training/plans/:id",
    { preHandler: opts.authenticate },
    async (request) => opts.service.plan(request.params.id, tokenPayload(request).profileId),
  );

  app.post<{ Body: { planItemId?: unknown; drillId?: unknown } }>(
    "/training/sessions",
    { preHandler: opts.authenticate },
    async (request, reply) => {
      const session = opts.service.startSession(
        tokenPayload(request).profileId,
        request.body ?? {},
        assertClientEventId(request.headers["x-client-event-id"]),
      );
      reply.code(201);
      return session;
    },
  );

  app.get("/training/sessions", { preHandler: opts.authenticate }, async (request) =>
    opts.service.sessions(tokenPayload(request).profileId),
  );

  app.patch<{ Params: IdParams; Body: { action?: unknown } }>(
    "/training/sessions/:id",
    { preHandler: opts.authenticate },
    async (request) => opts.service.changeSessionStatus(
      tokenPayload(request).profileId,
      request.params.id,
      request.body?.action,
      assertClientEventId(request.headers["x-client-event-id"]),
    ),
  );

  app.post<{
    Params: IdParams;
    Body: { completedReps?: unknown; successfulReps?: unknown; subjectiveRating?: unknown; notes?: unknown };
  }>(
    "/training/sessions/:id/complete",
    { preHandler: opts.authenticate },
    async (request) => opts.service.completeSession(
      tokenPayload(request).profileId,
      request.params.id,
      request.body ?? {},
      assertClientEventId(request.headers["x-client-event-id"]),
    ),
  );

  app.get<{ Querystring: { rangeDays?: unknown } }>(
    "/training/analytics",
    { preHandler: opts.authenticate },
    async (request) => opts.service.analytics(tokenPayload(request).profileId, request.query.rangeDays),
  );
}
