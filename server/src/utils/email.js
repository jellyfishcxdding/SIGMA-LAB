import nodemailer from "nodemailer";
import process from "node:process";

export async function sendAuthEmail({ to, subject, text }) {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const from = process.env.SMTP_FROM;

  if (!host || !from || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Konfigurasi SMTP belum lengkap");
  }
  if (process.env.SMTP_USER && !process.env.SMTP_PASSWORD) {
    throw new Error("SMTP_PASSWORD wajib diisi jika SMTP_USER digunakan");
  }

  const secure = process.env.SMTP_SECURE === "true";
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: !secure,
    ...(process.env.SMTP_USER
      ? {
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASSWORD,
          },
        }
      : {}),
  });

  await transporter.sendMail({ from, to, subject, text });
}
