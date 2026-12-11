import type { RatingConfig } from "../domain/types.js";

export interface VersionedRatingConfig extends RatingConfig {
  version: string;
}

export const RATING_VERSION = "rating-v1";

export const ASSESSMENT_SKILL_IDS = [
  "sk_serve_deep",
  "sk_return_deep",
  "sk_ground_fh",
  "sk_dink_basic",
  "sk_drop_3rd",
  "sk_drive_basic",
  "sk_volley_basic",
  "sk_reset_basic",
] as const;

/**
 * 首版可解释定级配置。阈值为归一化后的 0~1 技术分；
 * 快照只保存版本号，重算时按版本读取同一份不可变配置。
 */
export const RATING_CONFIG_V1: VersionedRatingConfig = {
  version: RATING_VERSION,
  weights: { self: 0.2, test: 0.5, match: 0.3 },
  ratedConfidenceThreshold: 0.4,
  levelRequirements: [
    { level: 2.0, keySkills: { sk_serve_deep: 0.1, sk_return_deep: 0.1, sk_ground_fh: 0.1 } },
    { level: 2.5, keySkills: { sk_serve_deep: 0.25, sk_return_deep: 0.25, sk_dink_basic: 0.25 } },
    {
      level: 3.0,
      keySkills: {
        sk_serve_deep: 0.4,
        sk_return_deep: 0.4,
        sk_dink_basic: 0.4,
        sk_drop_3rd: 0.3,
        sk_volley_basic: 0.3,
      },
    },
    {
      level: 3.5,
      keySkills: {
        sk_serve_deep: 0.55,
        sk_return_deep: 0.55,
        sk_dink_basic: 0.55,
        sk_drop_3rd: 0.5,
        sk_volley_basic: 0.5,
        sk_reset_basic: 0.35,
      },
    },
    {
      level: 4.0,
      keySkills: {
        sk_serve_deep: 0.7,
        sk_return_deep: 0.7,
        sk_dink_basic: 0.7,
        sk_drop_3rd: 0.65,
        sk_drive_basic: 0.55,
        sk_volley_basic: 0.65,
        sk_reset_basic: 0.55,
      },
    },
    {
      level: 4.5,
      keySkills: {
        sk_serve_deep: 0.78,
        sk_return_deep: 0.78,
        sk_dink_basic: 0.78,
        sk_drop_3rd: 0.75,
        sk_drive_basic: 0.7,
        sk_volley_basic: 0.75,
        sk_reset_basic: 0.7,
      },
    },
    {
      level: 5.0,
      keySkills: {
        sk_serve_deep: 0.86,
        sk_return_deep: 0.86,
        sk_dink_basic: 0.86,
        sk_drop_3rd: 0.84,
        sk_drive_basic: 0.82,
        sk_volley_basic: 0.84,
        sk_reset_basic: 0.82,
      },
    },
    {
      level: 5.5,
      keySkills: {
        sk_serve_deep: 0.94,
        sk_return_deep: 0.94,
        sk_dink_basic: 0.94,
        sk_drop_3rd: 0.92,
        sk_drive_basic: 0.9,
        sk_volley_basic: 0.92,
        sk_reset_basic: 0.9,
      },
    },
  ],
};

const CONFIGS: Readonly<Record<string, VersionedRatingConfig>> = {
  [RATING_VERSION]: RATING_CONFIG_V1,
};

export function getRatingConfig(version: string): VersionedRatingConfig {
  const config = CONFIGS[version];
  if (!config) throw new Error(`UNKNOWN_RATING_VERSION:${version}`);
  return config;
}
