import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
// base: './' — относительные пути, чтобы сайт работал и в корне домена, и в подпапке GitHub Pages (/имя-репозитория/)
export default defineConfig({ base: './', define: { __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 10)) }, plugins: [react(), viteSingleFile()], build: { assetsInlineLimit: 100000000 } });
