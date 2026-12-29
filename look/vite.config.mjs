import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { resolve } from "node:path";
const root = resolve(import.meta.dirname, ".."), stub = resolve(import.meta.dirname, "stub.ts");
export default defineConfig({
  root: import.meta.dirname, publicDir: "public", plugins: [react(), tailwind()], cacheDir: resolve(import.meta.dirname, ".cache"),
  server: { port: Number(process.env.PORT), strictPort: true, hmr: false, fs: { allow: [root, resolve(root, "node_modules"), "/"] } },
  resolve: { dedupe: ["react", "react-dom"], alias: [
    { find: /^@\/lib\/(chest\.functions|guest)$/, replacement: stub },
    { find: /^@\/integrations\/supabase\/client$/, replacement: stub },
    { find: /^@tanstack\/react-start(\/server)?$/, replacement: stub },
    { find: /^@\//, replacement: root + "/src/" },
  ] },
});
