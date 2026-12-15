import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Identificador de cada subida: cambia la dirección del service worker y así la app instalada se entera de que hay versión nueva
const BUILD = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || new Date().toISOString().replace(/\D/g, '').slice(0, 12);
export default defineConfig({ base: '/', plugins: [react()], define: { __BUILD__: JSON.stringify(BUILD) }, build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 900 } });
