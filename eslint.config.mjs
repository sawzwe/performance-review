import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      // Keep the layers honest: UI never talks to the database directly.
      "@typescript-eslint/no-restricted-imports": ["error", { patterns: [{ group: ["@/features/*/repo"], allowTypeImports: true, message: "Pages and components go through a feature's service, never its repository." }] }],
    },
  },
  {
    files: ["src/features/**/service.ts", "src/features/**/*.service.ts", "src/features/**/actions.ts", "src/features/**/repo.ts", "src/shared/**"],
    rules: { "@typescript-eslint/no-restricted-imports": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
