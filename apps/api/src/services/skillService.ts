import type { Skill, SkillCategory } from "@pickleball/core";
import type { SkillRepository } from "../repositories/skillRepository.js";

/**
 * 业务编排层。当前为直通仓储，后续可在此加入缓存、权限、内容版本等逻辑。
 */
export class SkillService {
  constructor(private readonly repo: SkillRepository) {}

  listCategories(): Promise<SkillCategory[]> {
    return this.repo.listCategories();
  }

  listSkills(categoryId?: string): Promise<Skill[]> {
    return this.repo.listSkills(categoryId ? { categoryId } : undefined);
  }

  getSkill(id: string): Promise<Skill | undefined> {
    return this.repo.getSkill(id);
  }
}
