import type { Skill, SkillCategory } from "./types";

// 12 个技术分类（与产品规划一致）
export const CATEGORIES: SkillCategory[] = [
  { id: "cat_serve", code: "serve", nameZh: "发球", nameEn: "Serve", sortOrder: 1, description: "发球是每一分的开始，决定回合的主动权。" },
  { id: "cat_return", code: "return", nameZh: "接发球", nameEn: "Return", sortOrder: 2, description: "接发球的目标是把球安全回到对方厨房线附近，夺回主动。" },
  { id: "cat_groundstrokes", code: "groundstrokes", nameZh: "底线击球", nameEn: "Groundstrokes", sortOrder: 3, description: "底线区域的正反手击球，是过渡与防守的基础。" },
  { id: "cat_dink", code: "dink", nameZh: "网前软球", nameEn: "Dink", sortOrder: 4, description: "厨房线附近的轻柔击球，是控制与相持的核心。" },
  { id: "cat_drop", code: "drop", nameZh: "第三拍及其他 Drop", nameEn: "Drop", sortOrder: 5, description: "把球轻柔落入对方厨房，是从底线过渡到网前的关键。" },
  { id: "cat_drive", code: "drive", nameZh: "进攻性抽球", nameEn: "Drive", sortOrder: 6, description: "平而快的进攻性击球，用于打破相持或直接得分。" },
  { id: "cat_volley", code: "volley", nameZh: "截击", nameEn: "Volley", sortOrder: 7, description: "球落地前在网前截击，是得分与压制的利器。" },
  { id: "cat_reset", code: "reset", nameZh: "防守转换", nameEn: "Reset", sortOrder: 8, description: "在被动时把球重新变回软球相持，扭转节奏。" },
  { id: "cat_lob_overhead", code: "lob_overhead", nameZh: "挑高球与高压球", nameEn: "Lob / Overhead", sortOrder: 9, description: "挑高球摆脱网前压制，高压球扣杀处理高球。" },
  { id: "cat_special", code: "special", nameZh: "特殊技术动作", nameEn: "Special Shots", sortOrder: 10, description: "Erne、Around-the-Post、Nasty Nelson 等特殊技术。" },
  { id: "cat_footwork", code: "footwork", nameZh: "步法", nameEn: "Footwork", sortOrder: 11, description: "分腿垫步、滑动、回位，是所有技术的底层支撑。" },
  { id: "cat_doubles_tactics", code: "doubles_tactics", nameZh: "双打战术和配合", nameEn: "Doubles Tactics", sortOrder: 12, description: "站位、沟通、轮转与搭档配合，决定双打上限。" },
];

