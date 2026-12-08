import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdf-parse", "mammoth", "bcryptjs", "exceljs"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
