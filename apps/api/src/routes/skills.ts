import type { FastifyInstance } from "fastify";
import type { SkillService } from "../services/skillService.js";

interface SkillRoutesOptions {
  service: SkillService;
}

interface SkillsQuery {
  category?: string;
}

interface SkillParams {
  id: string;
}

export async function skillRoutes(
  app: FastifyInstance,
  opts: SkillRoutesOptions,
): Promise<void> {
  // 12 个分类列表
  app.get("/skill-categories", async () => opts.service.listCategories());

  // 动作库筛选（分类）
  app.get<{ Querystring: SkillsQuery }>("/skills", async (request) => {
    return opts.service.listSkills(request.query.category);
  });

  // 动作详情
  app.get<{ Params: SkillParams }>("/skills/:id", async (request, reply) => {
    const skill = await opts.service.getSkill(request.params.id);
    if (!skill) {
      reply.code(404);
      return {
        error: { code: "NOT_FOUND", message: `skill ${request.params.id} not found` },
      };
    }
    return skill;
  });
}
