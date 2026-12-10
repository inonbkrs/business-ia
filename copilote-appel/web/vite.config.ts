import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  root: "web",
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Le panneau parle au serveur local ; changeOrigin=false garde Host=localhost (contrôle « accès local »).
    proxy: { "/api": { target: "http://localhost:3001", changeOrigin: false } },
  },
  build: { outDir: "../dist" },
});
