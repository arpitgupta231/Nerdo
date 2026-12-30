import { X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { supabaseRootCa } from "../src/lib/supabase-ca";

it("traces the verified public Supabase root in hosted deployments", async () => {
  const path = "./certs/prod-ca-2021.crt";
  const pem = readFileSync(path, "utf8");
  const ca = new X509Certificate(pem);
  expect(supabaseRootCa.trim()).toBe(pem.replaceAll("\r\n", "\n").trim());
  expect(pem.replaceAll("\r\n", "\n").trim()).toBe(ca.toString().trim());
  expect(ca.ca && ca.verify(ca.publicKey)).toBe(true);
  expect(ca.fingerprint256).toBe(
    "80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA",
  );
  expect(Date.now()).toBeGreaterThan(Date.parse(ca.validFrom));
  expect(Date.now()).toBeLessThan(Date.parse(ca.validTo));
  try {
    for (const env of ["preview", "production", "development", undefined]) {
      vi.stubEnv("VERCEL_ENV", env);
      vi.resetModules();
      const { default: config } = await import("../next.config");
      const files = config.outputFileTracingIncludes?.["/*"] ?? [];
      expect(files.includes(path)).toBe(
        env === "preview" || env === "production",
      );
    }
  } finally {
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});
