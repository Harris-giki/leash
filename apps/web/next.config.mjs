import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Trace dependencies from the monorepo root so pnpm workspace packages are bundled.
  outputFileTracingRoot: root,
  transpilePackages: ["@leash/sdk"],
  reactStrictMode: true,
  poweredByHeader: false,
  webpack: (config) => {
    // wagmi's optional connectors pull these in; they are not used.
    config.externals.push("pino-pretty", "lokijs", "encoding");
    config.resolve.extensionAlias = { ".js": [".ts", ".tsx", ".js"] };
    return config;
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};
export default nextConfig;
