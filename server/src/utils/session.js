import jwt from "jsonwebtoken";
import process from "node:process";

export const SESSION_COOKIE_NAME = "sigma_session";
const SESSION_MAX_AGE = 24 * 60 * 60 * 1000;

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
});

export function issueSession(res, user, remember = false) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET belum dikonfigurasi");
  }

  const token = jwt.sign(
    {
      id: user.id,
      role: user.role,
      sv: Number(user.session_version || 0),
    },
    process.env.JWT_SECRET,
    { expiresIn: "24h" }
  );
  res.cookie(SESSION_COOKIE_NAME, token, {
    ...cookieOptions(),
    ...(remember ? { maxAge: SESSION_MAX_AGE } : {}),
  });
}

export function clearSession(res) {
  res.clearCookie(SESSION_COOKIE_NAME, cookieOptions());
}
