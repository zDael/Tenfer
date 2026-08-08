import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// A partir do Next 16 o eslint-config-next já vem em flat config, o formato
// nativo do ESLint 9. No Next 15 ele ainda era .eslintrc e precisava do
// FlatCompat como tradutor — que saiu junto com o upgrade.
const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
