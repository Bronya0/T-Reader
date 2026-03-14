import { defineConfig } from "vite";
// HBuilderX 内置提供 @dcloudio/vite-plugin-uni，项目本身无需安装 vite 或 dcloudio
// @ts-ignore
import uni from "@dcloudio/vite-plugin-uni";

export default defineConfig({
  plugins: [uni()],
});
