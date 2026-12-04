import {defineConfig} from "vite";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";

export default defineConfig({
    base: "./",
    plugins: [
        {
            name: "ember-offline",
            generateBundle(_options, bundle) {
                const assets = [
                    "index.html",
                    "manifest.webmanifest",
                    "icon.svg",
                    "icon-192.png",
                    "icon-512.png",
                    ...Object.keys(bundle).filter((name) => /\.(js|css)$/.test(name)),
                ];
                const version = createHash("sha256")
                    .update(JSON.stringify(bundle))
                    .digest("hex")
                    .slice(0, 12);
                const source = readFileSync(
                    new URL("./src/service-worker.js", import.meta.url),
                    "utf8",
                )
                    .replace("__ASSETS__", JSON.stringify(assets))
                    .replace("__VERSION__", JSON.stringify(version));
                this.emitFile({type: "asset", fileName: "sw.js", source});
            },
        },
    ],
});
