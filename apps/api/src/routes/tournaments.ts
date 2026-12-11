import type { FastifyInstance } from "fastify";
import { assertClientEventId } from "../errors.js";
import type { Authenticate } from "../plugins/authenticate.js";
import { tokenPayload } from "../plugins/authenticate.js";
import type { TournamentService } from "../services/tournamentService.js";

interface TournamentRoutesOptions {
  service: TournamentService;
  authenticate: Authenticate;
}

interface IdParams {
  id: string;
}

interface RoundParams {
  id: string;
  rid: string;
}

interface ParticipantParams {
  id: string;
  pid: string;
}

interface MatchParams {
  id: string;
}

export async function tournamentRoutes(app: FastifyInstance, opts: TournamentRoutesOptions): Promise<void> {
  const auth = { preHandler: opts.authenticate };

  // ---- tournaments ----
  app.get("/tournaments", auth, async (request) => opts.service.list(tokenPayload(request).profileId));

  app.post<{ Body: Record<string, unknown> }>("/tournaments", auth, async (request, reply) => {
    const tournament = opts.service.create(tokenPayload(request).profileId, request.body ?? {});
    reply.code(201);
    return tournament;
  });

  app.post<{ Body: { code?: unknown; token?: unknown } }>("/tournaments/join", auth, async (request) =>
    opts.service.join(tokenPayload(request).profileId, request.body ?? {}),
  );

  app.get<{ Params: IdParams }>("/tournaments/:id", auth, async (request) => opts.service.detail(request.params.id));

  app.patch<{ Params: IdParams; Body: Record<string, unknown> }>("/tournaments/:id", auth, async (request) =>
    opts.service.update(tokenPayload(request).profileId, request.params.id, request.body ?? {}),
  );

  app.delete<{ Params: IdParams }>("/tournaments/:id", auth, async (request) =>
    opts.service.cancel(tokenPayload(request).profileId, request.params.id),
  );

  app.post<{ Params: IdParams }>("/tournaments/:id/start", auth, async (request) =>
    opts.service.start(tokenPayload(request).profileId, request.params.id),
  );

  app.post<{ Params: IdParams }>("/tournaments/:id/complete", auth, async (request) =>
    opts.service.complete(tokenPayload(request).profileId, request.params.id),
  );

  // ---- invites / participants ----
  app.get<{ Params: IdParams }>("/tournaments/:id/invite", auth, async (request) =>
    opts.service.invite(tokenPayload(request).profileId, request.params.id),
  );

  app.post<{ Params: IdParams }>("/tournaments/:id/invite/revoke", auth, async (request) =>
    opts.service.revokeInvite(tokenPayload(request).profileId, request.params.id),
  );

  app.get<{ Params: IdParams }>("/tournaments/:id/participants", auth, async (request) =>
    opts.service.participants(request.params.id),
  );

  app.delete<{ Params: IdParams }>("/tournaments/:id/participants/me", auth, async (request) =>
    opts.service.leave(tokenPayload(request).profileId, request.params.id),
  );

  app.patch<{ Params: ParticipantParams; Body: { status?: unknown } }>(
    "/tournaments/:id/participants/:pid",
    auth,
    async (request) => opts.service.updateParticipant(
      tokenPayload(request).profileId,
      request.params.id,
      request.params.pid,
      request.body?.status,
    ),
  );

  // ---- rounds / matches ----
  app.get<{ Params: IdParams }>("/tournaments/:id/rounds", auth, async (request) =>
    opts.service.rounds(request.params.id),
  );

  app.get<{ Params: IdParams; Querystring: { round?: string } }>("/tournaments/:id/matches", auth, async (request) =>
    opts.service.matches(request.params.id, request.query.round),
  );

  app.get<{ Params: IdParams }>("/tournaments/:id/matches/mine", auth, async (request) =>
    opts.service.myMatches(tokenPayload(request).profileId, request.params.id),
  );

  app.post<{ Params: RoundParams; Body: { fromRound?: unknown } }>(
    "/tournaments/:id/rounds/:rid/regenerate",
    auth,
    async (request) => opts.service.regenerate(
      tokenPayload(request).profileId,
      request.params.id,
      request.params.rid,
      request.body ?? {},
    ),
  );

  app.get<{ Params: IdParams }>("/tournaments/:id/history/partners", auth, async (request) =>
    opts.service.history(request.params.id).partners,
  );

  app.get<{ Params: IdParams }>("/tournaments/:id/history/opponents", auth, async (request) =>
    opts.service.history(request.params.id).opponents,
  );

  // ---- scoring ----
  app.get<{ Params: MatchParams }>("/matches/:id", auth, async (request) => opts.service.matchDetail(request.params.id));

  app.post<{ Params: MatchParams }>("/matches/:id/start", auth, async (request) =>
    opts.service.startMatch(tokenPayload(request).profileId, request.params.id),
  );

  app.post<{ Params: MatchParams; Body: { team?: unknown } }>("/matches/:id/score", auth, async (request) =>
    opts.service.scorePoint(
      tokenPayload(request).profileId,
      request.params.id,
      request.body ?? {},
      assertClientEventId(request.headers["x-client-event-id"]),
    ),
  );

  app.post<{ Params: MatchParams }>("/matches/:id/undo", auth, async (request) =>
    opts.service.undoScore(
      tokenPayload(request).profileId,
      request.params.id,
      assertClientEventId(request.headers["x-client-event-id"]),
    ),
  );

  app.post<{ Params: MatchParams }>("/matches/:id/end", auth, async (request) =>
    opts.service.endMatch(tokenPayload(request).profileId, request.params.id),
  );

  app.post<{ Params: MatchParams }>("/matches/:id/confirm", auth, async (request) =>
    opts.service.confirmMatch(tokenPayload(request).profileId, request.params.id),
  );

  app.post<{ Params: MatchParams }>("/matches/:id/dispute", auth, async (request) =>
    opts.service.disputeMatch(tokenPayload(request).profileId, request.params.id),
  );

  app.get<{ Params: MatchParams }>("/matches/:id/events", auth, async (request) =>
    opts.service.matchDetail(request.params.id).events,
  );

  // ---- standings / report ----
  app.get<{ Params: IdParams }>("/tournaments/:id/standings", auth, async (request) =>
    opts.service.standings(request.params.id),
  );

  app.get<{ Params: IdParams }>("/tournaments/:id/standings/snapshots", auth, async (request) =>
    opts.service.snapshots(request.params.id),
  );

  app.post<{ Params: IdParams }>("/tournaments/:id/standings/recalculate", auth, async (request) =>
    opts.service.recalculateStandings(tokenPayload(request).profileId, request.params.id),
  );

  app.get<{ Params: IdParams }>("/tournaments/:id/report", auth, async (request) =>
    opts.service.report(request.params.id),
  );
}
