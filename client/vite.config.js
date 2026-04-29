import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// import eslint from "vite-plugin-eslint";
import svgr from "vite-plugin-svgr";

export default defineConfig(() => {
  return {
    build: {
      outDir: "build",
    },
    plugins: [
      react({
        jsxImportSource: "@emotion/react",
        babel: {
          plugins: ["@emotion/babel-plugin"],
        },
      }),
      //   eslint(),
      svgr({ svgrOptions: { icon: true } }),
    ],
    server: {
      proxy: {
        "/api": {
          target: "http://localhost:5005",
          changeOrigin: true,
        },
      },
      host: true,
      allowedHosts: [".trycloudflare.com", ".ngrok-free.app", ".ngrok.io"],
    },
  };
});
