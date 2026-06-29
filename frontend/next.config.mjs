/** @type {import('next').NextConfig} */
const nextConfig = {
  // "standalone" output bundles only what's needed to run, producing a small
  // production Docker image. See the multi-stage Dockerfile.
  output: "standalone",
  reactStrictMode: true,
};

export default nextConfig;
