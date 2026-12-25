import { cleanText, validateSubmission } from '../public/js/validate.js';
import { randomToken, sha256, loadKeys, encrypt, decrypt, hmac, safeEqual } from './crypto.js';

const SESSION_MS = 12 * 60 * 60 * 1e3;
const COOKIE = "pamasko_admin";
const TOKEN_RE = /^[A-Za-z0-9_-]{22}$/;
const MAX_AMOUNT_CENTAVOS = 1e7;
const SECURITY_HEADERS = {
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; media-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  "Referrer-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-Robots-Tag": "noindex, nofollow",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Strict-Transport-Security": "max-age=31536000"
};

class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let res;
    try {
      res = url.pathname.startsWith("/api/") ? await api(request, env, url) : await page(request, env, url);
    } catch (err) {
      if (err instanceof HttpError) {
        res = json({ error: err.message, ...err.extra }, err.status);
      } else {
        console.error("Unhandled error:", err?.name);
        res = json({ error: "Something went wrong. Please try again." }, 500);
      }
    }
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
    return out;
  }
};

async function page(request, env, url) {
  if (request.method !== "GET" && request.method !== "HEAD") throw new HttpError(405, "Method not allowed");
  let path = url.pathname;
  if (path === "/") path = "/index.html";
  else if (path === "/admin" || path === "/admin/") path = "/admin.html";
  else if (/^\/p\/[^/]+\/?$/.test(path)) path = "/gift.html";
  const res = await env.ASSETS.fetch(new Request(new URL(path, url), { method: request.method, headers: request.headers }));
  if (res.status === 404) return new Response("Hindi makita ang page na ito.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return res;
}

async function api(request, env, url) {
  const keys = await loadKeys(env.DATA_KEY);
  if (!keys || String(env.ADMIN_PASSWORD ?? "").length < 12) {
    throw new HttpError(503, "Setup is not finished: set DATA_KEY and an ADMIN_PASSWORD of at least 12 characters.");
  }
  const ctx = { request, env, db: env.DB, keys, url };
  const method = request.method;
  if (method !== "GET") {
    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) throw new HttpError(403, "Request blocked");
    if (!(request.headers.get("Content-Type") ?? "").startsWith("application/json")) throw new HttpError(415, "Send JSON");
  }
  const parts = url.pathname.split("/").slice(2);
  if (parts[0] === "gift" && parts.length === 2 && method === "GET") return json(await publicGift(ctx, await findByToken(ctx, parts[1])));
  if (parts[0] === "gift" && parts.length === 3 && parts[2] === "details" && method === "POST") return submitDetails(ctx, parts[1]);
  if (parts[0] === "admin") return admin(ctx, method, parts.slice(1));
  throw new HttpError(404, "Not found");
}

