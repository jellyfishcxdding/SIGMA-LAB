import { pool } from "../../config/db.js";

const isEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export async function createProjectRequest(req, res) {
  const { projectName, description, name, email } = req.body ?? {};

  if (
    typeof projectName !== "string" ||
    typeof description !== "string" ||
    typeof name !== "string" ||
    typeof email !== "string"
  ) {
    return res.status(400).json({ message: "Semua data request wajib diisi" });
  }

  const project = projectName.trim();
  const projectDescription = description.trim();
  const contactName = name.trim();
  const contactEmail = email.trim().toLowerCase();

  if (!project || !projectDescription || !contactName || !contactEmail) {
    return res.status(400).json({ message: "Semua data request wajib diisi" });
  }
  if (project.length > 150 || contactName.length > 100 || contactEmail.length > 150) {
    return res.status(400).json({ message: "Panjang data melebihi batas" });
  }
  if (projectDescription.length > 5000) {
    return res.status(400).json({ message: "Deskripsi maksimal 5000 karakter" });
  }
  if (!isEmail(contactEmail)) {
    return res.status(400).json({ message: "Format email tidak valid" });
  }

  try {
    const [result] = await pool.query(
      `INSERT INTO project_requests
        (project_name, description, contact_name, contact_info)
       VALUES (?, ?, ?, ?)`,
      [project, projectDescription, contactName, contactEmail]
    );

    return res.status(201).json({
      message: "Request project berhasil dikirim",
      requestId: result.insertId,
    });
  } catch (error) {
    console.error("Project request database error:", error);
    return res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
}
