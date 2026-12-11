import type { TrainingDrill } from "../domain/types.js";

/** Versioned seed content; runtime sessions always reference these stable IDs. */
export const TRAINING_DRILLS: TrainingDrill[] = [
  {
    id: "drill_serve_deep_targets", skillId: "sk_serve_deep", name: "深区发球落点", nameZh: "深区发球落点", nameEn: "Deep Serve Targets",
    purpose: "稳定把球发到后场两角，为第三拍争取主动。", applicableLevels: ["2.5", "3.0", "3.5"], durationMin: 15,
    equipment: "球拍、20 个球、落点标志", needsPartner: false, needsCourt: true, difficulty: 2, repetitions: 20,
    successCriteria: "20 球中至少 14 球落入后场目标区。", commonErrors: ["只追求力量导致下网", "抛球位置每次不同"], progression: "加入内外角交替与接发模拟。",
    goalKeywords: ["发球", "深区", "serve"], steps: [
      { id: "serve-targets-1", sortOrder: 1, instruction: "无球完成 5 次稳定抛球与随挥。", durationMin: 3 },
      { id: "serve-targets-2", sortOrder: 2, instruction: "向反手后场目标区连续发 10 球并记录落点。", durationMin: 6, repetitions: 10 },
      { id: "serve-targets-3", sortOrder: 3, instruction: "向正手后场目标区发 10 球，复盘失误方向。", durationMin: 6, repetitions: 10 },
    ], status: "published", version: "drill-v1",
  },
  {
    id: "drill_serve_shadow", skillId: "sk_serve_deep", name: "发球节奏影子练习", nameZh: "发球节奏影子练习", nameEn: "Serve Shadow Rhythm",
    purpose: "在没有球场时固定抛球、转体和随挥节奏。", applicableLevels: ["2.0", "2.5", "3.0"], durationMin: 8,
    equipment: "球拍、1 个球、平整空间", needsPartner: false, needsCourt: false, difficulty: 1, repetitions: 20,
    successCriteria: "20 次动作中至少 16 次保持相同抛球位置与平衡。", commonErrors: ["随挥后失去平衡", "抛球过高"],
    goalKeywords: ["发球", "动作", "serve"], steps: [
      { id: "serve-shadow-1", sortOrder: 1, instruction: "慢速分解准备、抛球和转体动作 5 次。", durationMin: 2, repetitions: 5 },
      { id: "serve-shadow-2", sortOrder: 2, instruction: "按固定口令完成 10 次完整影子发球。", durationMin: 4, repetitions: 10 },
      { id: "serve-shadow-3", sortOrder: 3, instruction: "录制或自查最后 5 次动作的一致性。", durationMin: 2, repetitions: 5 },
    ], status: "published", version: "drill-v1",
  },
  {
    id: "drill_return_deep_targets", skillId: "sk_return_deep", name: "接发深区与上网", nameZh: "接发深区与上网", nameEn: "Deep Return and Approach",
    purpose: "接发回到深区，并在击球后及时移动到厨房线。", applicableLevels: ["2.5", "3.0", "3.5"], durationMin: 18,
    equipment: "球拍、球、搭档或发球机", needsPartner: true, needsCourt: true, difficulty: 2, repetitions: 20,
    successCriteria: "20 次接发至少 14 次深入后场，且击球后完成上网移动。", commonErrors: ["接发过短", "击球后停在底线"], progression: "让搭档随机改变发球落点。",
    goalKeywords: ["接发", "return", "上网"], steps: [
      { id: "return-targets-1", sortOrder: 1, instruction: "确认准备站位并练习 5 次分腿垫步。", durationMin: 3 },
      { id: "return-targets-2", sortOrder: 2, instruction: "接 10 个发球，优先回到中路深区。", durationMin: 8, repetitions: 10 },
      { id: "return-targets-3", sortOrder: 3, instruction: "再接 10 球，击球后随球移动到厨房线。", durationMin: 7, repetitions: 10 },
    ], status: "published", version: "drill-v1",
  },
  {
    id: "drill_return_split_timing", skillId: "sk_return_deep", name: "接发分腿垫步节奏", nameZh: "接发分腿垫步节奏", nameEn: "Return Split-Step Timing",
    purpose: "通过无球模拟建立对手触球时分腿垫步的节奏。", applicableLevels: ["2.0", "2.5", "3.0"], durationMin: 10,
    equipment: "球拍、计时器", needsPartner: false, needsCourt: false, difficulty: 1, repetitions: 24,
    successCriteria: "24 次模拟中至少 20 次在口令瞬间轻落地并快速启动。", commonErrors: ["垫步过高", "落地后重心后仰"],
    goalKeywords: ["接发", "步法", "return"], steps: [
      { id: "return-split-1", sortOrder: 1, instruction: "原地小垫步与四种方向启动各 3 次。", durationMin: 3, repetitions: 12 },
      { id: "return-split-2", sortOrder: 2, instruction: "听随机口令完成 12 次接发影子动作。", durationMin: 7, repetitions: 12 },
    ], status: "published", version: "drill-v1",
  },
  {
    id: "drill_ground_fh_wall", skillId: "sk_ground_fh", name: "正手击球墙面控制", nameZh: "正手击球墙面控制", nameEn: "Forehand Wall Control",
    purpose: "用连续轻击固定正手击球点和拍面方向。", applicableLevels: ["2.0", "2.5", "3.0"], durationMin: 12,
    equipment: "球拍、球、安全墙面", needsPartner: false, needsCourt: false, difficulty: 1, repetitions: 30,
    successCriteria: "完成 3 组 10 球，每组至少 7 球连续受控击中墙面目标。", commonErrors: ["引拍过大", "只用手臂发力"], progression: "交替目标高度并加入侧向移动。",
    goalKeywords: ["正手", "底线", "forehand"], steps: [
      { id: "ground-wall-1", sortOrder: 1, instruction: "近墙轻击 10 球，找到身体侧前方击球点。", durationMin: 4, repetitions: 10 },
      { id: "ground-wall-2", sortOrder: 2, instruction: "后退一步完成两组 10 球并记录连续次数。", durationMin: 8, repetitions: 20 },
    ], status: "published", version: "drill-v1",
  },
  {
    id: "drill_dink_crosscourt", skillId: "sk_dink_basic", name: "斜线 Dink 稳定相持", nameZh: "斜线 Dink 稳定相持", nameEn: "Crosscourt Dink Rally",
    purpose: "控制过网高度和落点，延长厨房线相持。", applicableLevels: ["2.5", "3.0", "3.5"], durationMin: 15,
    equipment: "球拍、球、搭档", needsPartner: true, needsCourt: true, difficulty: 2, repetitions: 40,
    successCriteria: "4 组 10 球中至少 3 组完成 8 次连续有效相持。", commonErrors: ["拍面打开过多", "身体重心升高"], progression: "相持中加入一拍变直线。",
    goalKeywords: ["dink", "网前", "厨房", "软球"], steps: [
      { id: "dink-cross-1", sortOrder: 1, instruction: "近网原地轻送 10 球，保持低重心。", durationMin: 3, repetitions: 10 },
      { id: "dink-cross-2", sortOrder: 2, instruction: "完成 3 组斜线相持，每组目标连续 10 球。", durationMin: 12, repetitions: 30 },
    ], status: "published", version: "drill-v1",
  },
  {
    id: "drill_dink_wall", skillId: "sk_dink_basic", name: "Dink 墙面触感", nameZh: "Dink 墙面触感", nameEn: "Dink Wall Touch",
    purpose: "在墙面低目标上练习柔和拍面与短距离控制。", applicableLevels: ["2.0", "2.5", "3.0"], durationMin: 10,
    equipment: "球拍、球、墙面目标贴", needsPartner: false, needsCourt: false, difficulty: 1, repetitions: 30,
    successCriteria: "30 球中至少 21 球轻击到墙面低目标区。", commonErrors: ["手腕甩动", "击球力量过大"],
    goalKeywords: ["dink", "网前", "软球"], steps: [
      { id: "dink-wall-1", sortOrder: 1, instruction: "近距离连续轻击 10 球，保持拍面稳定。", durationMin: 4, repetitions: 10 },
      { id: "dink-wall-2", sortOrder: 2, instruction: "左右移动各完成 10 球，记录目标命中。", durationMin: 6, repetitions: 20 },
    ], status: "published", version: "drill-v1",
  },
  {
    id: "drill_drop_3rd_targets", skillId: "sk_drop_3rd", name: "第三拍 Drop 落点与上网", nameZh: "第三拍 Drop 落点与上网", nameEn: "Third-Shot Drop and Approach",
    purpose: "从过渡区把球送入厨房，并在击球后安全上网。", applicableLevels: ["3.0", "3.5", "4.0"], durationMin: 20,
    equipment: "球拍、球、搭档、落点标志", needsPartner: true, needsCourt: true, difficulty: 3, repetitions: 24,
    successCriteria: "24 球中至少 14 球落入厨房目标区，且无不合理抢网。", commonErrors: ["拍面过平导致下网", "击球后未观察就冲网"], progression: "由定点喂球改为深浅随机喂球。",
    goalKeywords: ["第三拍", "drop", "过渡", "上网"], steps: [
      { id: "drop-targets-1", sortOrder: 1, instruction: "在过渡区慢速完成 6 次无球卸力动作。", durationMin: 4, repetitions: 6 },
      { id: "drop-targets-2", sortOrder: 2, instruction: "定点喂球完成 12 个 Drop，记录过网与落点。", durationMin: 8, repetitions: 12 },
      { id: "drop-targets-3", sortOrder: 3, instruction: "再完成 12 球，击球后根据质量分步上网。", durationMin: 8, repetitions: 12 },
    ], status: "published", version: "drill-v1",
  },
  {
    id: "drill_drop_shadow", skillId: "sk_drop_3rd", name: "Drop 卸力与移动影子练习", nameZh: "Drop 卸力与移动影子练习", nameEn: "Drop Soft-Hands Shadow",
    purpose: "无场地巩固开放拍面、向前送球和击球后移动。", applicableLevels: ["2.5", "3.0", "3.5"], durationMin: 10,
    equipment: "球拍、平整空间", needsPartner: false, needsCourt: false, difficulty: 2, repetitions: 24,
    successCriteria: "24 次动作中至少 18 次保持拍面角度、平衡和移动顺序。", commonErrors: ["向下切球过多", "跨步过大失去平衡"],
    goalKeywords: ["第三拍", "drop", "卸力"], steps: [
      { id: "drop-shadow-1", sortOrder: 1, instruction: "原地慢速完成 12 次开放拍面送球。", durationMin: 4, repetitions: 12 },
      { id: "drop-shadow-2", sortOrder: 2, instruction: "加入向前分步移动完成 12 次组合动作。", durationMin: 6, repetitions: 12 },
    ], status: "published", version: "drill-v1",
  },
  {
    id: "drill_drive_targets", skillId: "sk_drive_basic", name: "Drive 目标区进攻", nameZh: "Drive 目标区进攻", nameEn: "Drive Target Zones",
    purpose: "在合适高球上稳定进攻对手身体与空当。", applicableLevels: ["3.0", "3.5", "4.0"], durationMin: 15,
    equipment: "球拍、球、搭档、目标标志", needsPartner: true, needsCourt: true, difficulty: 3, repetitions: 20,
    successCriteria: "20 球中至少 13 球过网并进入目标区，失误能说明原因。", commonErrors: ["低球强行发力", "只追求球速"], progression: "Drive 后衔接上网与截击。",
    goalKeywords: ["drive", "抽球", "进攻"], steps: [
      { id: "drive-targets-1", sortOrder: 1, instruction: "定点高球完成 10 次七成力量 Drive。", durationMin: 7, repetitions: 10 },
      { id: "drive-targets-2", sortOrder: 2, instruction: "交替攻击身体与空当完成 10 球。", durationMin: 8, repetitions: 10 },
    ], status: "published", version: "drill-v1",
  },
  {
    id: "drill_volley_wall", skillId: "sk_volley_basic", name: "截击墙面反应", nameZh: "截击墙面反应", nameEn: "Volley Wall Reactions",
    purpose: "用短引拍和稳定拍面提升网前连续反应。", applicableLevels: ["2.5", "3.0", "3.5"], durationMin: 12,
    equipment: "球拍、球、安全墙面", needsPartner: false, needsCourt: false, difficulty: 2, repetitions: 30,
    successCriteria: "3 组 10 球至少两组连续命中墙面目标 7 次。", commonErrors: ["向后引拍过大", "手腕后翻"], progression: "缩短墙面距离并交替正反手。",
    goalKeywords: ["截击", "volley", "网前"], steps: [
      { id: "volley-wall-1", sortOrder: 1, instruction: "正手短引拍轻挡 10 球。", durationMin: 4, repetitions: 10 },
      { id: "volley-wall-2", sortOrder: 2, instruction: "反手与正反手交替各完成 10 球。", durationMin: 8, repetitions: 20 },
    ], status: "published", version: "drill-v1",
  },
  {
    id: "drill_reset_transition", skillId: "sk_reset_basic", name: "受压 Reset 防守转换", nameZh: "受压 Reset 防守转换", nameEn: "Defensive Reset Transition",
    purpose: "在过渡区承受进攻时用卸力击球重新回到相持。", applicableLevels: ["3.0", "3.5", "4.0"], durationMin: 18,
    equipment: "球拍、球、搭档", needsPartner: true, needsCourt: true, difficulty: 4, repetitions: 20,
    successCriteria: "20 个受压迫球中至少 11 个 Reset 落入厨房并恢复准备站位。", commonErrors: ["重心直立", "被动时仍主动加力"], progression: "搭档随机改变进攻速度与落点。",
    goalKeywords: ["reset", "防守", "转换"], steps: [
      { id: "reset-transition-1", sortOrder: 1, instruction: "低速喂球完成 10 次中路卸力 Reset。", durationMin: 8, repetitions: 10 },
      { id: "reset-transition-2", sortOrder: 2, instruction: "提高喂球速度完成 10 球并快速回位。", durationMin: 10, repetitions: 10 },
    ], status: "published", version: "drill-v1",
  },
];
