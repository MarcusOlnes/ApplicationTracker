//Konfigurerer byggverktøyet Vite. 

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react"; //React støtte
import tailwindcss from "@tailwindcss/vite"; //Tailwind v4 sin offisielle plugin

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
