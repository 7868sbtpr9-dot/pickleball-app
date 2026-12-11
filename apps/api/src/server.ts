import { resolve } from "node:path";
import Fastify from "fastify";
import fastifyJwt from "@fastify/jwt";
import { CATEGORIES, SKILLS } from "@pickleball/core";
import { createDatabase } from "./db/database.js";
import { AppError } from "./errors.js";
import { createAuthenticate } from "./plugins/authenticate.js";
import { SqliteAssessmentRepository } from "./repositories/assessmentRepository.js";
import { SqliteAssessmentV2Repository } from "./repositories/assessmentV2Repository.js";
import { SqliteAuthRepository } from "./repositories/authRepository.js";
import { SqlitePeerAssessmentRepository } from "./repositories/peerAssessmentRepository.js";
import { InMemorySkillRepository } from "./repositories/skillRepository.js";
import { SqliteTrainingRepository } from "./repositories/trainingRepository.js";
import { SqliteTournamentRepository } from "./repositories/tournamentRepository.js";
import { assessmentRoutes } from "./routes/assessments.js";
import { assessmentV2Routes } from "./routes/assessmentV2.js";
import { authRoutes } from "./routes/auth.js";
import { healthRoutes } from "./routes/health.js";
import { peerAssessmentRoutes } from "./routes/peerAssessments.js";
import { skillRoutes } from "./routes/skills.js";
import { tournamentRoutes } from "./routes/tournaments.js";
import { trainingRoutes } from "./routes/training.js";
import { AssessmentService } from "./services/assessmentService.js";
import { AssessmentV2Service } from "./services/assessmentV2Service.js";
import { AuthService } from "./services/authService.js";
import { PeerAssessmentService } from "./services/peerAssessmentService.js";
import { SkillService } from "./services/skillService.js";
import { TournamentService } from "./services/tournamentService.js";
import { TrainingService } from "./services/trainingService.js";

export interface BuildServerOptions {
  databasePath?: string;
  jwtSecret?: string;
  logger?: boolean;
}

/** Controller → Service → Repository；评级只由服务端调用共享核心引擎。 */
export function buildServer(options: BuildServerOptions = {}) {
  const jwtSecret = options.jwtSecret ?? process.env.JWT_SECRET ?? "pickleball-development-secret-change-me";
  if (process.env.NODE_ENV === "production" && !options.jwtSecret && !process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is required in production");
  }

  const app = Fastify({ logger: options.logger ?? true });
  const db = createDatabase(
    options.databasePath ?? process.env.DATABASE_PATH ?? resolve(process.cwd(), "data/pickleball.db"),
  );
  const authRepository = new SqliteAuthRepository(db);
  const assessmentRepository = new SqliteAssessmentRepository(db);
  const assessmentV2Repository = new SqliteAssessmentV2Repository(db);
  const peerAssessmentRepository = new SqlitePeerAssessmentRepository(db);
  const skillRepository = new InMemorySkillRepository({ categories: CATEGORIES, skills: SKILLS });
  const trainingRepository = new SqliteTrainingRepository(db);
  const tournamentRepository = new SqliteTournamentRepository(db);

  const authService = new AuthService(authRepository);
  const assessmentService = new AssessmentService(assessmentRepository);
  const assessmentV2Service = new AssessmentV2Service(assessmentV2Repository);
  const peerAssessmentService = new PeerAssessmentService(peerAssessmentRepository);
  const skillService = new SkillService(skillRepository);
  const trainingService = new TrainingService(trainingRepository, assessmentRepository);
  const tournamentService = new TournamentService(tournamentRepository);
  const authenticate = createAuthenticate(authService);

  app.register(fastifyJwt, { secret: jwtSecret });
  app.addHook("onClose", async () => db.close());
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      reply.code(error.statusCode).send({ error: { code: error.code, message: error.message } });
      return;
    }
    request.log.error(error);
    reply.code(500).send({ error: { code: "INTERNAL_ERROR", message: "服务器处理请求失败" } });
  });

  app.register(
    async (instance) => {
      instance.register(healthRoutes);
      instance.register(skillRoutes, { service: skillService });
      instance.register(authRoutes, { service: authService, authenticate });
      instance.register(assessmentRoutes, { service: assessmentService, authenticate });
      instance.register(assessmentV2Routes, { service: assessmentV2Service, authenticate });
      instance.register(peerAssessmentRoutes, { service: peerAssessmentService, authenticate });
      instance.register(trainingRoutes, { service: trainingService, authenticate });
      instance.register(tournamentRoutes, { service: tournamentService, authenticate });
    },
    { prefix: "/api/v1" },
  );

  return app;
}
