// AIBG – Worker za formu "Postanite partner".
// Statične datoteke poslužuje Cloudflare bez pokretanja ovog koda; Worker se pokreće
// samo za /api/* (vidi assets.run_worker_first u wrangler.jsonc).
//
// POST /api/partner: provjeri Turnstile, spremi upit u D1 (tablica partner_upiti)
// i pošalji obavijest e-mailom (MAIL_TO, MAIL_CC) s Reply-To adresom pošiljatelja.

const MAX_BODY = 16 * 1024;
const LIMITS = { tvrtka: 200, ime: 200, email: 254, poruka: 2000 };
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;
const TURNSTILE_TEST_SECRET = "1x0000000000000000000000000000000AA";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/partner") {
      if (request.method !== "POST") {
        return json({ ok: false, greska: "Dopušten je samo POST." }, 405, { Allow: "POST" });
      }
      try {
        return await handlePartner(request, env, ctx, url);
      } catch (err) {
        console.error("partner: neočekivana greška", err && err.message);
        return json({ ok: false, greska: "Došlo je do greške na poslužitelju." }, 500);
      }
    }
    if (url.pathname.startsWith("/api/")) return json({ ok: false, greska: "Nepoznata adresa." }, 404);
    return env.ASSETS.fetch(request);
  },
};

async function handlePartner(request, env, ctx, url) {
  if (!env.DB || !env.EMAIL || !env.TURNSTILE_SECRET) {
    return json({ ok: false, greska: "Forma još nije uključena." }, 503);
  }

  const allowed = list(env.ALLOWED_HOSTS);
  const originHost = hostOf(request.headers.get("Origin"));
  if (!originHost || !allowed.includes(originHost)) {
    return json({ ok: false, greska: "Zahtjev nije dopušten." }, 403);
  }
  if (Number(request.headers.get("Content-Length") || 0) > MAX_BODY) {
    return json({ ok: false, greska: "Poruka je preduga." }, 413);
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ ok: false, greska: "Neispravan zahtjev." }, 400);
  }

  // Zamka za botove: polje "web" je skriveno od ljudi. Botu glumimo uspjeh i ništa ne spremamo.
  if (str(form.get("web"))) return json({ ok: true });

  const data = {
    tvrtka: str(form.get("tvrtka")),
    ime: str(form.get("ime")),
    email: str(form.get("email")).toLowerCase(),
    poruka: str(form.get("poruka")),
  };
  if (!data.tvrtka || !data.ime || !data.email) {
    return json({ ok: false, greska: "Ispunite tvrtku, ime i e-mail." }, 400);
  }
  for (const [key, max] of Object.entries(LIMITS)) {
    if (data[key].length > max) return json({ ok: false, greska: "Neko polje je predugo." }, 400);
  }
  if (!EMAIL_RE.test(data.email)) {
    return json({ ok: false, greska: "E-mail adresa nije ispravna." }, 400);
  }
  if (form.get("privola") !== "da") {
    return json({ ok: false, greska: "Za slanje je potrebna privola za spremanje podataka." }, 400);
  }

  const human = await verifyTurnstile(str(form.get("cf-turnstile-response")), request, env, allowed);
  if (!human) {
    return json({ ok: false, greska: "Provjera protiv botova nije uspjela. Osvježite stranicu i pokušajte ponovno." }, 403);
  }

  // Ista adresa u 10 minuta: ne spremamo i ne šaljemo dvaput.
  const recent = await env.DB
    .prepare("SELECT COUNT(*) AS n FROM partner_upiti WHERE email = ?1 AND kreirano > strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-10 minutes')")
    .bind(data.email)
    .first("n");
  if (recent > 0) return json({ ok: true });

  await env.DB
    .prepare("INSERT INTO partner_upiti (tvrtka, ime, email, poruka, stranica) VALUES (?1, ?2, ?3, ?4, ?5)")
    .bind(data.tvrtka, data.ime, data.email, data.poruka || null, url.hostname)
    .run();

  // Upit je spremljen; e-mail šaljemo nakon odgovora da posjetitelj ne čeka.
  ctx.waitUntil(
    notify(env, data, url.hostname).catch((err) =>
      console.error("partner: e-mail nije poslan", err && err.code, err && err.message)),
  );
  return json({ ok: true });
}

async function verifyTurnstile(token, request, env, allowed) {
  if (!token || token.length > 2048) return false;
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) body.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return false;
    const out = await res.json();
    if (!out.success) return false;
    if (env.TURNSTILE_SECRET === TURNSTILE_TEST_SECRET) return true; // lokalno testiranje
    return out.action === "partner" && allowed.includes(out.hostname);
  } catch {
    return false;
  }
}

async function notify(env, d, host) {
  const to = list(env.MAIL_TO);
  const cc = list(env.MAIL_CC);
  if (!env.MAIL_FROM || !to.length) return;
  const oneLine = (s) => s.replace(/[\r\n]+/g, " ").slice(0, 120);
  const message = {
    from: { email: env.MAIL_FROM, name: "AIBG web" },
    to,
    replyTo: { email: d.email, name: oneLine(d.ime) },
    subject: `AIBG XI: upit za partnerstvo (${oneLine(d.tvrtka)})`,
    text: [
      "Novi upit za partnerstvo s web stranice AIBG-a.",
      "",
      `Tvrtka: ${d.tvrtka}`,
      `Ime i prezime: ${d.ime}`,
      `E-mail: ${d.email}`,
      "Poruka:",
      d.poruka || "(bez poruke)",
      "",
      "Odgovorom na ovaj e-mail pišete izravno pošiljatelju.",
      `Upit je spremljen i u bazu (Cloudflare D1, tablica partner_upiti). Poslano s: ${host}`,
    ].join("\n"),
  };
  if (cc.length) message.cc = cc;
  await env.EMAIL.send(message);
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

function str(value) {
  return typeof value === "string" ? value.trim() : "";
}

function list(value) {
  return String(value || "").split(",").map((s) => s.trim()).filter(Boolean);
}

function hostOf(origin) {
  try {
    return origin ? new URL(origin).hostname : null;
  } catch {
    return null;
  }
}
