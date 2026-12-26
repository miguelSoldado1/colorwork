import { createServerFn } from "@tanstack/react-start";
import z from "zod";
import { MAX_ARTWORK_NAME_LENGTH } from "@/levels/artwork-name";
import { authMiddleware } from "@/lib/auth-middleware";
import * as importService from "../services/import-service";
import { artworkIdSchema } from "./progress-functions";

// Schemas

const importIdSchema = z.object({
  artworkId: artworkIdSchema,
});

const saveImportSchema = z.object({
  createdAt: z.date(),
  height: z.int().positive(),
  id: artworkIdSchema,
  name: z.string().trim().min(1).max(MAX_ARTWORK_NAME_LENGTH),
  palette: z
    .array(z.string().regex(/^#[\da-f]{6}$/i))
    .min(1)
    .max(255),
  targetPixels: z.instanceof(Uint8Array<ArrayBufferLike>),
  updatedAt: z.date(),
  width: z.int().positive(),
});

export type ImportIdInput = z.infer<typeof importIdSchema>;
export type SaveImportInput = z.infer<typeof saveImportSchema>;

// Server functions

export const listImports = createServerFn()
  .middleware([authMiddleware])
  .handler(({ context }) => importService.listImportsService(context));

export const getImport = createServerFn()
  .middleware([authMiddleware])
  .validator(importIdSchema)
  .handler(({ data, context }) => importService.getImportService(data, context));

export const saveImport = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(saveImportSchema)
  .handler(({ data, context }) => importService.saveImportService(data, context));

export const deleteImport = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(importIdSchema)
  .handler(({ data, context }) => importService.deleteImportService(data, context));
