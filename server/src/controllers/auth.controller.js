import bcrypt from "bcryptjs";
import { Buffer } from "node:buffer";
import { OAuth2Client } from "google-auth-library";
import process from "node:process";
import { pool } from "../../config/db.js";
import { hashAuthToken, sendAuthTokenEmail } from "../utils/auth-tokens.js";
import { clearSession, issueSession } from "../utils/session.js";

const googleClient = new OAuth2Client();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const minimumPasswordLength = 8;
const maximumPasswordBytes = 72;
const dummyPasswordHash = bcrypt.hashSync("not-a-real-user-password", 10);

const normalizeEmail = (email) => email.trim().toLowerCase();
const publicUser = ({
  id,
  name,
  email,
  role,
  account_role,
  phone,
  student_id,
  department,
  bio,
  avatar_url,
}) => ({
  id,
  name,
  email,
  role,
  accountRole: account_role || "mahasiswa",
  phone: phone || "",
  studentId: student_id || "",
  department: department || "",
  bio: bio || "",
  avatarUrl: avatar_url || "",
});
const accountRoles = new Set(["mahasiswa", "dosen", "dosen_pembimbing_klub"]);
const isValidEmail = (email) => (
  typeof email === "string" &&
  email.trim().length <= 150 &&
  emailPattern.test(email.trim())
);

const sendDatabaseError = (res, error) => {
  console.error("Database/auth error:", error);
  return res.status(500).json({ message: "Terjadi kesalahan pada server" });
};

const validateCredentials = ({ email, password }) => (
  isValidEmail(email) &&
  typeof password === "string" &&
  password.length > 0 &&
  Buffer.byteLength(password, "utf8") <= maximumPasswordBytes
);

const validatePassword = (password) => (
  password.length >= minimumPasswordLength &&
  Buffer.byteLength(password, "utf8") <= maximumPasswordBytes
);

async function consumeAuthToken(token, purpose, updateUser) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return false;

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [tokens] = await connection.query(
      `SELECT id, user_id
       FROM auth_tokens
       WHERE token_hash = ? AND purpose = ? AND expires_at > NOW()
       FOR UPDATE`,
      [hashAuthToken(token), purpose]
    );

    if (!tokens[0]) {
      await connection.rollback();
      return false;
    }

    await updateUser(connection, tokens[0].user_id);
    const [deleted] = await connection.query("DELETE FROM auth_tokens WHERE id = ?", [
      tokens[0].id,
    ]);
    if (deleted.affectedRows !== 1) {
      await connection.rollback();
      return false;
    }
    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function register(req, res) {
  const { name, email, password, accountRole, studentId, phone } = req.body ?? {};
  const normalizedAccountRole = accountRoles.has(accountRole) ? accountRole : "mahasiswa";

  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 100 ||
    (accountRole !== undefined && !accountRoles.has(accountRole)) ||
    (studentId !== undefined && (typeof studentId !== "string" || studentId.length > 50)) ||
    (phone !== undefined && (typeof phone !== "string" || phone.length > 32)) ||
    !validateCredentials({ email, password }) ||
    !validatePassword(password)
  ) {
    return res.status(400).json({
      message: `Nama dan email wajib valid; password harus ${minimumPasswordLength}-${maximumPasswordBytes} byte`,
    });
  }

  try {
    const normalizedEmail = normalizeEmail(email);
    const [existing] = await pool.query("SELECT id FROM users WHERE email = ?", [normalizedEmail]);
    if (existing.length > 0) {
      return res.status(409).json({ message: "Email sudah terdaftar" });
    }

    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      `INSERT INTO users
       (name, email, password, email_verified, account_role, student_id, phone)
       VALUES (?, ?, ?, 0, ?, ?, ?)`,
      [
        name.trim(),
        normalizedEmail,
        hash,
        normalizedAccountRole,
        typeof studentId === "string" ? studentId.trim() || null : null,
        typeof phone === "string" ? phone.trim() || null : null,
      ]
    );

    try {
      await sendAuthTokenEmail(
        { id: result.insertId, name: name.trim(), email: normalizedEmail },
        "email_verification"
      );
    } catch (error) {
      console.error("Verification email delivery failed:", error);
      return res.status(503).json({
        message: "Akun dibuat, tetapi email verifikasi belum terkirim. Coba kirim ulang verifikasi.",
      });
    }

    return res.status(201).json({
      message: "Pendaftaran berhasil. Periksa email untuk memverifikasi akun sebelum masuk.",
    });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Email sudah terdaftar" });
    }
    return sendDatabaseError(res, error);
  }
}

