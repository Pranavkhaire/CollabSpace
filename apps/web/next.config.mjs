import { fileURLToPath } from "node:url";
export default {
  devIndicators: false,
  experimental: { cpus: 2 },
  reactStrictMode: true,
  webpack(config) {
    config.resolve.alias["monaco-editor/esm/vs/editor/editor.api.js$"] =
      fileURLToPath(new URL("./bridge.js", import.meta.url));
    return config;
  },
};
