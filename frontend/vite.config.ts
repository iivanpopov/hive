import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { defineConfig } from 'vite'
import svgr from 'vite-plugin-svgr'

export default defineConfig({
  plugins: [
    svgr(),
    tanstackRouter({
      routesDirectory: path.resolve(__dirname, 'src/app/routes'),
      generatedRouteTree: path.resolve(__dirname, 'generated/routeTree.gen.ts'),
      target: 'react',
      autoCodeSplitting: true,
    }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@/generated': path.resolve(__dirname, 'generated'),
      '@': path.resolve(__dirname, 'src'),
    },
    extensions: ['.tsx', '.ts', '.json', '.js'],
  },
})