export async function login(req, res) {
  const { email, password, remember } = req.body ?? {};
  if (!validateCredentials({ email, password }) ||
      (remember !== undefined && typeof remember !== "boolean")) {
    return res.status(400).json({ message: "Email dan password wajib diisi dengan format valid" });
  }

  try {
    const [rows] = await pool.query(
      `SELECT id, name, email, password, role, account_role, phone, student_id,
              department, bio, avatar_url, email_verified, session_version
       FROM users WHERE email = ?`,
      [normalizeEmail(email)]
    );
    const user = rows[0];
    const passwordMatches = await bcrypt.compare(password, user?.password || dummyPasswordHash);

    if (!user || !passwordMatches) {
      return res.status(401).json({ message: "Email atau password salah" });
    }
    if (!user.email_verified) {
      return res.status(403).json({ message: "Verifikasi email sebelum masuk" });
    }

    issueSession(res, user, remember === true);
    return res.json({ user: publicUser(user) });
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
  if (typeof credential !== "string" || !credential || credential.length > 8192) {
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

  if (
    !payload?.sub ||
    !isValidEmail(payload.email) ||
    payload.email_verified !== true
  ) {
    return res.status(401).json({ message: "Akun Google tidak memiliki email terverifikasi" });
  }

  const email = normalizeEmail(payload.email);
  let user;

  try {
    const [googleUsers] = await pool.query(
      `SELECT id, name, email, role, account_role, phone, student_id, department, bio,
              avatar_url, google_id, email_verified, session_version
       FROM users WHERE google_id = ?`,
      [payload.sub]
    );
    user = googleUsers[0];

    if (!user) {
      const [emailUsers] = await pool.query(
        "SELECT id, name, email, role, google_id FROM users WHERE email = ?",
        [email]
      );
      user = emailUsers[0];

      if (user) {
        return res.status(409).json({
          message: user.google_id
            ? "Email sudah terhubung ke akun Google lain"
            : "Email sudah terdaftar. Masuk dengan email dan password",
        });
      }

      const name = String(payload.name || email.split("@")[0]).slice(0, 100);
      const [result] = await pool.query(
        `INSERT INTO users (name, email, password, google_id, email_verified)
         VALUES (?, ?, NULL, ?, 1)`,
        [name, email, payload.sub]
      );
      user = {
        id: result.insertId,
        name,
        email,
        role: "user",
        account_role: "mahasiswa",
        email_verified: 1,
        session_version: 0,
      };
    } else if (!user.email_verified) {
      await pool.query("UPDATE users SET email_verified = 1 WHERE id = ?", [user.id]);
      user.email_verified = 1;
    }
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Akun Google sudah terhubung ke pengguna lain" });
    }
    return sendDatabaseError(res, error);
  }

  issueSession(res, user);
  return res.json({ user: publicUser(user) });
}

export async function verifyEmail(req, res) {
  const { token } = req.body ?? {};
  try {
    const verified = await consumeAuthToken(token, "email_verification", async (connection, userId) => {
      await connection.query("UPDATE users SET email_verified = 1 WHERE id = ?", [userId]);
    });
    if (!verified) return res.status(400).json({ message: "Link verifikasi tidak valid atau kedaluwarsa" });
    return res.json({ message: "Email berhasil diverifikasi. Silakan masuk." });
  } catch (error) {
    return sendDatabaseError(res, error);
  }
}

export async function resendVerification(req, res) {
  const { email } = req.body ?? {};
  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "Format email tidak valid" });
  }

  try {
    const [rows] = await pool.query(
      "SELECT id, name, email FROM users WHERE email = ? AND email_verified = 0",
      [normalizeEmail(email)]
    );
    if (rows[0]) {
      try {
        await sendAuthTokenEmail(rows[0], "email_verification");
      } catch (error) {
        console.error("Verification email resend failed:", error);
      }
    }
    return res.status(202).json({
      message: "Jika akun belum diverifikasi, instruksi verifikasi akan dikirim ke email tersebut.",
    });
  } catch (error) {
    return sendDatabaseError(res, error);
  }
}

export async function forgotPassword(req, res) {
  const { email } = req.body ?? {};
  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "Format email tidak valid" });
  }

  try {
    const [rows] = await pool.query(
      "SELECT id, name, email FROM users WHERE email = ? AND password IS NOT NULL",
      [normalizeEmail(email)]
    );
    if (rows[0]) {
      try {
        await sendAuthTokenEmail(rows[0], "password_reset");
      } catch (error) {
        console.error("Password reset email delivery failed:", error);
      }
    }
    return res.status(202).json({
      message: "Jika akun dengan email tersebut tersedia, instruksi reset password akan dikirim.",
    });
  } catch (error) {
    return sendDatabaseError(res, error);
  }
}

