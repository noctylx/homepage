import { readFile } from 'node:fs/promises';
import subsetFont from 'subset-font';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [{
    name: 'homepage-font',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_, bundle) {
      const page = bundle['index.html'];
      if (page?.type !== 'asset') throw new Error('Missing homepage HTML');
      const html = page.source.toString();
      const characters = [...new Set(html.match(/[^\x00-\x7f]/gu))].sort();
      if (!characters.length) return;

      const original = await readFile(new URL('./public/signal/fonts/noctyl-song.woff2', import.meta.url));
      const source = await subsetFont(original, characters.join(''), { targetFormat: 'woff2' });
      const id = this.emitFile({ type: 'asset', name: 'noctyl-song-home.woff2', source });
      const href = `/${this.getFileName(id)}`;
      const range = characters.map(char => `U+${char.codePointAt(0)!.toString(16)}`).join(',');
      // Place the specific ranges after Signal's general face, leaving the original as fallback.
      page.source = html.replace('</head>', `  <link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>
  <style>@font-face{font-family:"Noctyl Song";src:url("${href}") format("woff2");font-weight:200 900;font-display:fallback;unicode-range:${range}}</style>
</head>`);
    },
  }],
  build: {
    // Keep the original viewport fallback and media query syntax.
    cssMinify: false,
  },
});
