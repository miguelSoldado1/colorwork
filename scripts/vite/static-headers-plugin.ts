import { securityHeaders, transportSecurity } from "../../src/lib/security-headers.ts";
import type { Plugin } from "vite";

const headerLines = (headers: Record<string, string>) =>
  Object.entries(headers).map(([name, value]) => `  ${name}: ${value}`);

// Cloudflare serves static files without running the Worker, so the header middleware never sees them.
export function staticHeadersPlugin() {
  return {
    apply: "build",
    applyToEnvironment: (environment) => environment.name === "client",
    generateBundle() {
      const source = [
        "/*",
        ...headerLines({ ...securityHeaders, "Strict-Transport-Security": transportSecurity }),
        "/assets/*",
        "  ! Cache-Control",
        ...headerLines({ "Cache-Control": "public, max-age=31536000, immutable" }),
        "",
      ].join("\n");

      this.emitFile({ fileName: "_headers", source, type: "asset" });
    },
    name: "static-headers",
  } satisfies Plugin;
}
