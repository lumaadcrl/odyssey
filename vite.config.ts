import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));
const pages = [
  "index.html",
  "pages/auth/sign-in.html",
  "pages/auth/sign-up.html",
  "pages/index.html",
  "pages/about.html",
  "pages/contact.html",
  "pages/destinations.html",
  "pages/explore-map.html",
  "pages/hotels.html",
  "pages/hotel-details.html",
  "pages/reservations.html",
  "pages/destination/details.html",
  "pages/destination/basilica-minore-del-santo-nino.html",
  "pages/documents/privacy-policy.html",
  "pages/documents/terms-of-service.html"
];

const input = Object.fromEntries(
  pages.map((page) => [page.replaceAll("/", "_").replaceAll(".", "_"), resolve(projectRoot, page)])
);

export default defineConfig({
  publicDir: "public",
  plugins: [tailwindcss()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: { input }
  }
});