export async function resetPassword(req, res) {
  const { token, password } = req.body ?? {};
  if (typeof password !== "string" || !validatePassword(password)) {
    return res.status(400).json({
      message: `Password harus ${minimumPasswordLength}-${maximumPasswordBytes} byte`,
    });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const reset = await consumeAuthToken(token, "password_reset", async (connection, userId) => {
      await connection.query(
        "UPDATE users SET password = ?, session_version = session_version + 1 WHERE id = ?",
        [passwordHash, userId]
      );
    });
    if (!reset) return res.status(400).json({ message: "Link reset tidak valid atau kedaluwarsa" });
    return res.json({ message: "Password berhasil diubah. Silakan masuk kembali." });
  } catch (error) {
    return sendDatabaseError(res, error);
  }
}

export function logout(req, res) {
  clearSession(res);
  return res.json({ message: "Berhasil keluar" });
}

export async function me(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT id, name, email, role, account_role, phone, student_id, department, bio,
              avatar_url, email_verified
       FROM users WHERE id = ?`,
      [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ message: "User tidak ditemukan" });
    return res.json({ user: publicUser(rows[0]), emailVerified: Boolean(rows[0].email_verified) });
  } catch (error) {
    return sendDatabaseError(res, error);
  }
}

export async function updateProfile(req, res) {
  const { name, accountRole, phone, studentId, department, bio, avatarUrl } = req.body ?? {};

  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 100 ||
    !accountRoles.has(accountRole) ||
    (typeof phone !== "string" && phone !== undefined) ||
    (typeof studentId !== "string" && studentId !== undefined) ||
    (typeof department !== "string" && department !== undefined) ||
    (typeof bio !== "string" && bio !== undefined) ||
    (typeof avatarUrl !== "string" && avatarUrl !== undefined)
  ) {
    return res.status(400).json({ message: "Data profil tidak valid" });
  }

  const normalized = {
    phone: String(phone || "").trim().slice(0, 32) || null,
    studentId: String(studentId || "").trim().slice(0, 50) || null,
    department: String(department || "").trim().slice(0, 150) || null,
    bio: String(bio || "").trim().slice(0, 500) || null,
    avatarUrl: String(avatarUrl || "").trim().slice(0, 255) || null,
  };

  if (normalized.avatarUrl && !/^https?:\/\//i.test(normalized.avatarUrl)) {
    return res.status(400).json({ message: "URL avatar harus menggunakan HTTP atau HTTPS" });
  }

  try {
    await pool.query(
      `UPDATE users
       SET name = ?, account_role = ?, phone = ?, student_id = ?, department = ?,
           bio = ?, avatar_url = ?
       WHERE id = ?`,
      [
        name.trim(),
        accountRole,
        normalized.phone,
        normalized.studentId,
        normalized.department,
        normalized.bio,
        normalized.avatarUrl,
        req.user.id,
      ]
    );

    const [rows] = await pool.query(
      `SELECT id, name, email, role, account_role, phone, student_id, department, bio,
              avatar_url, email_verified
       FROM users WHERE id = ?`,
      [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ message: "User tidak ditemukan" });
    return res.json({ user: publicUser(rows[0]), emailVerified: Boolean(rows[0].email_verified) });
  } catch (error) {
    return sendDatabaseError(res, error);
  }
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body ?? {};
  if (
    typeof currentPassword !== "string" ||
    typeof newPassword !== "string" ||
    !validatePassword(newPassword)
  ) {
    return res.status(400).json({
      message: `Password baru harus ${minimumPasswordLength}-${maximumPasswordBytes} byte`,
    });
  }

  try {
    const [rows] = await pool.query(
      "SELECT password FROM users WHERE id = ?",
      [req.user.id]
    );
    const passwordHash = rows[0]?.password;
    if (!passwordHash || !(await bcrypt.compare(currentPassword, passwordHash))) {
      return res.status(400).json({ message: "Password saat ini salah" });
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    await pool.query(
      "UPDATE users SET password = ?, session_version = session_version + 1 WHERE id = ?",
      [nextHash, req.user.id]
    );
    return res.json({ message: "Password berhasil diubah. Silakan masuk kembali." });
  } catch (error) {
    return sendDatabaseError(res, error);
  }
}
