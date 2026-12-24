import { loadEnv } from "@medusajs/framework/utils";
import { withMercur } from "@mercurjs/core";

loadEnv(process.env.NODE_ENV || "development", process.cwd());

// We build our own dashboards, so Mercur's two ready-made ones stay off. It still expects both entries.
const off = { appDir: "", disable: true };

module.exports = withMercur({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: process.env.REDIS_URL,
    mercur: { telemetry: false },
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      vendorCors: process.env.VENDOR_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET!,
      cookieSecret: process.env.COOKIE_SECRET!,
    },
  },
  featureFlags: {
    seller_registration: true,
    // Vendors have full control of their shop, so new products go on sale without a check by the admin.
    product_request: false,
  },
  modules: [
    // Events go through Redis, so one-off scripts reach the server and nothing is lost on a restart.
    // Without a Redis address, as on the live site for now, they stay inside the server.
    ...(process.env.REDIS_URL
      ? [
          {
            resolve: "@medusajs/medusa/event-bus-redis",
            options: { redisUrl: process.env.REDIS_URL },
          },
        ]
      : []),
    {
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/file-local",
            id: "local",
            // The site passes /media on to the backend's own files.
            options: { backend_url: `${process.env.SITE_URL}/media` },
          },
        ],
      },
    },
    {
      resolve: "@mercurjs/core/modules/admin-ui",
      options: { ...off, path: "/dashboard" },
    },
    {
      resolve: "@mercurjs/core/modules/vendor-ui",
      options: { ...off, path: "/seller" },
    },
  ],
});
