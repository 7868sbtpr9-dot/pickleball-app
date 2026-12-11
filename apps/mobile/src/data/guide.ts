export interface GuideFact {
  label: string;
  value: string;
  hint?: string;
}

export interface GuideItem {
  title: string;
  text: string;
}

export type GuideBlock =
  | { kind: "facts"; items: GuideFact[] }
  | { kind: "list"; items: GuideItem[] }
  | { kind: "steps"; items: string[] }
  | { kind: "tip"; text: string };

export interface GuideSection {
  id: string;
  icon: string;
  title: string;
  en: string;
  summary: string;
  blocks: GuideBlock[];
}

export const QUICK_START = [
  { title: "下手发球，打对角", text: "球拍由下向上挥，击球点低于腰部，把球发到对角发球区。" },
  { title: "发球和回球都要先落地", text: "发球后接发球方必须先让球弹一次，回球后发球方也要等球弹一次，才能截击。" },
  { title: "11 分或 21 分", text: "传统 11 分制只有发球方得分；娱乐局常用 21 分直接得分制，每球都得分，先到目标分且净胜 2 分。" },
] as const;

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: "court",
    icon: "resize-outline",
    title: "场地与器材",
    en: "COURT & GEAR",
    summary: "一块羽毛球场大小的场地，一支无弦球拍，一颗带孔的球。",
    blocks: [
      {
        kind: "facts",
        items: [
          { label: "场地尺寸", value: "13.41 × 6.10 m", hint: "单打、双打使用同一块场地" },
          { label: "厨房区", value: "距网 2.13 m", hint: "球网两侧的非截击区" },
          { label: "球网高度", value: "中间 86 cm / 两侧 91 cm" },
          { label: "比赛用球", value: "直径约 7.4 cm", hint: "带孔塑料球，室内 40 孔、室外 26 孔" },
        ],
      },
      {
        kind: "list",
        items: [
          { title: "球拍", text: "硬质无弦球拍，比网球拍短、比乒乓球拍大，新手选轻一点的更好控球。" },
          { title: "球", text: "空心带孔塑料球，飞行速度比网球慢，风大的室外建议用孔更少的球。" },
          { title: "穿着", text: "穿有侧向支撑的网球鞋或羽毛球鞋，避免跑步鞋急停时打滑。" },
        ],
      },
      {
        kind: "tip",
        text: "第一次去球场，先沿边线走一圈，确认厨房线、发球区和底线，比直接开打更容易建立空间感。",
      },
    ],
  },
  {
    id: "scoring",
    icon: "calculator-outline",
    title: "计分规则",
    en: "SCORING",
    summary: "传统 11 分发球得分制，或 21 分直接得分制；先到目标分且领先 2 分获胜。",
    blocks: [
      {
        kind: "list",
        items: [
          { title: "11 分发球得分制", text: "传统 Side-out 规则，只有发球方赢下回合才加 1 分；先到 11 分且净胜 2 分获胜，10:10 后要打到 12:10、13:11 这样结束。" },
          { title: "21 分直接得分制", text: "娱乐局常见的 Rally 规则，每一球都得分，不论发球方还是接发方赢下回合都加 1 分；先到 21 分且净胜 2 分获胜，常见 30 分封顶。" },
          { title: "开赛前先确认", text: "两种都合法，关键是开赛前和对手确认目标分与计分方式；正式比赛多用 11 分发球得分制，平时娱乐局常用 21 分直接得分制。" },
          { title: "双打发球位", text: "发球方比分为偶数时在右侧发球，奇数时在左侧发球；报分时先报发球方比分，再报接发球方比分。" },
          { title: "比赛赛制", text: "业余比赛常见三局两胜，也可以约定一局定胜负；每局开始前重新确认用 11 分还是 21 分。" },
        ],
      },
      {
        kind: "tip",
        text: "发球前大声报分，例如「4 比 2，发球」，既是规则要求，也能避免双方记错比分。",
      },
    ],
  },
  {
    id: "serve",
    icon: "arrow-up-circle-outline",
    title: "发球规则",
    en: "SERVE",
    summary: "下手发球、击球点低于腰部、对角线发进发球区。",
    blocks: [
      {
        kind: "steps",
        items: [
          "双脚站在底线后方，至少有一只脚在底线后，不能踩线。",
          "用下手动作由下向上挥拍，击球点必须低于腰部，拍头低于手腕。",
          "球必须斜线发到对角发球区，落在厨房线与底线之间，压线算界内。",
          "发球只有一次机会，下网或出界即失去发球权。",
          "发球后，接发球方必须先让球落地一次再回球；回球后发球方也要等球落地一次，之后双方才可以截击。",
        ],
      },
      {
        kind: "tip",
        text: "两次弹跳规则是新手最常忽略的一条：发球后的第一拍和回球后的第一拍都不能直接凌空击球。",
      },
    ],
  },
  {
    id: "doubles",
    icon: "people-outline",
    title: "双打站位与轮换",
    en: "DOUBLES",
    summary: "记住「得分就换位，失误就换发球」，站位自然就顺了。",
    blocks: [
      {
        kind: "steps",
        items: [
          "开局时，发球方只有一人站在底线后发球，搭档站在另一侧发球区附近。",
          "发球方每赢一分，发球的人继续发球，并与搭档左右交换位置。",
          "发球方输掉回合，就换搭档发球（第一发球权结束，进入第二发球）。",
          "第二发球也输掉回合，就叫 side out，发球权交给对方。",
          "接发球方不需要换位，赢下回合后由固定顺序的两人轮换发球。",
        ],
      },
      {
        kind: "tip",
        text: "双打最舒服的默认站位是并肩站在厨房线后约一步：一人守直线，一人守斜线，球来了再一起横向移动。",
      },
    ],
  },
  {
    id: "faults",
    icon: "alert-circle-outline",
    title: "常见犯规",
    en: "FAULTS",
    summary: "下面这些情况会直接输掉回合，新手先记住前四条就够用。",
    blocks: [
      {
        kind: "list",
        items: [
          { title: "发球失误", text: "发球下网、出界、没进对角发球区，或击球点高于腰部。" },
          { title: "发球踩线", text: "发球瞬间踩到底线或走进场内，属于脚误。" },
          { title: "厨房区截击", text: "站在厨房区内或踩到厨房线时凌空击球，直接判失误；球先落地后再进厨房区击球是允许的。" },
          { title: "球出界", text: "球落在场地边线外，或落在本方场地后弹起未过网。" },
          { title: "两次弹跳", text: "同一侧场地内球弹了两次仍未回击。" },
          { title: "触网与连击", text: "身体、衣物或球拍触网，或同一人连续击球两次、持球拖带。" },
        ],
      },
      {
        kind: "tip",
        text: "界内界外由球落点一侧的球员负责喊。看不清时不要硬判，重打这一分比争论更划算。",
      },
    ],
  },
  {
    id: "etiquette",
    icon: "heart-outline",
    title: "新手礼仪与安全",
    en: "ETIQUETTE",
    summary: "球技可以慢慢练，礼貌和安全从第一场就能做好。",
    blocks: [
      {
        kind: "list",
        items: [
          { title: "发球前报分", text: "让对手听清比分，比分有争议时回到上一个双方都确认的分数。" },
          { title: "诚实喊线", text: "出界要主动喊「out」，压线就是界内，不要因为比分落后改判。" },
          { title: "等回合结束再捡球", text: "球滚进相邻场地时，等对方这一分打完再进去，或请对方帮忙踢回。" },
          { title: "先热身再发力", text: "手腕、肩、膝踝活动开，前 5 分钟以轻打和丁克为主，避免拉伤。" },
          { title: "补水与防晒", text: "室外场地带足水，戴帽子、涂防晒；出现头晕立即停下场边休息。" },
        ],
      },
      {
        kind: "tip",
        text: "新手最值得先练的不是大力抽球，而是稳定的发球和厨房线前的丁克，这两项能让你更快打上回合。",
      },
    ],
  },
];

