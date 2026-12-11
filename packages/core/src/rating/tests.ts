export interface SkillTestDefinition {
  id: string;
  skillId: string;
  nameZh: string;
  nameEn: string;
  instructions: string;
  recommendedAttempts: number;
  difficulty: number;
  version: string;
}

export const SKILL_TESTS: SkillTestDefinition[] = [
  {
    id: "test_serve_deep_v1",
    skillId: "sk_serve_deep",
    nameZh: "深区发球落点测试",
    nameEn: "Deep Serve Placement Test",
    instructions: "在单打边线与底线围成的深区目标内发球，记录有效落入目标区域的球数。",
    recommendedAttempts: 10,
    difficulty: 2,
    version: "test-v1",
  },
  {
    id: "test_return_deep_v1",
    skillId: "sk_return_deep",
    nameZh: "深区接发测试",
    nameEn: "Deep Return Test",
    instructions: "接稳定喂球，将球回到对方后半场目标区，记录成功球数。",
    recommendedAttempts: 10,
    difficulty: 2,
    version: "test-v1",
  },
  {
    id: "test_ground_fh_v1",
    skillId: "sk_ground_fh",
    nameZh: "正手底线稳定测试",
    nameEn: "Forehand Groundstroke Consistency Test",
    instructions: "在底线正手位连续击打过网并落入单打界内，记录成功球数。",
    recommendedAttempts: 20,
    difficulty: 2,
    version: "test-v1",
  },
  {
    id: "test_dink_basic_v1",
    skillId: "sk_dink_basic",
    nameZh: "基础 Dink 连续落点测试",
    nameEn: "Basic Dink Consistency Test",
    instructions: "在厨房线进行直线 Dink，球过网并落入对方厨房记为成功。",
    recommendedAttempts: 20,
    difficulty: 2,
    version: "test-v1",
  },
  {
    id: "test_drop_3rd_v1",
    skillId: "sk_drop_3rd",
    nameZh: "第三拍 Drop 落点测试",
    nameEn: "Third Shot Drop Placement Test",
    instructions: "从底线接喂球执行第三拍 Drop，过网并落入厨房目标区记为成功。",
    recommendedAttempts: 10,
    difficulty: 3,
    version: "test-v1",
  },
  {
    id: "test_drive_basic_v1",
    skillId: "sk_drive_basic",
    nameZh: "基础 Drive 目标测试",
    nameEn: "Basic Drive Target Test",
    instructions: "对适合进攻的喂球执行 Drive，过网并落入指定目标区记为成功。",
    recommendedAttempts: 10,
    difficulty: 3,
    version: "test-v1",
  },
  {
    id: "test_volley_basic_v1",
    skillId: "sk_volley_basic",
    nameZh: "基础截击稳定测试",
    nameEn: "Basic Volley Consistency Test",
    instructions: "在厨房线外接稳定喂球截击，过网并落入对方界内记为成功。",
    recommendedAttempts: 10,
    difficulty: 3,
    version: "test-v1",
  },
  {
    id: "test_reset_basic_v1",
    skillId: "sk_reset_basic",
    nameZh: "防守 Reset 测试",
    nameEn: "Defensive Reset Test",
    instructions: "在过渡区处理进攻喂球，将球柔和地回到对方厨房记为成功。",
    recommendedAttempts: 10,
    difficulty: 4,
    version: "test-v1",
  },
];
