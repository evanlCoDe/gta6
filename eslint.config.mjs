import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // The source app's classic browser scripts are kept verbatim.
    "public/**",
  ]),
  {
    files: ["src/components/sites/gtgta/**/*.{ts,tsx}"],
    rules: {
      // These images are pixel-exact source assets; Next Image would rewrite them.
      "@next/next/no-img-element": "off",
    },
  },
]);

export default eslintConfig;