async function readBody(request) {
  const text = await request.text();
  if (text.length > 8192) throw new HttpError(413, "Too much data");
  let body;
  try {
    body = JSON.parse(text || "{}");
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Invalid JSON");
  return body;
}

async function limit({ db, keys }, name, id, max, windowMs) {
  const now = Date.now();
  const key = `${name}:${await hmac(keys, `${name}:${id}`)}`;
  const row = await db.prepare(
    `INSERT INTO rate_limits (key, count, reset_at) VALUES (?1, 1, ?2)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN reset_at <= ?3 THEN 1 ELSE count + 1 END,
       reset_at = CASE WHEN reset_at <= ?3 THEN ?2 ELSE reset_at END
     RETURNING count`
  ).bind(key, now + windowMs, now).first();
  if (row.count > max) throw new HttpError(429, "Too many tries. Wait a few minutes, then try again.");
  return key;
}

const getSettings = (db) => db.prepare("SELECT giver, message, reveal_message, release_at FROM settings WHERE id = 1").first();
const fill = (template, name, giver) => template.replace(/\{(name|giver)\}/g, (_, k) => k === "name" ? name : giver);
const last4 = (mobile) => `\u2022\u2022\u2022\u2022\xA0\u2022\u2022\u2022\xA0${mobile.slice(-4)}`;
async function findByToken({ db }, token) {
  const row = TOKEN_RE.test(token) ? await db.prepare(
    `SELECT r.*, s.payload_enc FROM recipients r LEFT JOIN submissions s ON s.recipient_id = r.id WHERE r.token_hash = ?`
  ).bind(await sha256(token)).first() : null;
  if (!row) throw new HttpError(404, "Hindi na gumagana ang link na ito.");
  return row;
}

async function publicGift({ db, keys }, r) {
  const s = await getSettings(db);
  const now = Date.now();
  const released = now >= s.release_at;
  const gift = {
    name: r.name,
    giver: s.giver,
    message: fill(s.message, r.name, s.giver),
    releaseAt: s.release_at,
    serverNow: now,
    released,
    submitted: Boolean(r.payload_enc)
  };
  if (r.payload_enc) gift.maskedMobile = last4((await decrypt(keys, `details:${r.id}`, r.payload_enc)).mobile);
  if (released) {
    gift.amountCentavos = r.amount_centavos;
    gift.revealMessage = fill(s.reveal_message, r.name, s.giver);
    gift.note = r.note;
    gift.sent = r.sent_at !== null;
  }
  return gift;
}

async function submitDetails(ctx, token) {
  const { db, keys, request } = ctx;
  const r = await findByToken(ctx, token);
  await limit(ctx, "submit", r.id, 20, 10 * 60 * 1e3);
  const { values, errors } = validateSubmission(await readBody(request));
  if (Object.keys(errors).length) throw new HttpError(422, "May kailangang ayusin sa form.", { fields: errors });
  const result = await db.prepare(
    `INSERT INTO submissions (recipient_id, payload_enc, submitted_at)
     SELECT id, ?2, ?3 FROM recipients WHERE id = ?1 AND sent_at IS NULL
     ON CONFLICT(recipient_id) DO NOTHING`
  ).bind(r.id, await encrypt(keys, `details:${r.id}`, values), Date.now()).run();
  if (!result.meta.changes) throw new HttpError(409, "May naipadala nang GCash details para sa link na ito.");
  return json(await publicGift(ctx, await findByToken(ctx, token)), 201);
}

const passwordTag = ({ keys, env }) => hmac(keys, `password:${env.ADMIN_PASSWORD}`);
function sessionCookie(ctx, value, maxAge) {
  const secure = ctx.url.protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${value}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

function readCookie(request) {
  const match = (request.headers.get("Cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]+)`));
  return match?.[1] ?? "";
}

async function requireAdmin(ctx) {
  const token = readCookie(ctx.request);
  const row = token && await ctx.db.prepare("SELECT password_tag, expires_at FROM sessions WHERE token_hash = ?").bind(await sha256(token)).first();
  if (!row || row.expires_at <= Date.now() || !safeEqual(row.password_tag, await passwordTag(ctx))) throw new HttpError(401, "Please log in.");
}

async function login(ctx) {
  const { db, env, keys, request } = ctx;
  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  const key = await limit(ctx, "login", ip, 8, 15 * 60 * 1e3);
  const { password } = await readBody(request);
  const ok = typeof password === "string" && safeEqual(await hmac(keys, `login:${password}`), await hmac(keys, `login:${env.ADMIN_PASSWORD}`));
  if (!ok) throw new HttpError(401, "That password is not correct.");
  const token = randomToken(32);
  const now = Date.now();
  await db.batch([
    db.prepare("DELETE FROM rate_limits WHERE key = ? OR reset_at <= ?").bind(key, now),
    db.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(now),
    db.prepare("INSERT INTO sessions (token_hash, password_tag, expires_at) VALUES (?, ?, ?)").bind(await sha256(token), await passwordTag(ctx), now + SESSION_MS)
  ]);
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(ctx, token, SESSION_MS / 1e3) });
}

async function admin(ctx, method, parts) {
  const { db, keys, request } = ctx;
  const route = `${method} ${parts.map((p, i) => parts[0] === "recipients" && i === 1 ? ":id" : p).join("/")}`;
  const id = parts[1];
  if (route === "POST login") return login(ctx);
  await requireAdmin(ctx);
  switch (route) {
    case "POST logout":
      await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(readCookie(request))).run();
      return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(ctx, "", 0) });
    case "GET state":
      return json(await adminState(ctx));
    case "PUT settings": {
      const s = parseSettings(await readBody(request));
      await db.prepare("UPDATE settings SET giver = ?, message = ?, reveal_message = ?, release_at = ? WHERE id = 1").bind(s.giver, s.message, s.revealMessage, s.releaseAt).run();
      return json(await adminState(ctx));
    }
    case "POST recipients": {
      const r = parseRecipient(await readBody(request));
      const newId = crypto.randomUUID();
      const token = randomToken(16);
      await db.prepare("INSERT INTO recipients (id, name, amount_centavos, note, token_hash, token_enc, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(newId, r.name, r.amountCentavos, r.note, await sha256(token), await encrypt(keys, `token:${newId}`, token), Date.now()).run();
      return json(await adminState(ctx), 201);
    }
    case "PUT recipients/:id": {
      const r = parseRecipient(await readBody(request));
      const res = await db.prepare(
        "UPDATE recipients SET name = ?2, amount_centavos = ?3, note = ?4 WHERE id = ?1 AND (sent_at IS NULL OR amount_centavos = ?3)"
      ).bind(id, r.name, r.amountCentavos, r.note).run();
      if (!res.meta.changes) await explainMiss(db, id, 'This gift is already marked as sent, so its amount is locked. Undo "sent" first.');
      return json(await adminState(ctx));
    }
    case "DELETE recipients/:id": {
      const [, res] = await db.batch([
        db.prepare("DELETE FROM submissions WHERE recipient_id = ?").bind(id),
        db.prepare("DELETE FROM recipients WHERE id = ?").bind(id)
      ]);
      if (!res.meta.changes) throw new HttpError(404, "That inaanak is no longer on the list.");
      return json(await adminState(ctx));
    }
    case "POST recipients/:id/new-link": {
      const token = randomToken(16);
      const res = await db.prepare("UPDATE recipients SET token_hash = ?, token_enc = ? WHERE id = ?").bind(await sha256(token), await encrypt(keys, `token:${id}`, token), id).run();
      if (!res.meta.changes) throw new HttpError(404, "That inaanak is no longer on the list.");
      return json(await adminState(ctx));
    }
    case "GET recipients/:id/details": {
      const row = await db.prepare("SELECT payload_enc FROM submissions WHERE recipient_id = ?").bind(id).first();
      if (!row) throw new HttpError(404, "No GCash details are stored for this inaanak.");
      return json(await decrypt(keys, `details:${id}`, row.payload_enc));
    }
    case "DELETE recipients/:id/details":
      await db.prepare("DELETE FROM submissions WHERE recipient_id = ?").bind(id).run();
      return json(await adminState(ctx));
    case "POST recipients/:id/sent": {
      const { confirmed, amountCentavos } = await readBody(request);
      if (confirmed !== true) throw new HttpError(400, "Confirm that you already sent the money in GCash.");
      const res = await db.prepare(
        `UPDATE recipients SET sent_at = ?2 WHERE id = ?1 AND sent_at IS NULL AND amount_centavos = ?3
         AND EXISTS (SELECT 1 FROM submissions WHERE recipient_id = ?1)`
      ).bind(id, Date.now(), Number.isInteger(amountCentavos) ? amountCentavos : -1).run();
      if (!res.meta.changes) await explainMiss(db, id, "Not marked as sent. The gift changed or has no GCash details. Refresh and check it again.");
      return json(await adminState(ctx));
    }
    case "DELETE recipients/:id/sent":
      await db.prepare("UPDATE recipients SET sent_at = NULL WHERE id = ?").bind(id).run();
      return json(await adminState(ctx));
    case "DELETE sent-details":
      await db.prepare("DELETE FROM submissions WHERE recipient_id IN (SELECT id FROM recipients WHERE sent_at IS NOT NULL)").run();
      return json(await adminState(ctx));
  }
  throw new HttpError(404, "Not found");
}

