import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: ["pura-idled-militantly.ngrok-free.dev"],
  experimental: { cpus: 3 },
  outputFileTracingIncludes: {
    "/api/atelier/*/model/*": ["./assets/atelier/*.glb"],
  },
  serverExternalPackages: ["sharp"],
  poweredByHeader: false,
};
export default config;
