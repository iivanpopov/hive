import { defineConfig } from '@hey-api/openapi-ts'

export default defineConfig({
  input: `http://localhost:${process.env.VITE_API_PORT}/openapi`,
  output: 'generated/api',
  plugins: ['@hey-api/client-fetch'],
})
