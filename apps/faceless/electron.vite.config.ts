import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  main: {},
  preload: {
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/preload/index.ts'),
          twostrangers: resolve('src/preload/twostrangers.ts')
        }
      }
    }
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src')
      }
    },
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/renderer/index.html'),
          screenshot: resolve('src/renderer/screenshot.html'),
          pin: resolve('src/renderer/pin.html'),
          translate: resolve('src/renderer/translate.html')
        }
      }
    },
    plugins: [react(), tailwindcss()]
  }
})
