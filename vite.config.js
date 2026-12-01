import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { renderHome } from './src/home/render.js';
import { machineIndex } from './src/home/content.js';
import { renderKidGames } from './src/kid-game/render.js';

/*
 * The homepage (index.html) is plain HTML, CSS and three.js. A handful of
 * older pages (app legal pages and the TapShot microsite) still run as a React
 * app from app.html; these are its routes. vercel.json and public/_redirects
 * send the same paths to app.html in production.
 */
const APP_ROUTES = [
  '/tapshot',
  '/support',
  '/tap-shot-privacy',
  '/terms',
  '/number-energy-converter-privacy-policy',
];

/*
 * Pages built by Vite from their own folder (folder/index.html), each with a
 * build-time renderer that fills its <!-- render:name --> markers. The kid games
 * themselves are prebuilt into public/kid-game/<slug>/ (scripts/build-kid-games.mjs).
 */
const PAGES = {
  'index.html': renderHome,
  'kid-game/index.html': renderKidGames,
};

function boltHome() {
  return {
    name: 'bolt-home',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const page = path.relative(__dirname, ctx.filename).split(path.sep).join('/');
        return PAGES[page] ? PAGES[page](html) : html;
      },
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url || '').split('?')[0].replace(/\/$/, '');
        if (url === '/llms.txt') {
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end(machineIndex());
          return;
        }
        // Mirror the production rewrites: public pages by folder, every other
        // page route to the React app (which owns the 404).
        const wantsPage = (req.headers.accept || '').includes('text/html') && url && !path.extname(url);
        if (APP_ROUTES.includes(url)) req.url = '/app.html';
        else if (wantsPage && PAGES[`${url.slice(1)}/index.html`]) req.url = `${url}/index.html`;
        else if (wantsPage && fs.existsSync(path.join(__dirname, 'public', url, 'index.html'))) req.url = `${url}/index.html`;
        else if (wantsPage && !url.startsWith('/@') && !url.startsWith('/src/')) req.url = '/app.html';
        next();
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: machineIndex() });
    },
  };
}

export default defineConfig({
  plugins: [react(), boltHome()],
  base: './',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        app: path.resolve(__dirname, 'app.html'),
        kidGames: path.resolve(__dirname, 'kid-game/index.html'),
      },
    },
    // The three.js lobby is a deliberately lazy-loaded chunk that loads after
    // first paint; it cannot be split further, so allow its size.
    chunkSizeWarningLimit: 700,
  },
});
