import { fileURLToPath, URL } from "node:url";
import { defineConfig, type Plugin } from "vite";

const fromRoot = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function inlineUiScript(): Plugin {
  return {
    name: "nameit-inline-ui-script",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const htmlEntry = Object.entries(bundle).find(
        ([fileName, output]) => output.type === "asset" && fileName.endsWith("ui.html")
      );

      if (!htmlEntry) {
        return;
      }

      const [, htmlAsset] = htmlEntry;

      if (htmlAsset.type !== "asset") {
        return;
      }

      let html = String(htmlAsset.source);

      for (const [fileName, output] of Object.entries(bundle)) {
        if (output.type !== "chunk" || !output.isEntry || fileName === "code.js") {
          continue;
        }

        const scriptTagPattern = new RegExp(
          `<script type="module" crossorigin src="(?:\\.\\.?/)?${escapeRegExp(fileName)}"></script>`
        );

        if (!scriptTagPattern.test(html)) {
          continue;
        }

        html = html.replace(
          scriptTagPattern,
          `<script type="module">\n${output.code}\n</script>`,
        );
        delete bundle[fileName];
      }

      htmlAsset.source = html;
    }
  };
}

export default defineConfig({
  root: fromRoot("src"),
  base: "./",
  plugins: [inlineUiScript()],
  build: {
    target: "es2022",
    modulePreload: false,
    outDir: fromRoot("dist"),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        code: fromRoot("src/code.ts"),
        ui: fromRoot("src/ui.html")
      },
      output: {
        entryFileNames: chunk => (chunk.name === "code" ? "code.js" : "assets/[name]-[hash].js"),
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]"
      }
    }
  }
});
