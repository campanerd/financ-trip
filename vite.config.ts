import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [preact()],
  test: {
    // Simula o navegador para testar os componentes
    environment: 'jsdom',
  },
});
