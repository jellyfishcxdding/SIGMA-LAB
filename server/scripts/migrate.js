import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";
import process from "node:process";
import dotenv from "dotenv";

dotenv.config({
  path: fileURLToPath(new URL("../.env", import.meta.url)),
});

const migrationDirectory = fileURLToPath(
  new URL("../database/migrations/", import.meta.url)
);
const migrationPattern = /^\d{8}_[a-z0-9_]+\.sql$/;
const migrationLockName = "sigma_lab_schema_migrations";

async function runMigrations() {
  if (!process.env.DB_NAME) {
    throw new Error("DB_NAME wajib dikonfigurasi untuk menjalankan migrasi");
  }

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME,
    multipleStatements: true,
  });
  let lockAcquired = false;

  try {
    const [lockRows] = await connection.query("SELECT GET_LOCK(?, 60) AS acquired", [
      migrationLockName,
    ]);
    lockAcquired = lockRows[0]?.acquired === 1;
    if (!lockAcquired) {
      throw new Error("Tidak berhasil memperoleh lock untuk migrasi database");
    }

    await connection.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
        version varchar(255) NOT NULL,
        applied_at timestamp NOT NULL DEFAULT current_timestamp(),
        PRIMARY KEY (version)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );

    const files = (await readdir(migrationDirectory))
      .filter((file) => migrationPattern.test(file))
      .sort();
    const [rows] = await connection.query("SELECT version FROM schema_migrations");
    const appliedVersions = new Set(rows.map(({ version }) => version));
    let newlyApplied = 0;

    for (const file of files) {
      if (appliedVersions.has(file)) continue;

      const sql = await readFile(new URL(`../database/migrations/${file}`, import.meta.url), "utf8");
      if (!sql.trim()) throw new Error(`File migrasi kosong: ${file}`);

      console.log(`Menerapkan migrasi ${file}`);
      await connection.query(sql);
      await connection.query("INSERT INTO schema_migrations (version) VALUES (?)", [file]);
      newlyApplied += 1;
    }

    console.log(
      newlyApplied
        ? `${newlyApplied} migrasi database berhasil diterapkan`
        : "Schema database sudah terbaru"
    );
  } finally {
    if (lockAcquired) {
      await connection.query("SELECT RELEASE_LOCK(?)", [migrationLockName]);
    }
    await connection.end();
  }
}

runMigrations().catch((error) => {
  console.error("Migrasi database gagal:", error);
  process.exitCode = 1;
});
