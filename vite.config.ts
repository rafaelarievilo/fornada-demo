import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
const headers = Object.fromEntries(
  readFileSync("public/_headers", "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((s) => {
      const [key, ...value] = s.trim().split(":");
      return [key, value.join(":").trim()];
    }),
);
export default defineConfig({ preview: { headers } });
