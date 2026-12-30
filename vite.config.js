import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [tailwindcss(), react()],
  base: process.env.NODE_ENV === "production" ? "/tv_sports/" : "/", // Different base depending on the environment
  publicDir: "public", // Copies all of public/ to dist/
});
