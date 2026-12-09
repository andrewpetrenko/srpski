import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
// base: './' — относительные пути, чтобы сайт работал и в корне домена, и в подпапке GitHub Pages (/имя-репозитория/)
export default defineConfig({ base: './', plugins: [react(), viteSingleFile()], build: { assetsInlineLimit: 100000000 } });
