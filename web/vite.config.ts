import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The web app reads only web/.env, and only variables starting with VITE_
// reach the browser. Server secrets live in server/.env and never come here.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173 },
});
