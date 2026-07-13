import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  // Keep the starter on the flat config export that actually runs under the pinned ESLint/Next toolchain.
  ...nextCoreWebVitals,
  {
    rules: {
      // Data fetching (useEffect -> setState) is an intentional, standard pattern
      // across the app's hooks and panels. This new rule rejects it even when the
      // effect is the correct place to synchronize external state (e.g. loading
      // data on mount), so we disable it to avoid churning working code.
      "react-hooks/set-state-in-effect": "off",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);
