import { fileURLToPath } from "node:url";
export default {
  ...(process.env.COLLAB_STATIC === "1" ? { output: "export" } : {}),
  devIndicators: false,
  experimental: { cpus: 2 },
  reactStrictMode: true,
  webpack(config) {
    config.resolve.alias["monaco-editor/esm/vs/editor/editor.api.js$"] =
      fileURLToPath(new URL("./bridge.js", import.meta.url));
    return config;
  },
};
