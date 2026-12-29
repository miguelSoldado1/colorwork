import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth-middleware";
import * as accountService from "../services/account-service";

export const getAccountSummary = createServerFn()
  .middleware([authMiddleware])
  .handler(({ context }) => accountService.getAccountSummaryService(context));
