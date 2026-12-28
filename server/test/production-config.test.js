import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import process from "node:process";

const serverDirectory = fileURLToPath(new URL("../", import.meta.url));
const importAppScript = [
  "import('./src/app.js')",
  "  .then(() => process.exit(0))",
  "  .catch((error) => { console.error(error.message); process.exit(1); });",
].join("\n");

const validProductionEnvironment = {
  ...process.env,
  NODE_ENV: "production",
  PORT: "0",
  CLIENT_URL: "https://sigma.example.com",
  JWT_SECRET: "0123456789abcdef0123456789abcdef",
  DB_HOST: "db",
  DB_NAME: "sigma_db",
  DB_USER: "sigma_app",
  DB_PASSWORD: "database-password",
  SMTP_HOST: "smtp.example.com",
  SMTP_PORT: "587",
  SMTP_SECURE: "false",
  SMTP_USER: "",
  SMTP_PASSWORD: "",
  SMTP_FROM: "Sigma Lab <noreply@example.com>",
};

function importProductionApp(overrides = {}) {
  return spawnSync(
    process.execPath,
    ["--input-type=module", "-e", importAppScript],
    {
      cwd: serverDirectory,
      env: { ...validProductionEnvironment, ...overrides },
      encoding: "utf8",
      timeout: 5000,
    }
  );
}

describe("production environment validation", () => {
  it("starts with complete production configuration", () => {
    const result = importProductionApp();

    assert.equal(result.error, undefined);
    assert.equal(result.status, 0, result.stderr);
  });

  it("rejects a missing SMTP host", () => {
    const result = importProductionApp({ SMTP_HOST: "" });

    assert.equal(result.status, 1);
    assert.match(result.stderr, /SMTP_HOST/);
  });

  it("rejects a short JWT secret", () => {
    const result = importProductionApp({ JWT_SECRET: "short-secret" });

    assert.equal(result.status, 1);
    assert.match(result.stderr, /minimal 32 byte/);
  });

  it("rejects non-HTTPS production origins", () => {
    const result = importProductionApp({ CLIENT_URL: "http://sigma.example.com" });

    assert.equal(result.status, 1);
    assert.match(result.stderr, /HTTPS origin/);
  });

  it("requires SMTP username and password together", () => {
    const result = importProductionApp({ SMTP_USER: "smtp-user" });

    assert.equal(result.status, 1);
    assert.match(result.stderr, /SMTP_USER dan SMTP_PASSWORD/);
  });
});
