import type { NextConfig } from "next";
import { BACKEND_URL } from "./lib/config/backend";

const backend = new URL(BACKEND_URL);

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: "security",
    proxyClientMaxBodySize: "16mb",
  },

  allowedDevOrigins: ["192.168.1.142"],

  images: {
    remotePatterns: [
      {
        protocol: backend.protocol === "https:" ? "https" : "http",
        hostname: backend.hostname,
        ...(backend.port ? { port: backend.port } : {}),
        pathname: "/uploads/**",
      },
    ],
  },

  async rewrites() {
    return {
      // `fallback` deja que las rutas propias de la app (por ejemplo el proxy
      // autenticado de `/api/uploads/*`) se resuelvan antes de reenviar el
      // resto de `/api/*` al backend.
      fallback: [
        {
          source: "/api/:path*",
          destination: `${BACKEND_URL}/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;
