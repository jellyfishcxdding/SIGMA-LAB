import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-jwt-secret-key";
process.env.GOOGLE_CLIENT_ID = "test-google-client-id.apps.googleusercontent.com";

const { pool } = await import("../config/db.js");
const { googleLogin } = await import("../src/controllers/auth.controller.js");

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe("POST /api/auth/google controller", () => {
  const originalClientId = process.env.GOOGLE_CLIENT_ID;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    process.env.GOOGLE_CLIENT_ID = originalClientId;
    process.env.JWT_SECRET = "test-jwt-secret-key";
  });

  afterEach(() => {
    mock.restoreAll();
    globalThis.fetch = originalFetch;
    process.env.GOOGLE_CLIENT_ID = originalClientId;
  });

  it("returns 503 when GOOGLE_CLIENT_ID is not configured", async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    const req = { body: { accessToken: "tok" } };
    const res = createMockRes();

    await googleLogin(req, res);

    assert.equal(res.statusCode, 503);
    assert.match(res.body.message, /belum dikonfigurasi/i);
  });

  it("returns 400 when neither credential nor accessToken is provided", async () => {
    const req = { body: {} };
    const res = createMockRes();

    await googleLogin(req, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /wajib diisi/i);
  });

  it("rejects accessToken issued for a different Google client ID", async () => {
    mock.method(OAuth2Client.prototype, "getTokenInfo", async () => ({
      aud: "other-app-client-id.apps.googleusercontent.com",
      scopes: ["openid", "email", "profile"],
      expiry_date: Date.now() + 3600_000,
    }));

    const req = { body: { accessToken: "wrong-audience-token" } };
    const res = createMockRes();

    await googleLogin(req, res);

    assert.equal(res.statusCode, 401);
  });

  it("creates a new user with avatar_url for a brand-new verified Google email", async () => {
    mock.method(OAuth2Client.prototype, "getTokenInfo", async () => ({
      aud: process.env.GOOGLE_CLIENT_ID,
      scopes: ["openid", "email", "profile"],
      expiry_date: Date.now() + 3600_000,
    }));

    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        sub: "google-sub-new-1",
        email: "NewStudent@Example.com",
        email_verified: true,
        name: "Budi Santoso",
        picture: "https://lh3.googleusercontent.com/a/photo-1",
      }),
    });

    const queries = [];
    mock.method(pool, "query", async (sql, params) => {
      queries.push({ sql, params });
      if (sql.startsWith("SHOW COLUMNS")) return [[{ Field: "avatar_url" }]];
      if (sql.includes("WHERE google_id = ?")) return [[]];
      if (sql.includes("WHERE email = ?")) return [[]];
      if (sql.startsWith("INSERT INTO users")) return [{ insertId: 42 }];
      if (sql.includes("WHERE id = ?")) {
        return [[{
          id: 42,
          name: "Budi Santoso",
          email: "newstudent@example.com",
          role: "user",
          google_id: "google-sub-new-1",
          avatar_url: "https://lh3.googleusercontent.com/a/photo-1",
        }]];
      }
      throw new Error(`Unexpected query: ${sql}`);
    });

    const req = { body: { accessToken: "valid-token" } };
    const res = createMockRes();

    await googleLogin(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.isNewUser, true);
    assert.equal(res.body.user.id, 42);
    assert.equal(res.body.user.email, "newstudent@example.com");
    assert.equal(res.body.user.avatar_url, "https://lh3.googleusercontent.com/a/photo-1");
    assert.equal(res.body.user.has_google, true);

    const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
    assert.equal(decoded.id, 42);
    assert.ok(queries.some((q) => q.sql.startsWith("INSERT INTO users")));
  });

  it("links Google account safely to an existing email/password user without duplicating", async () => {
    mock.method(OAuth2Client.prototype, "getTokenInfo", async () => ({
      aud: process.env.GOOGLE_CLIENT_ID,
      scopes: ["openid", "email", "profile"],
      expiry_date: Date.now() + 3600_000,
    }));

    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        sub: "google-sub-link-2",
        email: "existing@example.com",
        email_verified: true,
        name: "Siti Aminah",
        picture: "https://lh3.googleusercontent.com/a/photo-2",
      }),
    });

    const queries = [];
    mock.method(pool, "query", async (sql, params) => {
      queries.push({ sql, params });
      if (sql.startsWith("SHOW COLUMNS")) return [[{ Field: "avatar_url" }]];
      if (sql.includes("WHERE google_id = ?")) return [[]];
      if (sql.includes("WHERE email = ?")) {
        return [[{
          id: 7,
          name: "Siti Aminah",
          email: "existing@example.com",
          role: "user",
          google_id: null,
          avatar_url: null,
        }]];
      }
      if (sql.startsWith("UPDATE users SET google_id")) return [{ affectedRows: 1 }];
      throw new Error(`Unexpected query: ${sql}`);
    });

    const req = { body: { accessToken: "valid-token" } };
    const res = createMockRes();

    await googleLogin(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.isNewUser, false);
    assert.equal(res.body.user.id, 7);
    assert.equal(res.body.user.has_google, true);
    assert.equal(res.body.user.avatar_url, "https://lh3.googleusercontent.com/a/photo-2");
    assert.ok(!queries.some((q) => q.sql.startsWith("INSERT INTO users")));
    assert.ok(queries.some((q) => q.sql.startsWith("UPDATE users SET google_id")));
  });

  it("rejects with 409 when existing email is already linked to a different Google account", async () => {
    mock.method(OAuth2Client.prototype, "getTokenInfo", async () => ({
      aud: process.env.GOOGLE_CLIENT_ID,
      scopes: ["openid", "email", "profile"],
      expiry_date: Date.now() + 3600_000,
    }));

    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        sub: "google-sub-different",
        email: "taken@example.com",
        email_verified: true,
        name: "Someone",
      }),
    });

    mock.method(pool, "query", async (sql) => {
      if (sql.startsWith("SHOW COLUMNS")) return [[{ Field: "avatar_url" }]];
      if (sql.includes("WHERE google_id = ?")) return [[]];
      if (sql.includes("WHERE email = ?")) {
        return [[{
          id: 9,
          name: "Owner",
          email: "taken@example.com",
          role: "user",
          google_id: "google-sub-original",
          avatar_url: null,
        }]];
      }
      throw new Error(`Unexpected query: ${sql}`);
    });

    const req = { body: { accessToken: "valid-token" } };
    const res = createMockRes();

    await googleLogin(req, res);

    assert.equal(res.statusCode, 409);
    assert.match(res.body.message, /akun Google lain/i);
  });
});
