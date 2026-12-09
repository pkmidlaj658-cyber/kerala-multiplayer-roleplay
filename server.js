const express = require("express");
const { Pool } = require("pg");
const path = require("path");

const app = express();
const port = process.env.PORT || 3000;

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required. Add a PostgreSQL database in Render.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL.includes("localhost") ? false : { rejectUnauthorized: false }
});

app.use(express.urlencoded({ extended: false, limit: "30kb" }));
app.use(express.static(path.join(__dirname, "public")));

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS applications (
      id BIGSERIAL PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      real_name TEXT NOT NULL,
      ooc_age INTEGER NOT NULL,
      discord_username TEXT NOT NULL,
      rp_name TEXT NOT NULL,
      character_age INTEGER NOT NULL,
      experience TEXT NOT NULL,
      ic_ooc TEXT NOT NULL,
      metagaming TEXT NOT NULL,
      powergaming TEXT NOT NULL,
      fearrp TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending'
    )
  `);
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

function requireAdmin(req, res, next) {
  const expectedUser = process.env.ADMIN_USER;
  const expectedPass = process.env.ADMIN_PASSWORD;
  if (!expectedUser || !expectedPass) {
    return res.status(503).send("Admin login is not configured. Set ADMIN_USER and ADMIN_PASSWORD in Render.");
  }
  const header = req.headers.authorization || "";
  if (header.startsWith("Basic ")) {
    const decoded = Buffer.from(header.slice(6), "base64").toString();
    const splitAt = decoded.indexOf(":");
    const user = decoded.slice(0, splitAt);
    const pass = decoded.slice(splitAt + 1);
    if (user === expectedUser && pass === expectedPass) return next();
  }
  res.set("WWW-Authenticate", 'Basic realm="KMRP Admin"');
  return res.status(401).send("Admin login required.");
}

app.post("/apply", async (req, res) => {
  const fields = ["real_name", "ooc_age", "discord_username", "rp_name", "character_age",
    "experience", "ic_ooc", "metagaming", "powergaming", "fearrp"];
  const data = {};
  for (const field of fields) data[field] = String(req.body[field] || "").trim();

  if (fields.some(field => !data[field])) {
    return res.status(400).send(pageMessage("Missing information", "Please complete every field before submitting.", true));
  }
  const oocAge = Number(data.ooc_age);
  const characterAge = Number(data.character_age);
  if (!Number.isInteger(oocAge) || oocAge < 13 || oocAge > 99 ||
      !Number.isInteger(characterAge) || characterAge < 18 || characterAge > 99) {
    return res.status(400).send(pageMessage("Check your age fields", "Enter a valid OOC age and a character age from 18 to 99.", true));
  }
  if (Object.values(data).some(v => v.length > 1800)) {
    return res.status(400).send(pageMessage("Answer too long", "Please keep each answer under 1,800 characters.", true));
  }

  try {
    await pool.query(
      `INSERT INTO applications
       (real_name, ooc_age, discord_username, rp_name, character_age, experience,
        ic_ooc, metagaming, powergaming, fearrp)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [data.real_name, oocAge, data.discord_username, data.rp_name, characterAge,
       data.experience, data.ic_ooc, data.metagaming, data.powergaming, data.fearrp]
    );
    res.send(pageMessage("Application submitted!", "Your whitelist application has been received. The staff team will review it.", false));
  } catch (err) {
    console.error(err);
    res.status(500).send(pageMessage("Submission failed", "Please try again later.", true));
  }
});

function pageMessage(title, message, isError) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)} | KMRP</title><link rel="stylesheet" href="/style.css"></head><body><main class="message-card"><div class="brand-mark">KMRP</div><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p><a class="button-link" href="/">Back to application</a></main></body></html>`;
}

app.get("/admin", requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM applications ORDER BY created_at DESC LIMIT 200");
    const cards = rows.map(row => `
      <article class="application">
        <div class="app-top"><div><span class="app-id">#${row.id}</span><span class="status ${row.status.toLowerCase()}">${escapeHtml(row.status)}</span></div><small>${new Date(row.created_at).toLocaleString()}</small></div>
        <h2>${escapeHtml(row.rp_name)}</h2>
        <p><b>OOC name:</b> ${escapeHtml(row.real_name)} · <b>OOC age:</b> ${row.ooc_age} · <b>Character age:</b> ${row.character_age}</p>
        <p><b>Discord:</b> ${escapeHtml(row.discord_username)}</p>
        <details><summary>View full answers</summary>
          ${[
            ["Previous RP experience", row.experience], ["IC & OOC", row.ic_ooc],
            ["Metagaming", row.metagaming], ["Powergaming", row.powergaming], ["FearRP", row.fearrp]
          ].map(([label, value]) => `<section><b>${label}</b><p>${escapeHtml(value)}</p></section>`).join("")}
        </details>
        <form class="status-form" method="post" action="/admin/status">
          <input type="hidden" name="id" value="${row.id}">
          <button name="status" value="Approved" class="approve">Approve</button>
          <button name="status" value="Rejected" class="reject">Reject</button>
          <button name="status" value="Pending" class="pending">Pending</button>
        </form>
      </article>`).join("");
    res.send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Admin | KMRP</title><link rel="stylesheet" href="/style.css"></head><body><header class="topbar"><a class="mini-brand" href="/">KMRP</a><span>ADMIN DASHBOARD</span></header><main class="admin-wrap"><h1>Whitelist Applications</h1><p class="muted">${rows.length} latest application(s)</p>${cards || '<p class="empty">No applications yet.</p>'}</main></body></html>`);
  } catch (err) {
    console.error(err);
    res.status(500).send("Could not load applications.");
  }
});

app.post("/admin/status", requireAdmin, async (req, res) => {
  const id = Number(req.body.id);
  const status = String(req.body.status || "");
  if (!Number.isInteger(id) || !["Approved", "Rejected", "Pending"].includes(status)) {
    return res.status(400).send("Invalid status update.");
  }
  try {
    await pool.query("UPDATE applications SET status = $1 WHERE id = $2", [status, id]);
    res.redirect("/admin");
  } catch (err) {
    console.error(err);
    res.status(500).send("Could not update status.");
  }
});

initDb().then(() => {
  app.listen(port, () => console.log(`KMRP portal listening on ${port}`));
}).catch(err => {
  console.error("Database setup failed:", err);
  process.exit(1);
});
