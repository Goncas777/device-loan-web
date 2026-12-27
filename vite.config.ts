import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api/reservations": "http://device-loan-api:7071",
      "/api/subscriptions": "http://device-loan-api:7071",
      "/api/models": "http://device-loan-api:7071",
    },
  },
});
