import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Where the site is published (live since 2 Dec 2026). Link previews (WhatsApp and others) need the full address of
// the preview image, and the canonical link tells search engines which address to list.
const SITE_URL = process.env.SITE_URL ?? 'https://futurexoman.com/';

// `npm run build`: the real site (Cloudflare Pages, futurexoman.com), files kept separate.
// `npm run build:preview`: the private preview, with fonts and images inlined.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', SITE_URL) }],
  build: {
    // The home page plus the legal pages, each at its own address (/privacy/, /terms/, /legal/).
    rollupOptions: { input: { main: 'index.html', privacy: 'privacy/index.html', terms: 'terms/index.html', legal: 'legal/index.html' } },
    assetsInlineLimit: mode === 'preview' ? 50_000_000 : 4096,
    cssCodeSplit: false,
    sourcemap: false,
  },
}));
