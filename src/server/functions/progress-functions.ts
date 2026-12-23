import { createServerFn } from "@tanstack/react-start";
import z from "zod";
import { authMiddleware } from "@/lib/auth-middleware";
import * as progressService from "../services/progress-service";

// Schemas

const artworkIdSchema = z.string().trim().min(1).max(200);

const getProgressSchema = z.object({
  artworkIds: z.array(artworkIdSchema).min(1).max(50),
});

const saveProgressSchema = z.object({
  artworkId: artworkIdSchema,
  attempt: z.int32().positive(),
  paintedCells: z.instanceof(Uint8Array),
  puzzleSignature: z.string().trim().min(1).max(100),
  updatedAt: z.date(),
});

export type SaveProgressInput = z.infer<typeof saveProgressSchema>;
export type GetProgressInput = z.infer<typeof getProgressSchema>;

// Server functions

export const listProgress = createServerFn()
  .middleware([authMiddleware])
  .handler(({ context }) => progressService.listProgressService(context));

export const getProgress = createServerFn()
  .middleware([authMiddleware])
  .validator(getProgressSchema)
  .handler(({ data, context }) => progressService.getProgressService(data, context));

export const saveProgress = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(saveProgressSchema)
  .handler(({ data, context }) => progressService.saveProgressService(data, context));
