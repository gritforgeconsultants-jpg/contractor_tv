import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  {
    ignores: [
      "**/.next/**",
      "**/node_modules/**",
      "**/next-env.d.ts",
      "**/playwright-report/**",
      "**/test-results/**",
    ],
  },
  ...next,
  ...typescript,
  { settings: { next: { rootDir: "apps/web" } } },
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { fixStyle: "inline-type-imports", disallowTypeAnnotations: false },
      ],
    },
  },
  {
    // The contract is the only way to a backend. See AGENTS.md, rule 2.
    files: ["apps/web/src/{app,components,features,lib}/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["**/services/mock/**", "**/services/http"], message: "Use the api from @/services." },
          ],
        },
      ],
      "no-restricted-globals": ["error", { name: "fetch", message: "Use the api from @/services." }],
    },
  },
];
export default config;
