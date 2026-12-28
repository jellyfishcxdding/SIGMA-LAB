import jwt from "jsonwebtoken";
import process from "node:process";
import { pool } from "../../config/db.js";
import { SESSION_COOKIE_NAME } from "../utils/session.js";

export async function authenticate(req, res, next) {
  const token = req.cookies?.[SESSION_COOKIE_NAME];

  if (!token) return res.status(401).json({ message: "Token tidak ada" });
  if (!process.env.JWT_SECRET) {
    return res.status(500).json({ message: "Konfigurasi autentikasi server belum lengkap" });
  }
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.get("origin");
    const clientOrigin = new URL(process.env.CLIENT_URL || "http://localhost:5173").origin;
    if (origin && origin !== clientOrigin) {
      return res.status(403).json({ message: "Origin tidak diizinkan" });
    }
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return res.status(401).json({ message: "Token tidak valid atau kedaluwarsa" });
  }

  try {
    const [users] = await pool.query(
      "SELECT id, role, session_version FROM users WHERE id = ?",
      [payload.id]
    );
    const user = users[0];
    if (!user || Number(user.session_version) !== Number(payload.sv)) {
      return res.status(401).json({ message: "Sesi tidak valid atau telah berakhir" });
    }

    req.user = { id: user.id, role: user.role };
    return next();
  } catch (error) {
    console.error("Session validation database error:", error);
    return res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ message: "Hanya admin yang boleh mengakses" });
  }
  next();
}

export function requireTrustedOrigin(req, res, next) {
  const origin = req.get("origin");
  if (!origin) return next();

  const clientOrigin = new URL(process.env.CLIENT_URL || "http://localhost:5173").origin;
  if (origin !== clientOrigin) {
    return res.status(403).json({ message: "Origin tidak diizinkan" });
  }
  next();
}