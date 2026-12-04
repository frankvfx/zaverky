import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Prompty se čtou za běhu z disku – musí být v balíčku serverless funkce.
  outputFileTracingIncludes: {
    "/api/extrakce/[id]/krok": ["./src/extract/prompts/**/*"],
  },
  serverExternalPackages: ["@anthropic-ai/sdk"],
};

export default nextConfig;
