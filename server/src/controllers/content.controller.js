import { pool } from "../../config/db.js";

export async function listProjects(req, res) {
  try {
    const [projects] = await pool.query(
      `SELECT id, title, description, image, status, created_at
       FROM projects
       ORDER BY created_at DESC, id DESC`
    );

    return res.json({ projects });
  } catch (error) {
    console.error("Project list database error:", error);
    return res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
}

export async function listPortfolios(req, res) {
  try {
    const [portfolios] = await pool.query(
      `SELECT id, name, creator, image, url, description, created_at
       FROM portfolios
       ORDER BY created_at DESC, id DESC`
    );

    return res.json({ portfolios });
  } catch (error) {
    console.error("Portfolio list database error:", error);
    return res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
}
