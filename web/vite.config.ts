import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    // コンテナ外（ホストのブラウザ）から届くように 0.0.0.0 で待ち受ける
    host: true,
    port: 5173,
    strictPort: true,
    // Docker のバインドマウント越しだとファイル変更イベントが届かないことがあるため
    watch: { usePolling: true },
  },
});
