import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dipakai Dockerfile agar image runtime kecil; build Vercel/lokal tidak berubah.
  output: process.env.NEXT_OUTPUT_STANDALONE ? "standalone" : undefined,
};

export default nextConfig;
