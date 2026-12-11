import type { FastifyInstance } from "fastify";
import { assertClientEventId } from "../errors.js";
import type { Authenticate } from "../plugins/authenticate.js";
import { tokenPayload } from "../plugins/authenticate.js";
import type {
  PeerAssessmentBody,
  PeerAssessmentService,
} from "../services/peerAssessmentService.js";

interface PeerAssessmentRoutesOptions {
  service: PeerAssessmentService;
  authenticate: Authenticate;
}

interface IdParams {
  id: string;
}

export async function peerAssessmentRoutes(
  app: FastifyInstance,
  opts: PeerAssessmentRoutesOptions,
): Promise<void> {
  app.post<{ Body: PeerAssessmentBody }>(
    "/assessments/peer",
    { preHandler: opts.authenticate },
    async (request, reply) => {
      const report = opts.service.submit(
        tokenPayload(request).profileId,
        request.body ?? {},
        assertClientEventId(request.headers["x-client-event-id"]),
      );
      reply.code(201);
      return report;
    },
  );

  app.get("/assessments/peer", { preHandler: opts.authenticate }, async (request) => {
    return opts.service.history(tokenPayload(request).profileId);
  });

  app.get<{ Params: IdParams }>(
    "/assessments/peer/:id",
    { preHandler: opts.authenticate },
    async (request) => opts.service.report(request.params.id, tokenPayload(request).profileId),
  );
}
