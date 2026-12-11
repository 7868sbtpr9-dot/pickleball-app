import type { Skill, SkillCategory } from "@pickleball/core";

/**
 * 技术动作内容的持久化抽象。
 * Phase 1 使用内存实现（种子数据）；生产环境由 PostgreSQL 实现替换，
 * Service 层与 Controller 层无需改动。
 */
export interface SkillRepository {
  listCategories(): Promise<SkillCategory[]>;
  listSkills(filter?: { categoryId?: string }): Promise<Skill[]>;
  getSkill(id: string): Promise<Skill | undefined>;
}

interface SeedData {
  categories: SkillCategory[];
  skills: Skill[];
}

export class InMemorySkillRepository implements SkillRepository {
  private readonly categories: SkillCategory[];
  private readonly skills: Skill[];

  constructor(seed: SeedData) {
    // 分类按 sortOrder 排序后冻结，避免外部修改内部状态
    this.categories = [...seed.categories].sort((a, b) => a.sortOrder - b.sortOrder);
    this.skills = [...seed.skills];
  }

  async listCategories(): Promise<SkillCategory[]> {
    return this.categories;
  }

  async listSkills(filter?: { categoryId?: string }): Promise<Skill[]> {
    if (!filter?.categoryId) return this.skills;
    return this.skills.filter((s) => s.categoryId === filter.categoryId);
  }

  async getSkill(id: string): Promise<Skill | undefined> {
    return this.skills.find((s) => s.id === id);
  }
}
