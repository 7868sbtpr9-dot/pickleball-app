import type { FastifyInstance } from "fastify";
import type { Authenticate } from "../plugins/authenticate.js";
import { tokenPayload } from "../plugins/authenticate.js";
import type { AuthService } from "../services/authService.js";
import type { AuthUser } from "../repositories/authRepository.js";

interface AuthRoutesOptions {
  service: AuthService;
  authenticate: Authenticate;
}

export async function authRoutes(app: FastifyInstance, opts: AuthRoutesOptions): Promise<void> {
  const issueToken = (user: AuthUser): { token: string; user: AuthUser } => {
    const session = opts.service.openSession(user.id);
    const token = app.jwt.sign(
      { sub: user.id, profileId: user.profile.id, jti: session.id },
      { expiresIn: "7d" },
    );
    return { token, user };
  };

  app.post<{
    Body: { email: unknown; password: unknown; nickname: unknown };
  }>("/auth/register", async (request, reply) => {
    const user = await opts.service.register(request.body);
    reply.code(201);
    return issueToken(user);
  });

  app.post<{ Body: { email: unknown; password: unknown } }>(
    "/auth/login",
    async (request) => issueToken(await opts.service.login(request.body)),
  );

  app.get("/auth/me", { preHandler: opts.authenticate }, async (request) => {
    return opts.service.getMe(tokenPayload(request).sub);
  });

  app.post("/auth/logout", { preHandler: opts.authenticate }, async (request, reply) => {
    opts.service.logout(tokenPayload(request).jti);
    reply.code(204);
  });

  app.get("/profiles/me", { preHandler: opts.authenticate }, async (request) => {
    return opts.service.getMe(tokenPayload(request).sub).profile;
  });

  app.patch<{
    Body: { displayName: unknown; experienceYears: unknown; trainingGoal: unknown };
  }>("/profiles/me", { preHandler: opts.authenticate }, async (request) => {
    return opts.service.updateProfile(tokenPayload(request).sub, request.body);
  });
}
