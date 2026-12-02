/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export', // fully static site -> free hosting anywhere
  images: { unoptimized: true },
};
export default nextConfig;
