import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  serverExternalPackages: ["@prisma/client", "@prisma/adapter-neon", "ws", "nodemailer"],
  images: {
    domains: ["images.unsplash.com", "images.pexels.com",],
  },
}

export default nextConfig;
