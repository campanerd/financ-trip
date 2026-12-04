import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // O site fica em campanerd.github.io/financ-trip/
  base: '/financ-trip/',
  plugins: [
    preact(),
    VitePWA({
      // Atualiza o app sozinho quando uma versão nova é publicada
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      workbox: {
        // A biblioteca da IA (cerca de 6 MB) fica fora do que o app guarda ao instalar: só baixa
        // quando a pessoa liga o teste de lançar por frase. Depois de baixada, fica guardada.
        globIgnores: ['**/webllm-*.js'],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/webllm-.*\.js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'phrase-ai', expiration: { maxEntries: 2 } },
          },
        ],
      },
      manifest: {
        name: 'MetaTrip',
        short_name: 'MetaTrip',
        description:
          'Planejamento financeiro pessoal: o mês, a caixinha e a meta (viagem, carro, imóvel ou outra).',
        lang: 'pt-BR',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0e2a66',
        theme_color: '#0e2a66',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: {
    // Simula o navegador para testar os componentes
    environment: 'jsdom',
  },
});
