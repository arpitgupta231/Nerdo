import base from "./vitest.config.mts";
import { defineConfig, mergeConfig } from "vitest/config";
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
export default mergeConfig(
  base,
  defineConfig({
    test: {
      include: [
        "tests/database.integration.ts",
        "tests/public-profile.database.integration.ts",
      ],
      testTimeout: 30000,
    },
  }),
);
