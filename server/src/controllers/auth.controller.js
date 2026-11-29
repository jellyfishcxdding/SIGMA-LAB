import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../../config/db.js";

const signToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET belum dikonfigurasi");
  }
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
};

const normalizeEmail = (email) => String(email).trim().toLowerCase();

const sendDatabaseError = (res, error) => {
  console.error("Database/auth error:", error);
  return res.status(500).json({ message: "Terjadi kesalahan pada server" });
};

export async function register(req, res) {
  const { name, email, password } = req.body ?? {};

  if (!name?.trim() || !email?.trim() || !password) {
    return res.status(400).json({ message: "Nama, email, dan password wajib diisi" });
  }
  if (password.length < 8) {
    return res.status(400).json({ message: "Password minimal 8 karakter" });
  }

  try {
    const normalizedEmail = normalizeEmail(email);
    const [existing] = await pool.query("SELECT id FROM users WHERE email = ?", [normalizedEmail]);
    if (existing.length > 0) {
      return res.status(409).json({ message: "Email sudah terdaftar" });
    }

    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
      [name.trim(), normalizedEmail, hash]
    );

    const [rows] = await pool.query(
      "SELECT id, name, email, role FROM users WHERE id = ?",
      [result.insertId]
    );
    const user = rows[0];

    return res.status(201).json({ token: signToken(user), user });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Email sudah terdaftar" });
    }
    return sendDatabaseError(res, error);
  }
}

export async function login(req, res) {
  const { email, password } = req.body ?? {};

  if (!email?.trim() || !password) {
    return res.status(400).json({ message: "Email dan password wajib diisi" });
  }

  try {
    const [rows] = await pool.query(
      "SELECT id, name, email, password, role FROM users WHERE email = ?",
      [normalizeEmail(email)]
    );
    const user = rows[0];

    const valid = user && (await bcrypt.compare(password, user.password));
    if (!valid) {
      return res.status(401).json({ message: "Email atau password salah" });
    }

    return res.json({
      token: signToken(user),
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    return sendDatabaseError(res, error);
  }
}

export async function me(req, res) {
  try {
    const [rows] = await pool.query(
      "SELECT id, name, email, role FROM users WHERE id = ?",
      [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ message: "User tidak ditemukan" });
    return res.json({ user: rows[0] });
  } catch (error) {
    return sendDatabaseError(res, error);
  }
}