import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const buildAssetsPath = 'sites/NO_SECRETS/SECRETS_APP/assets';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const spSiteUrl = env.VITE_SP_SITE_URL || '';

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@tabler/icons-react': '@tabler/icons-react/dist/esm/icons/index.mjs',
      },
    },
    server: {
      port: 5173,
      // Proxy /_api → sp-rest-proxy (localhost:3000) → SharePoint
      proxy: spSiteUrl
        ? {
            '/_api': {
              target: `http://localhost:3000${new URL(spSiteUrl).pathname}`,
              changeOrigin: true,
            },
          }
        : undefined,
    },
    build: {
      rollupOptions: {
        output: {
          entryFileNames: `${buildAssetsPath}/index.js`,
          chunkFileNames: `${buildAssetsPath}/[name].js`,
          assetFileNames: (file) => {
            // file.name is deprecated but I don't care for now. FIX LATER - idan
            return file.name === 'index.css'
              ? `${buildAssetsPath}/[name].[ext]`
              : `${buildAssetsPath}/[name]-[hash].[ext]`;
          },
        },
      },
    },
  };
});