async function explainMiss(db, id, conflictMessage) {
  const exists = await db.prepare("SELECT 1 FROM recipients WHERE id = ?").bind(id).first();
  throw exists ? new HttpError(409, conflictMessage) : new HttpError(404, "That inaanak is no longer on the list.");
}

async function adminState({ db, keys }) {
  const s = await getSettings(db);
  const { results } = await db.prepare(
    `SELECT r.*, s.payload_enc, s.submitted_at FROM recipients r LEFT JOIN submissions s ON s.recipient_id = r.id ORDER BY r.created_at, r.id`
  ).all();
  return {
    serverNow: Date.now(),
    settings: { giver: s.giver, message: s.message, revealMessage: s.reveal_message, releaseAt: s.release_at },
    recipients: await Promise.all(results.map(async (r) => ({
      id: r.id,
      name: r.name,
      amountCentavos: r.amount_centavos,
      note: r.note,
      token: await decrypt(keys, `token:${r.id}`, r.token_enc),
      submittedAt: r.submitted_at,
      maskedMobile: r.payload_enc ? last4((await decrypt(keys, `details:${r.id}`, r.payload_enc)).mobile) : null,
      sentAt: r.sent_at
    })))
  };
}

function parseRecipient(body) {
  const name = cleanText(body.name, 60);
  const amountCentavos = body.amountCentavos;
  if (!name) throw new HttpError(422, "Enter the inaanak\u2019s name.", { fields: { name: "Enter a name." } });
  if (!Number.isInteger(amountCentavos) || amountCentavos < 100 || amountCentavos > MAX_AMOUNT_CENTAVOS) {
    throw new HttpError(422, "Enter an amount from \u20B11 to \u20B1100,000.", { fields: { amount: "Enter an amount from \u20B11 to \u20B1100,000." } });
  }
  return { name, amountCentavos, note: cleanText(body.note, 300) };
}

function parseSettings(body) {
  const giver = cleanText(body.giver, 40);
  const message = cleanText(body.message, 300);
  const revealMessage = cleanText(body.revealMessage, 500);
  if (!giver || !message || !revealMessage) throw new HttpError(422, "Fill in your name and both messages.");
  const m = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(body.releaseLocal ?? "") ? body.releaseLocal : null;
  const releaseAt = m ? Date.parse(`${m}:00+08:00`) : NaN;
  if (!Number.isFinite(releaseAt)) throw new HttpError(422, "Choose a valid release date and time.");
  return { giver, message, revealMessage, releaseAt };
}
