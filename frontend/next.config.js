/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    remotePatterns: [],
    // Only local static assets are rendered via next/image (the brand logo); catalog/vehicle
    // photos are signed API URLs rendered with plain <img>. Disabling the optimizer avoids
    // requiring sharp at runtime and the dev-time `_next/image` 400 on this environment.
    unoptimized: true,
  },
};

module.exports = nextConfig;
