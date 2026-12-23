import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import process from "node:process";
import { pool } from "../../config/db.js";

const googleClient = new OAuth2Client();

const TRANSIENT_ERROR_CODES = [
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
];

let cachedAvatarSupport = null;

async function supportsAvatarColumn() {
  if (cachedAvatarSupport === true) return true;
  try {
    const [rows] = await pool.query("SHOW COLUMNS FROM users LIKE 'avatar_url'");
    const exists = rows.length > 0;
    if (exists) cachedAvatarSupport = true;
    return exists;
  } catch {
    return false;
  }
}

const signToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET belum dikonfigurasi");
  }
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
};

const normalizeEmail = (email) => String(email).trim().toLowerCase();

const sanitizeAvatarUrl = (value) => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed.startsWith("https://")) return null;
  return trimmed.slice(0, 255);
};

const formatUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  avatar_url: user.avatar_url ?? null,
  has_google: Boolean(user.google_id),
});

const sendDatabaseError = (res, error) => {
  console.error("Database/auth error:", error);
  return res.status(500).json({ message: "Terjadi kesalahan pada server" });
};

async function verifyGoogleCredential(credential, clientId) {
  const ticket = await googleClient.verifyIdToken({
    idToken: credential,
    audience: clientId,
  });
  return ticket.getPayload();
}

async function verifyGoogleAccessToken(accessToken, clientId) {
  const tokenInfo = await googleClient.getTokenInfo(accessToken);
  const audienceMatches = tokenInfo.aud === clientId || tokenInfo.azp === clientId;

  if (!audienceMatches) {
    const audienceError = new Error("Google token audience mismatch");
    audienceError.code = "INVALID_AUDIENCE";
    throw audienceError;
  }

  const response = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    const infoError = new Error(`Google userinfo failed with status ${response.status}`);
    infoError.status = response.status;
    throw infoError;
  }

  return response.json();
}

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
      [name.trim().slice(0, 100), normalizedEmail, hash]
    );

    const hasAvatar = await supportsAvatarColumn();
    const userColumns = hasAvatar
      ? "id, name, email, role, google_id, avatar_url"
      : "id, name, email, role, google_id";
    const [rows] = await pool.query(
      `SELECT ${userColumns} FROM users WHERE id = ?`,
      [result.insertId]
    );
    const user = rows[0];

    return res.status(201).json({ token: signToken(user), user: formatUser(user) });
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
    const hasAvatar = await supportsAvatarColumn();
    const userColumns = hasAvatar
      ? "id, name, email, password, role, google_id, avatar_url"
      : "id, name, email, password, role, google_id";
    const [rows] = await pool.query(
      `SELECT ${userColumns} FROM users WHERE email = ?`,
      [normalizeEmail(email)]
    );
    const user = rows[0];

    if (user && !user.password && user.google_id) {
      return res.status(401).json({
        message: "Akun ini terdaftar menggunakan Google. Silakan klik Masuk dengan Google.",
      });
    }

    const valid = user?.password && (await bcrypt.compare(password, user.password));
    if (!valid) {
      return res.status(401).json({ message: "Email atau password salah" });
    }

    return res.json({
      token: signToken(user),
      user: formatUser(user),
    });
  } catch (error) {
    return sendDatabaseError(res, error);
  }
}

export async function googleLogin(req, res) {
  const { credential, accessToken } = req.body ?? {};
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    return res.status(503).json({ message: "Login Google belum dikonfigurasi di server" });
  }

  const hasCredential = typeof credential === "string" && credential.length > 0;
  const hasAccessToken = typeof accessToken === "string" && accessToken.length > 0;

  if (!hasCredential && !hasAccessToken) {
    return res.status(400).json({ message: "Token Google wajib diisi" });
  }

  let payload;
  try {
    payload = hasCredential
      ? await verifyGoogleCredential(credential, clientId)
      : await verifyGoogleAccessToken(accessToken, clientId);
  } catch (error) {
    const status = error?.status || error?.response?.status;
    if (TRANSIENT_ERROR_CODES.includes(error?.code) || status >= 500) {
      console.error("Google token verification service is unavailable", error?.code || status);
      return res.status(503).json({ message: "Verifikasi Google sedang tidak tersedia. Coba lagi sebentar." });
    }
    return res.status(401).json({ message: "Token Google tidak valid atau sudah kedaluwarsa" });
  }

  const isEmailVerified = payload?.email_verified === true || payload?.email_verified === "true";
  if (!payload?.sub || !payload.email || !isEmailVerified) {
    return res.status(401).json({ message: "Akun Google tidak memiliki email terverifikasi" });
  }

  const email = normalizeEmail(payload.email);
  const picture = sanitizeAvatarUrl(payload.picture);
  let user;
  let isNewUser = false;

  try {
    const hasAvatar = await supportsAvatarColumn();
    const userColumns = hasAvatar
      ? "id, name, email, role, google_id, avatar_url"
      : "id, name, email, role, google_id";

    const [googleUsers] = await pool.query(
      `SELECT ${userColumns} FROM users WHERE google_id = ?`,
      [payload.sub]
    );
    user = googleUsers[0];

    if (user) {
      if (hasAvatar && picture && !user.avatar_url) {
        await pool.query("UPDATE users SET avatar_url = ? WHERE id = ?", [picture, user.id]);
        user.avatar_url = picture;
      }
    } else {
      const [emailUsers] = await pool.query(
        `SELECT ${userColumns} FROM users WHERE email = ?`,
        [email]
      );
      user = emailUsers[0];

      if (user) {
        if (user.google_id && user.google_id !== payload.sub) {
          return res.status(409).json({
            message: "Email sudah terhubung ke akun Google lain",
          });
        }

        if (hasAvatar) {
          await pool.query(
            "UPDATE users SET google_id = ?, avatar_url = COALESCE(avatar_url, ?) WHERE id = ?",
            [payload.sub, picture, user.id]
          );
          user.avatar_url = user.avatar_url || picture;
        } else {
          await pool.query("UPDATE users SET google_id = ? WHERE id = ?", [payload.sub, user.id]);
        }
        user.google_id = payload.sub;
      } else {
        const name = String(payload.name || email.split("@")[0]).trim().slice(0, 100);
        const insertResult = hasAvatar
          ? await pool.query(
              "INSERT INTO users (name, email, password, google_id, avatar_url) VALUES (?, ?, NULL, ?, ?)",
              [name, email, payload.sub, picture]
            )
          : await pool.query(
              "INSERT INTO users (name, email, password, google_id) VALUES (?, ?, NULL, ?)",
              [name, email, payload.sub]
            );
        const [createdUsers] = await pool.query(
          `SELECT ${userColumns} FROM users WHERE id = ?`,
          [insertResult[0].insertId]
        );
        user = createdUsers[0];
        isNewUser = true;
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
    user: formatUser(user),
    isNewUser,
  });
}

export async function me(req, res) {
  try {
    const hasAvatar = await supportsAvatarColumn();
    const userColumns = hasAvatar
      ? "id, name, email, role, google_id, avatar_url"
      : "id, name, email, role, google_id";
    const [rows] = await pool.query(
      `SELECT ${userColumns} FROM users WHERE id = ?`,
      [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ message: "User tidak ditemukan" });
    return res.json({ user: formatUser(rows[0]) });
  } catch (error) {
    return sendDatabaseError(res, error);
  }
}