// 首批技术动作（持续扩充至 80~100 个）
export const SKILLS: Skill[] = [
  // Serve
  {
    id: "sk_serve_deep", categoryId: "cat_serve", code: "deep_serve", nameZh: "深区发球", nameEn: "Deep Serve",
    intro: "把球发向对方底线附近，迫使接发方在底线接球。", purpose: "削弱接发质量，获得第三拍主动。",
    applicableLevels: ["2.5", "3.0", "3.5", "4.0"], difficulty: 2,
    commonErrors: ["发球落点过短", "抛球不稳定", "随挥不充分"],
    correction: ["瞄准对方后场两角", "固定抛球位置与高度", "完整随挥指向目标"],
    trainingMethods: ["目标区域发球（10 球一组）", "深区 vs 短区对比练习"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  {
    id: "sk_serve_placement", categoryId: "cat_serve", code: "serve_placement", nameZh: "发球落点控制", nameEn: "Serve Placement",
    intro: "根据对手站位选择发球落点（身体、正手、反手、外角）。", purpose: "制造接发失误或回球质量下降。",
    applicableLevels: ["3.0", "3.5", "4.0", "4.5"], difficulty: 3,
    commonErrors: ["只发向固定区域", "忽略对手站位变化"],
    correction: ["观察对手接球习惯", "变化内外角与身体"],
    trainingMethods: ["多落点交替发球", "针对特定对手的战术发球"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  // Return
  {
    id: "sk_return_deep", categoryId: "cat_return", code: "deep_return", nameZh: "深区接发", nameEn: "Deep Return",
    intro: "接发时把球回到对方底线深处。", purpose: "为自己争取上厨房线的时间。",
    applicableLevels: ["2.5", "3.0", "3.5"], difficulty: 2,
    commonErrors: ["接发太软过网", "急于进攻下网"],
    correction: ["优先深度而非角度", "充分引拍向前送"],
    trainingMethods: ["接发深区目标练习", "接发后上网衔接"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  {
    id: "sk_return_3rd_shot_setup", categoryId: "cat_return", code: "return_3rd_setup", nameZh: "为第三拍创造空间的接发", nameEn: "Return for Third-Shot Setup",
    intro: "接发到对手中路或弱侧，降低其第三拍质量。", purpose: "在厨房线相持中占优。",
    applicableLevels: ["3.5", "4.0", "4.5"], difficulty: 4,
    commonErrors: ["接发到对手正手强攻位", "缺乏变化"],
    correction: ["瞄准对手中路与反手", "旋转与节奏变化"],
    trainingMethods: ["针对性接发落点训练"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  // Groundstrokes
  {
    id: "sk_ground_fh", categoryId: "cat_groundstrokes", code: "forehand_ground", nameZh: "正手底线击球", nameEn: "Forehand Groundstroke",
    intro: "底线区域的正手击球，用于过渡与防守。", purpose: "稳定把球回到对方场地，避免非受迫失误。",
    applicableLevels: ["2.0", "2.5", "3.0"], difficulty: 1,
    commonErrors: ["拍面失控", "只用手臂不转体", "击球点太后"],
    correction: ["稳固手腕与拍面", "转体带动击球", "在身体侧前方击球"],
    trainingMethods: ["多球正手定点", "底线对拉稳定训练"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  {
    id: "sk_ground_bh", categoryId: "cat_groundstrokes", code: "backhand_ground", nameZh: "反手底线击球", nameEn: "Backhand Groundstroke",
    intro: "底线区域的反手击球，常被对手针对。", purpose: "弥补反手短板，减少被动。",
    applicableLevels: ["2.5", "3.0", "3.5"], difficulty: 2,
    commonErrors: ["反手切削过多", "转体不足导致发力散"],
    correction: ["双手反手握拍", "充分转体与随挥"],
    trainingMethods: ["反手多球定点", "反手直线/斜线练习"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  // Dink
  {
    id: "sk_dink_basic", categoryId: "cat_dink", code: "dink_basic", nameZh: "基础 Dink", nameEn: "Basic Dink",
    intro: "厨房线附近把球轻柔送过网，落入对方厨房。", purpose: "维持网前相持，等待对手失误。",
    applicableLevels: ["2.5", "3.0", "3.5"], difficulty: 2,
    commonErrors: ["Dink 过高被扑", "力度过大出界", "手腕松动"],
    correction: ["控制过网高度", "用腿部与身体控制力度", "稳定手腕"],
    trainingMethods: ["直线 Dink 相持", "斜线 Dink 相持"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  {
    id: "sk_dink_direction", categoryId: "cat_dink", code: "dink_direction", nameZh: "变线 Dink", nameEn: "Directional Dink",
    intro: "在相持中突然改变 Dink 线路攻击对手空当。", purpose: "打破平衡创造进攻机会。",
    applicableLevels: ["3.5", "4.0", "4.5"], difficulty: 4,
    commonErrors: ["变线意图明显", "变线时力度失控"],
    correction: ["保持动作一致性", "用拍面角度控制方向"],
    trainingMethods: ["直线转斜线 Dink", "攻击对手脚步移动方向"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  // Drop
  {
    id: "sk_drop_3rd", categoryId: "cat_drop", code: "third_shot_drop", nameZh: "第三拍 Drop", nameEn: "Third Shot Drop",
    intro: "接发后第三拍把球轻柔落入对方厨房。", purpose: "从底线安全上到厨房线，形成相持。",
    applicableLevels: ["3.0", "3.5", "4.0", "4.5"], difficulty: 3,
    commonErrors: ["Drop 过长被攻", "Drop 过短下网", "上网时机不对"],
    correction: ["控制过网高度与落点", "击球后立即向厨房线移动", "用开放拍面卸力"],
    trainingMethods: ["固定位置第三拍 Drop", "移动中 Drop", "Drop 落点目标训练"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  {
    id: "sk_drop_5th", categoryId: "cat_drop", code: "fifth_shot_drop", nameZh: "第五拍及后续 Drop", nameEn: "5th+ Shot Drop",
    intro: "相持中再次使用 Drop 重新获得上网或节奏控制。", purpose: "在多拍中重新夺回主动。",
    applicableLevels: ["3.5", "4.0", "4.5", "5.0"], difficulty: 4,
    commonErrors: ["被对手读出 Drop 意图", "连续 Drop 质量下降"],
    correction: ["与 Drive 交替使用", "保持动作隐蔽"],
    trainingMethods: ["Drop 与 Drive 组合练习"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  // Drive
  {
    id: "sk_drive_basic", categoryId: "cat_drive", code: "drive_basic", nameZh: "基础进攻抽球", nameEn: "Basic Drive",
    intro: "平而快的进攻性击球，瞄准对手空当或身体。", purpose: "打破相持或直接得分。",
    applicableLevels: ["3.0", "3.5", "4.0"], difficulty: 3,
    commonErrors: ["抽球出界", "过于追求力量失控", "选择球不对"],
    correction: ["控制落点优先于力量", "选择高球才抽", "随挥完整"],
    trainingMethods: ["定点抽球目标", "抽球后上网衔接"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  // Volley
  {
    id: "sk_volley_basic", categoryId: "cat_volley", code: "volley_basic", nameZh: "基础截击", nameEn: "Basic Volley",
    intro: "在厨房线附近球落地前截击。", purpose: "缩短回合、压制对手。",
    applicableLevels: ["3.0", "3.5", "4.0"], difficulty: 3,
    commonErrors: ["截击下网", "截击过高", "手腕后翻"],
    correction: ["稳固手腕", "拍面稍向上包球", "在身体前方触球"],
    trainingMethods: ["网前多球截击", "截击落点控制"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  // Reset
  {
    id: "sk_reset_basic", categoryId: "cat_reset", code: "reset_basic", nameZh: "防守性 Reset", nameEn: "Defensive Reset",
    intro: "在被对手压制时把球重新变回软球。", purpose: "从防守转回相持，避免失分。",
    applicableLevels: ["3.5", "4.0", "4.5"], difficulty: 4,
    commonErrors: ["Reset 过高被连续进攻", "惊慌发力出界"],
    correction: ["降低重心卸力", "把球回到中路深处", "快速回位"],
    trainingMethods: ["被攻后的 Reset 练习", "连续防守转换"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  // Lob / Overhead
  {
    id: "sk_lob_defensive", categoryId: "cat_lob_overhead", code: "defensive_lob", nameZh: "防守性挑高球", nameEn: "Defensive Lob",
    intro: "在网前被压制时把球挑高到对方底线。", purpose: "摆脱被动，争取回位时间。",
    applicableLevels: ["3.5", "4.0", "4.5"], difficulty: 4,
    commonErrors: ["挑高不够深被高压", "挑高出界"],
    correction: ["挑到对方底线两角", "充分上旋保证下落"],
    trainingMethods: ["挑高深度目标练习"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  {
    id: "sk_overhead", categoryId: "cat_lob_overhead", code: "overhead", nameZh: "高压球", nameEn: "Overhead Smash",
    intro: "处理对手挑高球的扣杀。", purpose: "直接得分或迫使对手防守。",
    applicableLevels: ["3.5", "4.0", "4.5", "5.0"], difficulty: 4,
    commonErrors: ["高压出界", "击球点太后", "没侧身"],
    correction: ["侧身对网", "在最高点前上方击球", "控制落点而非全力"],
    trainingMethods: ["喂高球高压练习", "高压落点目标"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  // Footwork
  {
    id: "sk_split_step", categoryId: "cat_footwork", code: "split_step", nameZh: "分腿垫步", nameEn: "Split Step",
    intro: "对手击球前的小幅起跳垫步，帮助快速启动。", purpose: "提升反应与移动效率。",
    applicableLevels: ["2.0", "2.5", "3.0", "3.5"], difficulty: 1,
    commonErrors: ["垫步时机不对", "垫步幅度过大"],
    correction: ["在对手触球瞬间垫步", "小而轻的垫步"],
    trainingMethods: ["对练中刻意加入分腿垫步", "节奏训练"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  // Doubles Tactics
  {
    id: "sk_doubles_positioning", categoryId: "cat_doubles_tactics", code: "doubles_positioning", nameZh: "双打基本站位", nameEn: "Doubles Positioning",
    intro: "两人一前一后或并排的基本站位与轮转。", purpose: "减少空当，提升配合。",
    applicableLevels: ["2.5", "3.0", "3.5"], difficulty: 2,
    commonErrors: ["两人站位重叠", "不随球轮转", "留下大空当"],
    correction: ["保持前后或并排合理间距", "随球路同步移动", "沟通补位"],
    trainingMethods: ["站位轮转多球", "双人配合练习"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  {
    id: "sk_doubles_communication", categoryId: "cat_doubles_tactics", code: "doubles_communication", nameZh: "双打沟通与配合", nameEn: "Doubles Communication",
    intro: "击球呼喊、补位提示与战术沟通。", purpose: "避免抢球漏球，提升默契。",
    applicableLevels: ["3.0", "3.5", "4.0"], difficulty: 2,
    commonErrors: ["中间球不喊", "沉默导致误会", "互不补位"],
    correction: ["中间球明确喊'我的'", "主动沟通补位", "每分后简短交流"],
    trainingMethods: ["配合沟通模拟比赛"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
  // Special
  {
    id: "sk_erne", categoryId: "cat_special", code: "erne", nameZh: "Erne", nameEn: "Erne",
    intro: "在网柱附近截击的进阶技术。", purpose: "缩短击球距离直接得分。",
    applicableLevels: ["4.0", "4.5", "5.0"], difficulty: 5,
    commonErrors: ["脚步踩进厨房违例", "时机判断错误"],
    correction: ["准确判断不进入 NVZ", "与搭档配合制造机会"],
    trainingMethods: ["步法与时机专项练习"],
    contentVersion: "v1", source: "USA Pickleball 公开资料整理",
  },
];
