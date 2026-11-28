/** @type {import('next').NextConfig} */
const nextConfig = {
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
