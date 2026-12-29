import dns from 'node:dns'
import { performance } from 'node:perf_hooks'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

dns.setDefaultResultOrder('ipv4first')

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function cleanDevOutput() {
  return {
    name: 'clean-dev-output',
    apply: 'serve',
    config: () => ({ logLevel: 'warn', clearScreen: false }),
    configureServer(server) {
      const t0 = performance.now()
      server.httpServer?.once('listening', () => {
        const useColor = !process.env.NO_COLOR
        const fmt = (code, str) => (useColor ? `\x1b[${code}m${str}\x1b[0m` : str)
        const port = server.config.server.port || 5173
        const ms = Math.max(1, Math.round(performance.now() - (global.__vite_start_time ?? t0)))

        console.log(
          [
            '',
            `  ${fmt('1;32', '●')} ${fmt('1;97', 'TAMIM SEEDS')}  ${fmt('1;30;42', ' FRONTEND ')}  ${fmt('2', `ready in ${ms}ms`)}`,
            '',
            `  ${fmt('32', '➜')}  ${fmt('1', 'Local   ')} ${fmt('96', `http://localhost:${port}`)}`,
            `  ${fmt('32', '➜')}  ${fmt('1', 'Status  ')} ${fmt('2', 'Storefront & /admin ready  ·  API proxy active')}`,
            '',
          ].join('\n'),
        )
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), cleanDevOutput(), {
    name: 'catalog-entry',
    apply: (_, env) => env.mode === 'catalog',
    transformIndexHtml: {
      order: 'pre',
      handler: html => html.replace('<script type="module" src="/src/main.jsx"></script>', '<link rel="stylesheet" href="/src/index.css" />'),
    },
  }],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
      '/demo': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
    },
  },
})
