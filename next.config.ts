import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@react-pdf/renderer", "sharp"],
  experimental: {
    // Signature photos from phones are a few MB (default limit is 1 MB).
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;
