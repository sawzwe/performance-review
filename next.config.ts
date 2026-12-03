import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/shared/i18n/request.ts");

// Cache Components is off on purpose: every page here is per-user, per-role,
// live data behind auth, so request-time rendering is the simpler, safer model.
const nextConfig: NextConfig = {
  // The dev-only "N" badge sat on top of the sidebar's language switch.
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
