import Brush from "@/assets/icons/brush.svg?react";
import Image from "@/assets/icons/image.svg?react";
import Trophy from "@/assets/icons/trophy.svg?react";
import type { AchievementMetric } from "@/achievements/achievement-catalog";

const ICONS = {
  "completed-catalog-puzzles": Brush,
  "completed-imported-puzzles": Image,
  "completed-puzzles": Trophy,
  "stored-imported-puzzles": Image,
} satisfies Record<AchievementMetric, typeof Trophy>;

export function AchievementIcon({ metric }: { metric: AchievementMetric }) {
  const Icon = ICONS[metric];

  return <Icon aria-hidden height={24} width={24} />;
}
