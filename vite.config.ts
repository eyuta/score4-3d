/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(() => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const usePollingWatch = process.platform === 'linux' && process.cwd().startsWith('/mnt/');
  const isVercel = process.env.VERCEL === '1';
  const buildDate =
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
    `${pad(now.getHours())}:${pad(now.getMinutes())}`;

  return {
  base: isVercel ? '/' : '/score4-3d/',
  plugins: [react(), tailwindcss()],
  server: usePollingWatch
    ? {
        watch: {
          usePolling: true,
          interval: 100,
        },
      }
    : undefined,
  define: {
    __BUILD_DATE__: JSON.stringify(buildDate),
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
  };
})
