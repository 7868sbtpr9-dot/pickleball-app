// 技术动作内容的数据类型（前后端共享，与 API 返回结构对齐）
export interface SkillCategory {
  id: string;
  code: string;
  nameZh: string;
  nameEn: string;
  sortOrder: number;
  description: string;
}

export interface Skill {
  id: string;
  categoryId: string;
  code: string;
  nameZh: string;
  nameEn: string;
  intro: string;
  purpose: string;
  applicableLevels: string[];
  difficulty: number; // 1..5
  commonErrors: string[];
  correction: string[];
  trainingMethods: string[];
  contentVersion: string;
  source: string;
}
