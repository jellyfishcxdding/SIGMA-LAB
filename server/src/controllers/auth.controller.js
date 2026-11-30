import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import process from "node:process";
import { pool } from "../../config/db.js";

const googleClient = new OAuth2Client();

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

    const valid = user?.password && (await bcrypt.compare(password, user.password));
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

export async function googleLogin(req, res) {
  const { credential } = req.body ?? {};
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    return res.status(503).json({ message: "Login Google belum dikonfigurasi" });
  }
  if (typeof credential !== "string" || !credential) {
    return res.status(400).json({ message: "Token Google wajib diisi" });
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });
    payload = ticket.getPayload();
  } catch (error) {
    const transientCodes = ["ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN"];
    if (transientCodes.includes(error?.code) || error?.response?.status >= 500) {
      console.error("Google token verification service is unavailable", error?.code || error.response.status);
      return res.status(503).json({ message: "Verifikasi Google sedang tidak tersedia" });
    }
    return res.status(401).json({ message: "Token Google tidak valid" });
  }

  if (!payload?.sub || !payload.email || payload.email_verified !== true) {
    return res.status(401).json({ message: "Akun Google tidak memiliki email terverifikasi" });
  }

  const email = normalizeEmail(payload.email);
  let user;

  try {
    const [googleUsers] = await pool.query(
      "SELECT id, name, email, role, google_id FROM users WHERE google_id = ?",
      [payload.sub]
    );
    user = googleUsers[0];

    if (!user) {
      const [emailUsers] = await pool.query(
        "SELECT id, name, email, role, google_id FROM users WHERE email = ?",
        [email]
      );
      user = emailUsers[0];

      if (user?.google_id && user.google_id !== payload.sub) {
        return res.status(409).json({ message: "Email sudah terhubung ke akun Google lain" });
      }

      if (user) {
        if (!user.google_id) {
          await pool.query(
            "UPDATE users SET google_id = ? WHERE id = ? AND google_id IS NULL",
            [payload.sub, user.id]
          );
          const [linkedUsers] = await pool.query(
            "SELECT id, name, email, role, google_id FROM users WHERE id = ?",
            [user.id]
          );
          user = linkedUsers[0];
        }

        if (user.google_id !== payload.sub) {
          return res.status(409).json({ message: "Email sudah terhubung ke akun Google lain" });
        }
      } else {
        const name = String(payload.name || email.split("@")[0]).slice(0, 100);
        const [result] = await pool.query(
          "INSERT INTO users (name, email, password, google_id) VALUES (?, ?, NULL, ?)",
          [name, email, payload.sub]
        );
        const [createdUsers] = await pool.query(
          "SELECT id, name, email, role FROM users WHERE id = ?",
          [result.insertId]
        );
        user = createdUsers[0];
      }
    }
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Akun Google sudah terhubung ke pengguna lain" });
    }
    return sendDatabaseError(res, error);
  }

  return res.json({
    token: signToken(user),
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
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