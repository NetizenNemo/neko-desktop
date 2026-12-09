import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    // 本地开发：/api/* 转发到草猫猫计数器后端（python server/caomao_counter.py 8787）
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
    watch: {
      // 忽略编辑器原子写产生的临时文件/目录，避免 EBUSY 崩溃
      ignored: [
        '**/.*.tmp', '**/*.tmp', '**/.*.tmpdir/**', '**/.tmp/**',
        '**/node_modules/**', '**/.npm-cache/**', '**/dist/**',
        // GIF 表情包是静态资源，不需要 HMR 监听（监听会 EBUSY）
        '**/public/gifs/**', '**/public/*.jpg', '**/public/*.png',
      ],
    },
  },
})
