import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import { readFileSync } from 'fs';
import { fileURLToPath, URL } from 'url';

const version = JSON.parse(readFileSync('./package.json', 'utf8')).version || '0';

// Files are named like the webpack build's (js/, css/, fonts/, img/ with a
// content hash), which the service worker and the NAS updater rely on.
const assetName = (info: { name?: string }) => {
  const n = info.name || '';
  if (/\.css$/.test(n)) return 'css/[name].[hash][extname]';
  if (/\.(woff2?|ttf|otf|eot)$/.test(n)) return 'fonts/[name].[hash][extname]';
  if (/\.(png|jpe?g|gif|svg|webp|avif|ico)$/.test(n)) return 'img/[name].[hash][extname]';
  return 'media/[name].[hash][extname]';
};

export default defineConfig({
  // Relative paths, so the web UI works from any folder (/transmission/web/)
  base: './',
  plugins: [
    vue({
      template: {
        // Ionic's web components are custom elements, not Vue components
        compilerOptions: { isCustomElement: (tag) => tag.startsWith('pwa-') },
      },
    }),
    // parse-torrent (loaded when a torrent is added) needs Buffer, process
    // and a few Node modules; crypto is left out (Web Crypto or the fallback
    // in src/polyfills/webcrypto.ts does the hashing).
    nodePolyfills({ exclude: ['crypto'], globals: { Buffer: true, process: true, global: true } }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  define: {
    'process.env.PACKAGE_VERSION': JSON.stringify(version),
    'process.env.GITHUB_REPO': JSON.stringify(process.env.GITHUB_REPO || 'dtheofilopoulos/Transmissionic'),
    'process.env.BASE_URL': JSON.stringify('./'),
  },
  build: {
    outDir: 'dist',
    target: ['es2020', 'chrome87', 'edge88', 'firefox78', 'safari14', 'ios14'],
    cssTarget: ['chrome87', 'edge88', 'firefox78', 'safari14', 'ios14'],
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        entryFileNames: 'js/[name].[hash].js',
        chunkFileNames: 'js/[name].[hash].js',
        assetFileNames: assetName,
        // The libraries in one file that changes only when they do
        manualChunks(id) {
          if (id.includes('node_modules') && !/parse-torrent|chart\.js|@kurkle|simple-get|bencode|magnet-uri|blob-to-buffer|queue-microtask|rusha/.test(id)) return 'chunk-vendors';
        },
      },
    },
  },
  server: { port: 8080 },
});
