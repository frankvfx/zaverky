import tseslint from "typescript-eslint";
import minimal from "./src/minimal/eslint/index.mjs";

export default [
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts"] },
  ...minimal({ files: ["src/ui/**/*.{ts,tsx}", "src/app/**/*.{ts,tsx}"], ignores: ["src/minimal/**"] }),
  { files: ["src/**/*.{ts,tsx}", "test/**/*.ts"], languageOptions: { parser: tseslint.parser } },
];
