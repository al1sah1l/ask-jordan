import { fileURLToPath } from "node:url";
import { preview } from "vite";
import { canonicalLocalOrigin, localSessionProxy } from "./local-session-proxy.ts";

// Preview the production build through the same loopback cookie translation
// used in development, so sign-in works over local HTTP.
const server = await preview({
  root: fileURLToPath(new URL(".", import.meta.url)),
  plugins: [canonicalLocalOrigin()],
  preview: {
    host: "127.0.0.1",
    port: 8080,
    strictPort: true,
    proxy: { "/api": localSessionProxy() },
  },
});

server.printUrls();
