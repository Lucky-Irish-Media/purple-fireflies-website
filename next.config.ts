import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import path from "path";

// When running locally against the preview Cloudflare resources, point the
// OpenNext dev integration at the preview-only wrangler config instead of the
// production one. This keeps `wrangler deploy` (production) untouched.
const usePreview =
  process.env.NEXT_DEV_PREVIEW === "1" ||
  process.env.NEXT_DEV_WRANGLER_ENV === "preview";
if (usePreview) {
  // Prevent OpenNext from trying to select a non-existent [env.preview] block.
  delete process.env.NEXT_DEV_WRANGLER_ENV;
}
initOpenNextCloudflareForDev(usePreview ? { configPath: "wrangler.preview.toml" } : undefined);

// In dev-preview mode, OpenNext only sets the global Cloudflare context in the
// edge (AsyncLocalStorage) process. Server actions run in the node.js process
// where the context is missing, so they fall back to a local/empty miniflare.
// Pre-populate the global context here (runs in both processes) so server
// actions resolve to the same remote preview bindings as page renders.
if (usePreview) {
  (async () => {
    try {
      const { getPlatformProxy } = await import("wrangler");
      const ctx = await getPlatformProxy({ configPath: "wrangler.preview.toml", persist: false });
      const sym = Symbol.for("__cloudflare-context__");
      (globalThis as any)[sym] = { env: ctx.env, cf: ctx.cf, ctx: ctx.ctx };
    } catch (e) {
      console.error("dev-preview context init failed:", e);
    }
  })();
}

const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://widgets.givebutter.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://givebutter.com https://givebuttercdn.com",
  "font-src 'self'",
  "connect-src 'self' https://givebutter.com https://widgets.givebutter.com",
  "frame-src https://givebutter.com https://*.givebutter.com",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  experimental: {
    // Newsletter image/attachment and pet photo uploads go through server
    // actions. The browser resizes pet photos to well under a megabyte, but
    // newsletter actions accept images up to 10 MB and attachments up to
    // 10 MB alongside the newsletter body, so the 1 MB default would reject a
    // valid submission before the action ever ran.
    serverActions: {
      bodySizeLimit: "25mb",
    },
  },
  turbopack: {
    root: path.resolve(import.meta.dirname ?? process.cwd()),
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
