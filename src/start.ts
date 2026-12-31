import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";
import { withSecurityHeaders } from "@/lib/security-headers";
import { tryCatch } from "@/lib/try-catch";

const csrfMiddleware = createCsrfMiddleware({
  filter: ({ handlerType }) => handlerType === "serverFn",
});

const securityHeadersMiddleware = createMiddleware().server(async ({ next, request }) => {
  const result = await next();
  return { ...result, response: withSecurityHeaders(request, result.response) };
});

const errorMiddleware = createMiddleware({ type: "function" }).server(async ({ next, serverFnMeta }) => {
  const { data, error } = await tryCatch(next());
  if (error) {
    const reason = error.cause ?? error;
    console.error(`${serverFnMeta.name} failed: ${reason}`, reason);
    throw new Error("Something went wrong");
  }

  return data;
});

export const startInstance = createStart(() => ({
  functionMiddleware: [errorMiddleware],
  requestMiddleware: [csrfMiddleware, securityHeadersMiddleware],
}));
