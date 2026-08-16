/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep local development output separate from the inherited, locked .next cache.
  distDir: process.env.TRACEALPHA_DIST_DIR ?? ".next-codex",
};

export default nextConfig;
