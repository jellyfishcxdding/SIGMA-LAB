import { pool } from "../../config/db.js";

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

const normalizeText = (value, maxLength, required = false) => {
  if (value === undefined || value === null) return required ? undefined : null;
  if (typeof value !== "string") return undefined;

  const text = value.trim();
  if ((required && !text) || text.length > maxLength) return undefined;
  return text || null;
};

const parseId = (value) => {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id <= 2147483647 ? id : null;
};

const isHttpUrl = (value) => {
  if (value === null) return true;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && Boolean(url.hostname);
  } catch {
    return false;
  }
};

const sendDatabaseError = (res, resource, error) => {
  console.error(`${resource} admin database error:`, error);
  return res.status(500).json({ message: "Terjadi kesalahan pada server" });
};

export async function createProject(req, res) {
  const body = req.body;
  if (!isRecord(body)) {
    return res.status(400).json({ message: "Data project tidak valid" });
  }

  const title = normalizeText(body.title, 150, true);
  const description = normalizeText(body.description, 5000);
  const image = normalizeText(body.image, 255);
  const status = body.status === undefined ? "open" : body.status;

  if (
    title === undefined ||
    description === undefined ||
    image === undefined ||
    !["open", "in_progress", "done"].includes(status)
  ) {
    return res.status(400).json({ message: "Data project tidak valid" });
  }

  try {
    const [result] = await pool.query(
      "INSERT INTO projects (title, description, image, status) VALUES (?, ?, ?, ?)",
      [title, description, image, status]
    );
    return res.status(201).json({ message: "Project berhasil dibuat", id: result.insertId });
  } catch (error) {
    return sendDatabaseError(res, "Project", error);
  }
}

export async function updateProject(req, res) {
  const id = parseId(req.params.id);
  const body = req.body;
  if (!id || !isRecord(body)) {
    return res.status(400).json({ message: "ID atau data project tidak valid" });
  }

  const title = normalizeText(body.title, 150, true);
  const description = normalizeText(body.description, 5000);
  const image = normalizeText(body.image, 255);
  const status = body.status;

  if (
    title === undefined ||
    description === undefined ||
    image === undefined ||
    !["open", "in_progress", "done"].includes(status)
  ) {
    return res.status(400).json({ message: "Data project tidak valid" });
  }

  try {
    const [result] = await pool.query(
      "UPDATE projects SET title = ?, description = ?, image = ?, status = ? WHERE id = ?",
      [title, description, image, status, id]
    );
    if (result.affectedRows === 0) {
      const [projects] = await pool.query("SELECT id FROM projects WHERE id = ?", [id]);
      if (projects.length === 0) {
        return res.status(404).json({ message: "Project tidak ditemukan" });
      }
    }
    return res.json({ message: "Project berhasil diperbarui" });
  } catch (error) {
    return sendDatabaseError(res, "Project", error);
  }
}

export async function deleteProject(req, res) {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: "ID project tidak valid" });

  try {
    const [result] = await pool.query("DELETE FROM projects WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Project tidak ditemukan" });
    }
    return res.json({ message: "Project berhasil dihapus" });
  } catch (error) {
    return sendDatabaseError(res, "Project", error);
  }
}

export async function createPortfolio(req, res) {
  const body = req.body;
  if (!isRecord(body)) {
    return res.status(400).json({ message: "Data portofolio tidak valid" });
  }

  const name = normalizeText(body.name, 150, true);
  const creator = normalizeText(body.creator, 100, true);
  const image = normalizeText(body.image, 255);
  const url = normalizeText(body.url, 255);
  const description = normalizeText(body.description, 5000);

  if (
    name === undefined ||
    creator === undefined ||
    image === undefined ||
    url === undefined ||
    !isHttpUrl(url) ||
    description === undefined
  ) {
    return res.status(400).json({ message: "Data portofolio tidak valid" });
  }

  try {
    const [result] = await pool.query(
      `INSERT INTO portfolios (name, creator, image, url, description)
       VALUES (?, ?, ?, ?, ?)`,
      [name, creator, image, url, description]
    );
    return res.status(201).json({ message: "Portofolio berhasil dibuat", id: result.insertId });
  } catch (error) {
    return sendDatabaseError(res, "Portfolio", error);
  }
}

export async function updatePortfolio(req, res) {
  const id = parseId(req.params.id);
  const body = req.body;
  if (!id || !isRecord(body)) {
    return res.status(400).json({ message: "ID atau data portofolio tidak valid" });
  }

  const name = normalizeText(body.name, 150, true);
  const creator = normalizeText(body.creator, 100, true);
  const image = normalizeText(body.image, 255);
  const url = normalizeText(body.url, 255);
  const description = normalizeText(body.description, 5000);

  if (
    name === undefined ||
    creator === undefined ||
    image === undefined ||
    url === undefined ||
    !isHttpUrl(url) ||
    description === undefined
  ) {
    return res.status(400).json({ message: "Data portofolio tidak valid" });
  }

  try {
    const [result] = await pool.query(
      `UPDATE portfolios
       SET name = ?, creator = ?, image = ?, url = ?, description = ?
       WHERE id = ?`,
      [name, creator, image, url, description, id]
    );
    if (result.affectedRows === 0) {
      const [portfolios] = await pool.query("SELECT id FROM portfolios WHERE id = ?", [id]);
      if (portfolios.length === 0) {
        return res.status(404).json({ message: "Portofolio tidak ditemukan" });
      }
    }
    return res.json({ message: "Portofolio berhasil diperbarui" });
  } catch (error) {
    return sendDatabaseError(res, "Portfolio", error);
  }
}

export async function deletePortfolio(req, res) {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: "ID portofolio tidak valid" });

  try {
    const [result] = await pool.query("DELETE FROM portfolios WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Portofolio tidak ditemukan" });
    }
    return res.json({ message: "Portofolio berhasil dihapus" });
  } catch (error) {
    return sendDatabaseError(res, "Portfolio", error);
  }
}

export async function listProjectRequests(req, res) {
  try {
    const [requests] = await pool.query(
      `SELECT id, user_id, project_name, description, contact_name, contact_info,
              deadline, status, created_at
       FROM project_requests
       ORDER BY created_at DESC, id DESC`
    );
    return res.json({ requests });
  } catch (error) {
    return sendDatabaseError(res, "Project request", error);
  }
}

export async function updateProjectRequestStatus(req, res) {
  const id = parseId(req.params.id);
  const body = req.body;

  if (!id) return res.status(400).json({ message: "ID request tidak valid" });
  if (!isRecord(body)) return res.status(400).json({ message: "Status request tidak valid" });
  const { status } = body;
  if (!["pending", "approved", "rejected"].includes(status)) {
    return res.status(400).json({ message: "Status request tidak valid" });
  }

  try {
    const [result] = await pool.query(
      "UPDATE project_requests SET status = ? WHERE id = ?",
      [status, id]
    );
    if (result.affectedRows === 0) {
      const [requests] = await pool.query("SELECT id FROM project_requests WHERE id = ?", [id]);
      if (requests.length === 0) {
        return res.status(404).json({ message: "Request project tidak ditemukan" });
      }
    }
    return res.json({ message: "Status request berhasil diperbarui" });
  } catch (error) {
    return sendDatabaseError(res, "Project request", error);
  }
}
