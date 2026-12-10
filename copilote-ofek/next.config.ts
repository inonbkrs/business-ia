import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Les fichiers /data/guide/*.md sont lus côté serveur par les routes API.
  outputFileTracingIncludes: {
    "/api/copilot": ["./data/**/*"],
    "/api/customer": ["./data/**/*"],
  },
};

export default nextConfig;
