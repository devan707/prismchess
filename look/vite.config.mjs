import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { resolve } from "node:path";
const root = resolve(import.meta.dirname, ".."), stub = resolve(import.meta.dirname, "stub.ts");
export default defineConfig({
  root: import.meta.dirname, publicDir: "public", define: { "process.env": "{}" }, optimizeDeps: { entries: ["main.tsx"] }, plugins: [react(), tailwind()],
  server: { port: 5199, strictPort: true, fs: { allow: [root, resolve(root, "node_modules"), "/"] } },
  resolve: { dedupe: ["react", "react-dom"], alias: [
    { find: /^@\/lib\/((chest|art|gifts|levels)\.functions|guest)$/, replacement: stub },
    { find: /^@\/integrations\/supabase\/client$/, replacement: stub },
    { find: /^@\/components\/shell\/AppShell$/, replacement: resolve(import.meta.dirname, "shell.tsx") },
    { find: /^@tanstack\/(react-start(\/.*)?|start-.*)$/, replacement: stub },
    { find: /^@\//, replacement: root + "/src/" },
  ] },
});
