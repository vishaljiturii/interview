/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false, // Disabled for LiveKit demo ease
  experimental: {
    // Required in Next.js 14 for instrumentation.js (Render keep-alive ping) to run
    instrumentationHook: true,
  },
};

export default nextConfig;
