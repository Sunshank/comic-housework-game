import { defineConfig } from 'vite';

export default defineConfig({
  // 相对路径打包,便于小游戏容器/任意目录托管
  base: './',
  server: {
    host: true, // 允许局域网访问,方便手机真机调试触控
    port: 5173,
  },
  build: {
    target: 'es2018',
  },
});
