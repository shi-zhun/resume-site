import { defineConfig } from 'vite';

export default defineConfig({
  // 相对路径：产物可部署到任意静态托管（含子路径），无需改配置
  base: './',
  server: { port: 5175 },
});
