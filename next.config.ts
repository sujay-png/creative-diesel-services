import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // sharp is external by default; @react-pdf needs to stay unbundled too.
  serverExternalPackages: ["@react-pdf/renderer"],
  // sharp loads its native engine by platform name at runtime, which file
  // tracing can miss. Ship the Linux build with every server function so
  // signature cleanup works on Vercel (no-op on Windows/macOS builds).
  outputFileTracingIncludes: {
    "/**": [
      "./node_modules/@img/sharp-linux-x64/**/*",
      "./node_modules/@img/sharp-libvips-linux-x64/**/*",
    ],
  },
  experimental: {
    // Signature photos from phones are a few MB (default limit is 1 MB).
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;
