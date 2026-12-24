import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // La imagen Docker usa la salida autónoma (server.js + dependencias mínimas); `npm start` local no la necesita.
  output: process.env.NEXT_STANDALONE === "true" ? "standalone" : undefined,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
