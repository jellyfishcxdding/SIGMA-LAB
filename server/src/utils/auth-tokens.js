import { createHash, randomBytes } from "node:crypto";
import process from "node:process";
import { pool } from "../../config/db.js";
import { sendAuthEmail } from "./email.js";

const tokenPurposes = {
  email_verification: {
    expiresInMinutes: 24 * 60,
    path: "/verify-email",
    subject: "Verifikasi email Sigma Lab",
    action: "Verifikasi email",
  },
  password_reset: {
    expiresInMinutes: 30,
    path: "/reset-password",
    subject: "Reset password Sigma Lab",
    action: "Reset password",
  },
};

const hashToken = (token) => createHash("sha256").update(token).digest("hex");

export async function sendAuthTokenEmail(user, purpose) {
  const details = tokenPurposes[purpose];
  if (!details) throw new Error("Tujuan token autentikasi tidak valid");

  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const actionUrl = new URL(details.path, clientUrl);
  actionUrl.searchParams.set("token", token);

  await pool.query("DELETE FROM auth_tokens WHERE user_id = ? AND purpose = ?", [
    user.id,
    purpose,
  ]);
  await pool.query(
    `INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at)
     VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ${details.expiresInMinutes} MINUTE))`,
    [user.id, purpose, tokenHash]
  );

  try {
    await sendAuthEmail({
      to: user.email,
      subject: details.subject,
      text: `${details.action}: ${actionUrl.toString()}\n\nJika kamu tidak meminta ini, abaikan email ini.`,
    });
  } catch (error) {
    await pool.query("DELETE FROM auth_tokens WHERE token_hash = ?", [tokenHash]);
    throw error;
  }
}

export function hashAuthToken(token) {
  return hashToken(token);
}