export const GLOSSARY = [
  { en: "Kitchen", zh: "厨房区", text: "球网两侧 2.13 米内的非截击区，不能站进去凌空击球。" },
  { en: "Dink", zh: "丁克", text: "在厨房线附近轻轻把球吊进对方厨房区，让对方无法发力。" },
  { en: "Drive", zh: "抽球", text: "平击快速把球打向对方底线，常用来压制站位靠前的对手。" },
  { en: "Third Shot Drop", zh: "第三拍吊球", text: "发球、回球之后的第三拍，把球软吊进厨房区，帮助自己上网。" },
  { en: "Volley", zh: "截击", text: "球未落地前直接击球，厨房区内不允许截击。" },
  { en: "Fault", zh: "失误", text: "发球下网、出界、厨房区截击等直接输掉回合的情况。" },
  { en: "Side Out", zh: "换发", text: "发球方两次发球权都用完，发球权交给对方。" },
  { en: "Rally", zh: "回合", text: "从发球开始到这一分结束之间的连续来回。" },
] as const;

export const FAQ = [
  {
    q: "一个人也能练吗？",
    a: "可以。对墙练习发球和截击，或用发球机练接发球；训练页里的「无需搭档」筛选就提供了单人 drill。",
  },
  {
    q: "球压线到底算不算界内？",
    a: "场地边线和底线压线都算界内；只有发球落在厨房线上属于发球失误，因为发球必须落在厨房线之后。",
  },
  {
    q: "可以一直站在厨房区里吗？",
    a: "可以站，只要不在厨房区内凌空击球。球先落地后，你可以进厨房区把球救起来。",
  },
  {
    q: "新手第一块球拍怎么选？",
    a: "先用球场提供的球拍试手感，确认喜欢后再买。入门选轻量、拍面较大的控制型球拍，比追求力量更实用。",
  },
] as const;
