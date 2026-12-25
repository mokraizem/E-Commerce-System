import { loadEnv } from "@medusajs/framework/utils";
import { withMercur } from "@mercurjs/core";

loadEnv(process.env.NODE_ENV || "development", process.cwd());

// We build our own dashboards, so Mercur's two ready-made ones stay off. It still expects both entries.
const off = { appDir: "", disable: true };

// The site hands out photos from both places on /media.
const photoAddress = `${process.env.SITE_URL}/media`;
const localPhotos = {
  resolve: "@medusajs/medusa/file-local",
  id: "local",
  options: { backend_url: photoAddress },
};
// The live site has no lasting disk, so its photos go to Neon's object storage. Neon fills in the AWS_ settings.
const onlinePhotos = {
  resolve: "@medusajs/medusa/file-s3",
  id: "s3",
  options: {
    file_url: photoAddress,
    endpoint: process.env.AWS_ENDPOINT_URL_S3,
    region: process.env.AWS_REGION,
    access_key_id: process.env.AWS_ACCESS_KEY_ID,
    secret_access_key: process.env.AWS_SECRET_ACCESS_KEY,
    bucket: "photos",
    // Neon has no access rules per file.
    acl: false,
    additional_client_config: { forcePathStyle: true },
  },
};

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
    { resolve: "./src/modules/office" },
    { resolve: "./src/modules/aftercare" },
    { resolve: "./src/modules/cash" },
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
        providers: [process.env.AWS_ENDPOINT_URL_S3 ? onlinePhotos : localPhotos],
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
