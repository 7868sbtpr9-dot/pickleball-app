import { CATEGORIES } from "./seed";
import type { SkillCategory } from "./types";

export type AssessmentItemKind = "core" | "normal" | "advanced";

export interface AssessmentItemV2 {
  id: string;
  code: string;
  categoryId: string;
  nameZh: string;
  nameEn: string;
  description: string;
  difficulty: number;
  isCore: boolean;
  isAdvanced: boolean;
  relatedSkillId: string;
}

export const ASSESSMENT_VERSION_V2 = "assessment-v2.0";

export const ASSESSMENT_CATEGORIES_V2: SkillCategory[] = CATEGORIES;

type ItemSeed = readonly [code: string, zh: string, en: string, difficulty: number, kind: AssessmentItemKind];

interface CategorySeed {
  categoryId: string;
  relatedSkillId: string;
  items: ItemSeed[];
}

const GROUPS: CategorySeed[] = [
  {
    categoryId: "cat_serve",
    relatedSkillId: "sk_serve_deep",
    items: [
      ["A01", "发球基本动作", "Basic Serve Motion", 1, "core"],
      ["A02", "正手发球", "Forehand Serve", 1, "core"],
      ["A03", "发球深度", "Serve Depth", 2, "core"],
      ["A04", "发球方向控制", "Serve Direction", 3, "core"],
      ["A05", "发球高度与弧线", "Serve Height & Arc", 3, "normal"],
      ["A06", "发球力量控制", "Serve Power Control", 3, "normal"],
      ["A07", "发球旋转", "Serve Spin", 4, "advanced"],
      ["A08", "发球变化", "Serve Variation", 4, "normal"],
      ["A09", "发球稳定性", "Serve Consistency", 2, "core"],
      ["A10", "发球战术", "Serve Tactics", 4, "advanced"],
    ],
  },
  {
    categoryId: "cat_return",
    relatedSkillId: "sk_return_deep",
    items: [
      ["B01", "接发球准备姿势", "Return Ready Position", 1, "core"],
      ["B02", "正手接发球", "Forehand Return", 2, "core"],
      ["B03", "反手接发球", "Backhand Return", 2, "core"],
      ["B04", "接发球深度", "Return Depth", 2, "core"],
      ["B05", "接发球方向", "Return Direction", 3, "core"],
      ["B06", "接发球稳定性", "Return Consistency", 3, "core"],
      ["B07", "接发球移动能力", "Return on the Move", 3, "normal"],
      ["B08", "接发球战术", "Return Tactics", 4, "advanced"],
    ],
  },
  {
    categoryId: "cat_groundstrokes",
    relatedSkillId: "sk_ground_fh",
    items: [
      ["C01", "正手底线击球", "Forehand Groundstroke", 2, "core"],
      ["C02", "反手底线击球", "Backhand Groundstroke", 2, "core"],
      ["C03", "正手击球稳定性", "Forehand Consistency", 2, "core"],
      ["C04", "反手击球稳定性", "Backhand Consistency", 3, "core"],
      ["C05", "击球深度控制", "Depth Control", 3, "core"],
      ["C06", "击球方向控制", "Direction Control", 3, "core"],
      ["C07", "移动中击球", "Groundstroke on the Move", 4, "normal"],
      ["C08", "击球节奏控制", "Tempo Control", 4, "advanced"],
    ],
  },
  {
    categoryId: "cat_dink",
    relatedSkillId: "sk_dink_basic",
    items: [
      ["D01", "正手 Dink", "Forehand Dink", 2, "core"],
      ["D02", "反手 Dink", "Backhand Dink", 2, "core"],
      ["D03", "正手斜线 Dink", "Forehand Crosscourt Dink", 3, "normal"],
      ["D04", "反手斜线 Dink", "Backhand Crosscourt Dink", 3, "normal"],
      ["D05", "直线 Dink", "Straight Dink", 3, "normal"],
      ["D06", "中路 Dink", "Middle Dink", 3, "normal"],
      ["D07", "Dink 深度控制", "Dink Depth", 3, "core"],
      ["D08", "Dink 连续稳定性", "Dink Consistency", 3, "core"],
      ["D09", "移动中 Dink", "Dink on the Move", 4, "normal"],
      ["D10", "Dink 变速", "Dink Pace Change", 4, "advanced"],
      ["D11", "攻击性 Dink", "Aggressive Dink", 4, "advanced"],
      ["D12", "Dink 战术", "Dink Tactics", 4, "advanced"],
    ],
  },
  {
    categoryId: "cat_drop",
    relatedSkillId: "sk_drop_3rd",
    items: [
      ["E01", "正手 Drop", "Forehand Drop", 3, "core"],
      ["E02", "反手 Drop", "Backhand Drop", 3, "core"],
      ["E03", "第三拍 Drop", "Third Shot Drop", 3, "core"],
      ["E04", "第五拍 Drop", "Fifth Shot Drop", 4, "normal"],
      ["E05", "Drop 弧线控制", "Drop Arc", 3, "core"],
      ["E06", "Drop 落点控制", "Drop Placement", 3, "core"],
      ["E07", "Drop 深度控制", "Drop Depth", 4, "normal"],
      ["E08", "移动中 Drop", "Drop on the Move", 4, "normal"],
      ["E09", "Drop 连续稳定性", "Drop Consistency", 3, "core"],
      ["E10", "Drop 战术选择", "Drop Decision", 4, "advanced"],
    ],
  },
  {
    categoryId: "cat_drive",
    relatedSkillId: "sk_drive_basic",
    items: [
      ["F01", "正手 Drive", "Forehand Drive", 2, "core"],
      ["F02", "反手 Drive", "Backhand Drive", 3, "core"],
      ["F03", "Drive 力量控制", "Drive Power", 3, "core"],
      ["F04", "Drive 方向控制", "Drive Direction", 3, "core"],
      ["F05", "Drive 深度控制", "Drive Depth", 4, "normal"],
      ["F06", "Drive 稳定性", "Drive Consistency", 3, "core"],
      ["F07", "第三拍 Drive", "Third Shot Drive", 4, "normal"],
      ["F08", "Drive 后衔接", "Drive Transition", 4, "normal"],
      ["F09", "Drive 战术", "Drive Tactics", 4, "advanced"],
    ],
  },
  {
    categoryId: "cat_volley",
    relatedSkillId: "sk_volley_basic",
    items: [
      ["G01", "正手 Volley", "Forehand Volley", 2, "core"],
      ["G02", "反手 Volley", "Backhand Volley", 2, "core"],
      ["G03", "正手 Punch Volley", "Forehand Punch Volley", 3, "normal"],
      ["G04", "反手 Punch Volley", "Backhand Punch Volley", 3, "normal"],
      ["G05", "Volley 拍面控制", "Volley Paddle Control", 3, "core"],
      ["G06", "Volley 反应速度", "Volley Reaction", 4, "normal"],
      ["G07", "Volley 稳定性", "Volley Consistency", 3, "core"],
      ["G08", "Volley 落点控制", "Volley Placement", 4, "normal"],
      ["G09", "低位 Volley", "Low Volley", 3, "normal"],
      ["G10", "Volley 进攻选择", "Volley Selection", 4, "advanced"],
    ],
  },
  {
    categoryId: "cat_reset",
    relatedSkillId: "sk_reset_basic",
    items: [
      ["H01", "正手 Reset", "Forehand Reset", 3, "core"],
      ["H02", "反手 Reset", "Backhand Reset", 3, "core"],
      ["H03", "低位 Reset", "Low Reset", 4, "normal"],
      ["H04", "移动中 Reset", "Reset on the Move", 4, "normal"],
      ["H05", "Reset 拍面控制", "Reset Paddle Control", 3, "core"],
      ["H06", "Reset 落点控制", "Reset Placement", 3, "core"],
      ["H07", "连续 Reset", "Reset Consistency", 3, "core"],
      ["H08", "防守转进攻", "Defense to Offense", 4, "advanced"],
    ],
  },
  {
    categoryId: "cat_lob_overhead",
    relatedSkillId: "sk_volley_basic",
    items: [
      ["I01", "防守高球判断", "Lob Reading", 3, "core"],
      ["I02", "Lob 技术", "Lob Technique", 3, "core"],
      ["I03", "Lob 高度控制", "Lob Height", 3, "normal"],
      ["I04", "Lob 深度控制", "Lob Depth", 4, "normal"],
      ["I05", "Lob 战术", "Lob Tactics", 4, "advanced"],
      ["I06", "Overhead 基本动作", "Overhead Motion", 3, "core"],
      ["I07", "Overhead 落点控制", "Overhead Placement", 4, "normal"],
      ["I08", "Overhead 稳定性", "Overhead Consistency", 3, "normal"],
      ["I09", "高球移动能力", "Overhead Movement", 3, "normal"],
    ],
  },
  {
    categoryId: "cat_special",
    relatedSkillId: "sk_drive_basic",
    items: [
      ["J01", "ATP", "Around The Post", 5, "advanced"],
      ["J02", "Erne", "Erne", 5, "advanced"],
      ["J03", "Speed-up", "Speed-up", 4, "advanced"],
      ["J04", "Counter", "Counter", 4, "advanced"],
      ["J05", "Roll Volley", "Roll Volley", 4, "advanced"],
      ["J06", "反应性防守", "Reactive Defense", 4, "advanced"],
      ["J07", "复杂球处理", "Difficult Ball Handling", 4, "advanced"],
    ],
  },
  {
    categoryId: "cat_footwork",
    relatedSkillId: "sk_ground_fh",
    items: [
      ["K01", "基本站姿", "Ready Stance", 1, "core"],
      ["K02", "启动反应", "First Step", 2, "core"],
      ["K03", "左右横向移动", "Lateral Movement", 2, "core"],
      ["K04", "前后移动", "Forward & Back Movement", 2, "core"],
      ["K05", "分腿垫步", "Split Step", 3, "core"],
      ["K06", "击球前调整步", "Adjustment Steps", 3, "core"],
      ["K07", "击球后回位", "Recovery", 3, "core"],
      ["K08", "网前移动", "Kitchen Line Movement", 3, "normal"],
      ["K09", "底线到网前过渡", "Transition to Kitchen", 4, "normal"],
      ["K10", "身体平衡", "Balance", 3, "normal"],
      ["K11", "移动耐力", "Movement Endurance", 4, "normal"],
      ["K12", "场地覆盖", "Court Coverage", 4, "normal"],
    ],
  },
  {
    categoryId: "cat_doubles_tactics",
    relatedSkillId: "sk_dink_basic",
    items: [
      ["L01", "双打基本站位", "Doubles Positioning", 2, "core"],
      ["L02", "接发球后推进", "Advance After Return", 3, "core"],
      ["L03", "第三拍配合", "Third Shot Coordination", 3, "core"],
      ["L04", "同步移动", "Synchronized Movement", 3, "core"],
      ["L05", "中路球处理", "Middle Ball Coverage", 3, "core"],
      ["L06", "攻防转换", "Transition Coordination", 4, "normal"],
      ["L07", "进攻配合", "Offensive Coordination", 4, "normal"],
      ["L08", "防守配合", "Defensive Coordination", 4, "normal"],
      ["L09", "覆盖与补位", "Coverage & Switching", 4, "normal"],
      ["L10", "沟通能力", "Communication", 3, "normal"],
      ["L11", "战术阅读", "Tactical Reading", 4, "advanced"],
      ["L12", "伙伴适应", "Partner Adaptation", 4, "normal"],
    ],
  },
];

