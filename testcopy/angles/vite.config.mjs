// Test copy only. Builds the page at /angles/index.html.
import { defineConfig } from "vite"; import react from "@vitejs/plugin-react"; import tailwind from "@tailwindcss/vite"; import path from "path";
const d = import.meta.dirname, src = path.join(d, "../../src"), stub = path.join(d, "stubs.ts");
export default defineConfig({ root: d, base: "/angles/", publicDir: false, configFile: false, plugins: [react(), tailwind()], worker: { format: "es" },
  resolve: { alias: [
    ...[/^@tanstack\/react-start(\/server)?$/, /^@\/lib\/(api\/)?[a-z-]+\.functions$/, "@/integrations/supabase/client"].map((find) => ({ find, replacement: stub })),
    { find: "@", replacement: src } ] },
  build: { outDir: path.join(d, "../../dist/client/angles"), emptyOutDir: true, chunkSizeWarningLimit: 4000 } });
