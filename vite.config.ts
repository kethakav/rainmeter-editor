import { readdirSync, readFileSync, rmSync } from "node:fs";
import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { isFontFile, parseFontMetadata } from "./src/services/fontMetadata";

const host = process.env.TAURI_DEV_HOST;

const FONT_FOLDER = path.resolve(__dirname, "public/fonts");

// Built-in fonts that `npm run build:web` publishes. Only fonts whose own
// license text allows it belong here: most of public/fonts is personal-use or
// demo fonts (see docs/browser-version.md).
const WEB_FONTS = /^(JetBrainsMono-|ColorTube\.)/;

// The browser version can't list a folder, so list the built-in fonts at build
// time (`virtual:bundled-fonts`). In a web build, drop the unlisted font files.
function bundledFonts(isWebBuild: boolean): Plugin {
  const id = "virtual:bundled-fonts";
  const files = readdirSync(FONT_FOLDER).filter(isFontFile);
  const isIncluded = (file: string) => !isWebBuild || WEB_FONTS.test(file);
  let outDir = "";
  return {
    name: "bundled-fonts",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(resolved) {
      if (resolved !== `\0${id}`) return;
      const fonts = files.filter(isIncluded).map((src) => ({
        ...parseFontMetadata(readFileSync(path.join(FONT_FOLDER, src))),
        src,
      }));
      return `export default ${JSON.stringify(fonts)}`;
    },
    closeBundle() {
      for (const file of files.filter((file) => !isIncluded(file))) {
        rmSync(path.join(outDir, "fonts", file), { force: true });
      }
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(async ({ mode }) => ({
  plugins: [react(), bundledFonts(mode === "web")],

  // The web build is plain static files that work from any folder of a site.
  ...(mode === "web" ? { base: "./", build: { outDir: "dist-web" } } : {}),

  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
