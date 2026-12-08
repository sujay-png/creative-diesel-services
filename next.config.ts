import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // sharp is external by default; @react-pdf needs to stay unbundled too.
  serverExternalPackages: ["@react-pdf/renderer"],
  // Files loaded by runtime-built paths, which Vercel's file tracing misses:
  // - sharp's Linux native engine (signature cleanup; no-op on Windows/macOS)
  // - pdfkit's standard fonts (Helvetica etc.), required by name when
  //   @react-pdf renders a quotation PDF (Print, preview and Send)
  outputFileTracingIncludes: {
    "/**": [
      "./node_modules/@img/sharp-linux-x64/**/*",
      "./node_modules/@img/sharp-libvips-linux-x64/**/*",
      "./node_modules/pdfkit/js/standard-fonts/**/*",
    ],
  },
  experimental: {
    // Signature photos from phones are a few MB (default limit is 1 MB).
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;
