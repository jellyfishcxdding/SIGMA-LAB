import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import jwt from "jsonwebtoken";
import process from "node:process";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "route-tests-only-secret";
process.env.CLIENT_URL = "http://localhost:5173";

const [{ default: app }, { pool }] = await Promise.all([
  import("../src/app.js"),
  import("../config/db.js"),
]);

const originalQuery = pool.query;
const originalConsoleError = console.error;
const queryCalls = [];
let queryHandler;
let server;
let baseUrl;

const request = (path, options = {}) => fetch(`${baseUrl}${path}`, {
  ...options,
  headers: {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    Connection: "close",
    ...options.headers,
  },
});

const jsonRequest = (path, body, options = {}) => request(path, {
  ...options,
  method: options.method || "POST",
  body: JSON.stringify(body),
});

const sessionCookie = (role, id = 7) => (
  `sigma_session=${jwt.sign({ id, role, sv: 0 }, process.env.JWT_SECRET)}`
);

describe("API routes and input validation", () => {
  before(async () => {
    server = app.listen(0);
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
    pool.query = (...args) => {
      queryCalls.push(args);
      return queryHandler(...args);
    };
    console.error = () => {};
  });

  beforeEach(() => {
    queryCalls.length = 0;
    queryHandler = async () => {
      throw new Error("Unexpected database query");
    };
  });

  after(async () => {
    console.error = originalConsoleError;
    pool.query = originalQuery;
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  it("returns public project data from the content route", async () => {
    const projects = [{ id: 2, title: "Test project", status: "open" }];
    queryHandler = async () => [projects, []];

    const response = await request("/api/projects");

    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).projects, projects);
    assert.match(queryCalls[0][0], /FROM projects/);
  });

  it("returns a JSON 500 response when a content query fails", async () => {
    queryHandler = async () => {
      throw new Error("Database unavailable");
    };

    const response = await request("/api/portfolios");

    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { message: "Terjadi kesalahan pada server" });
  });

  it("creates project requests with normalized contact email", async () => {
    queryHandler = async () => [{ insertId: 31 }, []];

    const response = await jsonRequest("/api/project-requests", {
      projectName: "  Website  ",
      description: "  Build a site  ",
      name: "  Alex  ",
      email: "  ALEX@example.test  ",
    });

    assert.equal(response.status, 201);
    assert.equal((await response.json()).requestId, 31);
    assert.deepEqual(queryCalls[0][1], ["Website", "Build a site", "Alex", "alex@example.test"]);
  });

  it("rejects malformed project request types and email before querying the database", async () => {
    const invalidPayloads = [
      { projectName: ["array"], description: "Description", name: "Alex", email: "alex@example.test" },
      { projectName: "Website", description: "Description", name: "Alex", email: "bad-address" },
    ];

    for (const payload of invalidPayloads) {
      const response = await jsonRequest("/api/project-requests", payload);
      assert.equal(response.status, 400);
    }
    assert.equal(queryCalls.length, 0);
  });

  it("returns a JSON 500 response when project request persistence fails", async () => {
    queryHandler = async () => {
      throw new Error("Database unavailable");
    };

    const response = await jsonRequest("/api/project-requests", {
      projectName: "Website",
      description: "Description",
      name: "Alex",
      email: "alex@example.test",
    });

    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { message: "Terjadi kesalahan pada server" });
  });

  it("requires authentication and admin role for admin routes", async () => {
    const unauthenticated = await request("/api/admin/projects");
    assert.equal(unauthenticated.status, 401);

    queryHandler = async () => [[{ id: 7, role: "user", session_version: 0 }], []];
    const nonAdmin = await request("/api/admin/projects", {
      headers: { Cookie: sessionCookie("user") },
    });

    assert.equal(nonAdmin.status, 403);
    assert.equal(queryCalls.length, 1);
  });

  it("allows an admin to create a project with a valid payload", async () => {
    queryHandler = async (sql) => {
      if (sql.includes("SELECT id, role, session_version")) {
        return [[{ id: 7, role: "admin", session_version: 0 }], []];
      }
      return [{ insertId: 42 }, []];
    };

    const response = await jsonRequest("/api/admin/projects", {
      title: "  Admin project ",
      status: "in_progress",
    }, {
      headers: {
        Cookie: sessionCookie("admin"),
        Origin: process.env.CLIENT_URL,
      },
    });

    assert.equal(response.status, 201);
    assert.equal((await response.json()).id, 42);
    assert.deepEqual(queryCalls[1][1], ["Admin project", null, null, "in_progress"]);
  });

  it("rejects malformed admin fields and non-HTTP portfolio URLs", async () => {
    queryHandler = async () => [[{ id: 7, role: "admin", session_version: 0 }], []];
    const adminHeaders = {
      Cookie: sessionCookie("admin"),
      Origin: process.env.CLIENT_URL,
    };

    const projectResponse = await jsonRequest("/api/admin/projects", {
      title: 99,
      status: "open",
    }, { headers: adminHeaders });
    const portfolioResponse = await jsonRequest("/api/admin/portfolios", {
      name: "Portfolio",
      creator: "Alex",
      url: "javascript:alert(1)",
    }, { headers: adminHeaders });

    assert.equal(projectResponse.status, 400);
    assert.equal(portfolioResponse.status, 400);
    assert.equal(queryCalls.length, 2);
  });

  it("rejects invalid admin request IDs and status payloads", async () => {
    queryHandler = async () => [[{ id: 7, role: "admin", session_version: 0 }], []];
    const options = {
      headers: {
        Cookie: sessionCookie("admin"),
        Origin: process.env.CLIENT_URL,
      },
    };

    const invalidId = await jsonRequest("/api/admin/projects/0", {}, {
      ...options,
      method: "PUT",
    });
    const invalidStatus = await jsonRequest("/api/admin/project-requests/1/status", [], {
      ...options,
      method: "PATCH",
    });

    assert.equal(invalidId.status, 400);
    assert.equal(invalidStatus.status, 400);
    assert.equal(queryCalls.length, 2);
  });

  it("rejects invalid auth input types without querying user records", async () => {
    const response = await jsonRequest("/api/auth/login", {
      email: "alex@example.test",
      password: "valid-password",
      remember: "true",
    }, { headers: { Origin: process.env.CLIENT_URL } });

    assert.equal(response.status, 400);
    assert.equal(queryCalls.length, 0);
  });

  it("returns and updates authenticated user profile fields", async () => {
    queryHandler = async (sql) => {
      if (sql.includes("SELECT id, role, session_version")) {
        return [[{ id: 7, role: "user", session_version: 0 }], []];
      }
      if (sql.includes("UPDATE users")) {
        return [{ affectedRows: 1 }, []];
      }
      return [[{
        id: 7,
        name: "Alex Mahasiswa",
        email: "alex@example.test",
        role: "user",
        account_role: "mahasiswa",
        phone: "08123456789",
        student_id: "123456",
        department: "Teknik Informatika",
        bio: "Pengembang web",
        avatar_url: null,
        email_verified: 1,
      }], []];
    };

    const headers = {
      Cookie: sessionCookie("user"),
      Origin: process.env.CLIENT_URL,
    };
    const getResponse = await request("/api/auth/me", { headers });
    assert.equal(getResponse.status, 200);
    assert.equal((await getResponse.json()).user.accountRole, "mahasiswa");

    const updateResponse = await jsonRequest("/api/auth/profile", {
      name: "Alex Mahasiswa",
      accountRole: "dosen_pembimbing_klub",
      phone: "08123456789",
      studentId: "123456",
      department: "Teknik Informatika",
      bio: "Pembimbing klub",
      avatarUrl: "",
    }, { ...{ headers }, method: "PUT" });
    assert.equal(updateResponse.status, 200);
  });

  it("rejects an invalid account role during profile update", async () => {
    queryHandler = async (sql) => {
      if (sql.includes("SELECT id, role, session_version")) {
        return [[{ id: 7, role: "user", session_version: 0 }], []];
      }
      throw new Error("Unexpected profile query");
    };

    const response = await jsonRequest("/api/auth/profile", {
      name: "Alex",
      accountRole: "superuser",
    }, {
      headers: {
        Cookie: sessionCookie("user"),
        Origin: process.env.CLIENT_URL,
      },
      method: "PUT",
    });
    assert.equal(response.status, 400);
  });

  it("returns a JSON 400 response for malformed JSON", async () => {
    const response = await request("/api/project-requests", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Connection: "close",
      },
      body: "{\"projectName\":",
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { message: "JSON request tidak valid" });
  });

  it("returns a JSON 413 response when the request body exceeds the parser limit", async () => {
    const response = await request("/api/project-requests", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Connection: "close",
      },
      body: JSON.stringify({ description: "x".repeat(110 * 1024) }),
    });

    assert.equal(response.status, 413);
    assert.deepEqual(await response.json(), { message: "Ukuran request terlalu besar" });
  });
});
