import { createServerFn } from "@tanstack/react-start";
import z from "zod";
import { authMiddleware } from "@/lib/auth-middleware";
import * as achievementService from "../services/achievement-service";
import { artworkIdSchema } from "./progress-functions";

const saveAchievementsSchema = z.object({
  completions: z
    .array(
      z.object({
        artworkId: artworkIdSchema,
        source: z.enum(["catalog", "imported"]),
      })
    )
    .max(10_000),
  unlocks: z
    .array(
      z.object({
        achievementId: z.string().trim().min(1).max(100),
        unlockedAt: z.date(),
      })
    )
    .max(1000),
});

export type SaveAchievementsInput = z.infer<typeof saveAchievementsSchema>;

export const listAchievements = createServerFn()
  .middleware([authMiddleware])
  .handler(({ context }) => achievementService.listAchievementsService(context));

export const saveAchievements = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(saveAchievementsSchema)
  .handler(({ data, context }) => achievementService.saveAchievementsService(data, context));
