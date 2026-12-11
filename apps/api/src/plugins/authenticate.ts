import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../errors.js";
import type { AuthService } from "../services/authService.js";

export interface TokenPayload {
  sub: string;
  profileId: string;
  jti: string;
}

export type Authenticate = (request: FastifyRequest, reply: FastifyReply) => Promise<void>;

export function createAuthenticate(service: AuthService): Authenticate {
  return async (request) => {
    try {
      await request.jwtVerify();
    } catch {
      throw new AppError(401, "UNAUTHORIZED", "请先登录");
    }
    const payload = request.user as TokenPayload;
    if (!payload.sub || !payload.profileId || !payload.jti || !service.validateSession(payload.jti, payload.sub)) {
      throw new AppError(401, "UNAUTHORIZED", "登录状态已失效，请重新登录");
    }
  };
}

export function tokenPayload(request: FastifyRequest): TokenPayload {
  return request.user as TokenPayload;
}
