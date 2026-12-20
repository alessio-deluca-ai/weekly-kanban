import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

// The development server forwards API requests to a backend on port 8000. The built
// site is static and served by the backend itself.
const nextConfig = (phase: string): NextConfig =>
  phase === PHASE_DEVELOPMENT_SERVER
    ? {
        rewrites: async () => [
          { source: "/api/:path*", destination: "http://127.0.0.1:8000/api/:path*" },
        ],
        // Longer than the backend waits for the AI. The default is 30 seconds.
        experimental: { proxyTimeout: 70_000 },
      }
    : { output: "export" };

export default nextConfig;