export const ASSESSMENT_ITEMS_V2: AssessmentItemV2[] = GROUPS.flatMap((group) =>
  group.items.map(([code, nameZh, nameEn, difficulty, kind]) => ({
    id: `v2_${code.toLowerCase()}`,
    code,
    categoryId: group.categoryId,
    nameZh,
    nameEn,
    description: `评估${nameZh}的动作质量与实战应用。`,
    difficulty,
    isCore: kind === "core",
    isAdvanced: kind === "advanced",
    relatedSkillId: group.relatedSkillId,
  })),
);

export const ASSESSMENT_ITEMS_BY_CATEGORY: Record<string, AssessmentItemV2[]> =
  Object.fromEntries(
    ASSESSMENT_CATEGORIES_V2.map((category) => [
      category.id,
      ASSESSMENT_ITEMS_V2.filter((item) => item.categoryId === category.id),
    ]),
  );

export interface AssessmentTestV2 {
  id: string;
  code: string;
  nameZh: string;
  nameEn: string;
  categoryId: string;
  instructions: string;
  defaultAttempts: number;
}

export const ASSESSMENT_TESTS_V2: AssessmentTestV2[] = [
  { id: "v2_t01", code: "T01", nameZh: "发球测试", nameEn: "Serve Test", categoryId: "cat_serve", instructions: "每侧各发 5 球，共 10 球，记录合法发球、深区命中和指定区域命中。", defaultAttempts: 10 },
  { id: "v2_t02", code: "T02", nameZh: "接发球测试", nameEn: "Return Test", categoryId: "cat_return", instructions: "稳定供球，正手接发 5 次、反手接发 5 次，记录成功与深区命中。", defaultAttempts: 10 },
  { id: "v2_t03", code: "T03", nameZh: "底线击球测试", nameEn: "Groundstroke Test", categoryId: "cat_groundstrokes", instructions: "正手 10 球、反手 10 球，回球落入指定底线区域视为成功。", defaultAttempts: 20 },
  { id: "v2_t04", code: "T04", nameZh: "Dink 连续稳定性测试", nameEn: "Dink Consistency Test", categoryId: "cat_dink", instructions: "网前连续 Dink，目标 20 次有效回合，记录非受迫失误。", defaultAttempts: 20 },
  { id: "v2_t05", code: "T05", nameZh: "Dink 方向控制测试", nameEn: "Dink Direction Test", categoryId: "cat_dink", instructions: "正手斜线、反手斜线、直线、中路各 5 球，共 20 球。", defaultAttempts: 20 },
  { id: "v2_t06", code: "T06", nameZh: "第三拍 Drop 测试", nameEn: "Third Shot Drop Test", categoryId: "cat_drop", instructions: "从底线完成第三拍 Drop，正反手各 5 球，记录过网、入 Kitchen 与被攻击。", defaultAttempts: 10 },
  { id: "v2_t07", code: "T07", nameZh: "Drive 测试", nameEn: "Drive Test", categoryId: "cat_drive", instructions: "正反手各 5 球，按指定目标区域击球。", defaultAttempts: 10 },
  { id: "v2_t08", code: "T08", nameZh: "Volley 测试", nameEn: "Volley Test", categoryId: "cat_volley", instructions: "网前连续供球，正反手各 10 球，记录有效截击与目标落点。", defaultAttempts: 20 },
  { id: "v2_t09", code: "T09", nameZh: "Reset 测试", nameEn: "Reset Test", categoryId: "cat_reset", instructions: "从过渡区供给不同难度进攻球，正反手各 5 球，处理到 Kitchen 为成功。", defaultAttempts: 10 },
  { id: "v2_t10", code: "T10", nameZh: "Lob 测试", nameEn: "Lob Test", categoryId: "cat_lob_overhead", instructions: "正反手各 5 球，目标为对方后场指定区域。", defaultAttempts: 10 },
  { id: "v2_t11", code: "T11", nameZh: "Overhead 测试", nameEn: "Overhead Test", categoryId: "cat_lob_overhead", instructions: "测试者提供高球，完成 10 次扣杀尝试。", defaultAttempts: 10 },
  { id: "v2_t12", code: "T12", nameZh: "步法移动测试", nameEn: "Footwork Test", categoryId: "cat_footwork", instructions: "设置多个移动目标点，记录完成时间、漏点、失衡与回位。", defaultAttempts: 10 },
  { id: "v2_t13", code: "T13", nameZh: "双打战术测试", nameEn: "Doubles Tactics Test", categoryId: "cat_doubles_tactics", instructions: "完成至少 10 个标准化双打情境判断或场上实操。", defaultAttempts: 10 },
  { id: "v2_t14", code: "T14", nameZh: "实战表现观察", nameEn: "Match Observation", categoryId: "cat_doubles_tactics", instructions: "记录至少 2 场有效双打比赛的技术事件与样本数量。", defaultAttempts: 2 },
];

export function findAssessmentItem(id: string): AssessmentItemV2 | undefined {
  return ASSESSMENT_ITEMS_V2.find((item) => item.id === id);
}
