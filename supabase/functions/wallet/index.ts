// Mon'Ami Club – Wallet-Karten (Apple Wallet + Google Wallet) über WalletWallet
// POST {token, action:'get'}               -> Gast holt seine Karte  => {google, apple}
// POST {token, action:'sync', member_id?}   -> Punkte in der Wallet aktualisieren (Gast oder Team)
// GET  ?d=<download-id>                     -> liefert die .pkpass-Datei (einmalig, 3 Min. gültig)
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SB = Deno.env.get("SUPABASE_URL")!;
const SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const WW = "https://api.walletwallet.dev";
const APP_URL = "https://monami-club.github.io/";
const LEVELS = [["Bronze", 0], ["Silber", 250], ["Gold", 750], ["Black", 1500]] as const;
const level = (lp: number) => LEVELS.reduce((a, l, i) => (lp >= l[1] ? i : a), 0);

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

async function db(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SB}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SR, Authorization: `Bearer ${SR}`, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers || {}) },
  });
  if (!r.ok) throw new Error(`DB ${r.status}: ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const one = async (path: string) => (await db(path))?.[0] ?? null;
const uuid = (s: unknown) => typeof s === "string" && /^[0-9a-f-]{36}$/i.test(s);

async function settings() {
  const rows = await db("settings?select=key,value");
  return Object.fromEntries((rows || []).map((r: { key: string; value: string }) => [r.key, r.value]));
}

function passBody(m: any, s: Record<string, string>) {
  const lv = level(m.lifetime_points);
  const body: Record<string, unknown> = {
    barcodeValue: m.member_code,
    barcodeFormat: "QR",
    barcodeAltText: m.member_code,
    organizationName: "Mon'Ami",
    logoText: "Mon'Ami Club",
    description: "Mon'Ami Club Kundenkarte",
    headerFields: [{ label: "LEVEL", value: LEVELS[lv][0], changeMessage: "Neues Level: %@ 🏅" }],
    primaryFields: [{ label: "PUNKTE", value: String(m.points), changeMessage: "Du hast jetzt %@ Punkte 🎉" }],
    secondaryFields: [{ label: "MITGLIED", value: m.name }, { label: "BESUCHE", value: String(m.visits) }],
    backFields: [
      { label: "Clubkarte", value: "Beim Besuch an der Theke zeigen – das Team scannt den QR-Code und schreibt dir die Punkte gut." },
      { label: "Prämien & Punkte", value: s.app_url || APP_URL },
      { label: "Adresse", value: s.address || "Eickhoffstraße 46, 33330 Gütersloh" },
      { label: "Öffnungszeiten", value: s.hours || "" },
      { label: "Instagram", value: "@" + (s.instagram || "monamiguetersloh") },
      { label: "Hinweis", value: "Nur ab 18. Punkte nicht übertragbar." },
    ],
    locations: [{ latitude: 51.9096864, longitude: 8.3829966, relevantText: "Willkommen im Mon'Ami – zeig deine Clubkarte 🔥" }],
    sharingProhibited: true,
    colorPreset: "dark",
  };
  if (s.wallet_pro === "1") { // nur mit WalletWallet-Pro: eigene Farbe & Logo
    body.color = "#0b0906";
    body.logoURL = (s.app_url || APP_URL) + "assets/img/logo-trim.png";
  }
  return body;
}

async function wwKey() {
  const r = await one("app_secrets?key=eq.walletwallet_key&select=value");
  return r?.value as string | undefined;
}

async function ensurePass(m: any, force = false) {
  const key = await wwKey();
  if (!key) throw new Error("WALLET_NOT_CONFIGURED");
  const s = await settings();
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${key}` };
  const lv = level(m.lifetime_points);
  if (!m.wallet_serial) {
    const r = await fetch(`${WW}/api/passes`, { method: "POST", headers, body: JSON.stringify(passBody(m, s)) });
    if (!r.ok) throw new Error(`WALLET_API ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const p = await r.json();
    await db(`members?id=eq.${m.id}`, { method: "PATCH", body: JSON.stringify({
      wallet_serial: p.serialNumber, wallet_google_url: p.googleSaveUrl ?? null, wallet_apple: p.applePass ?? null,
      wallet_points: m.points, wallet_level: lv }) });
    return { ...m, wallet_serial: p.serialNumber, wallet_google_url: p.googleSaveUrl, wallet_apple: p.applePass };
  }
  if (force || m.wallet_points !== m.points || m.wallet_level !== lv) {
    const r = await fetch(`${WW}/api/passes/${encodeURIComponent(m.wallet_serial)}`, { method: "PUT", headers, body: JSON.stringify(passBody(m, s)) });
    if (r.status === 404) { // Karte existiert dort nicht mehr -> neu ausstellen
      await db(`members?id=eq.${m.id}`, { method: "PATCH", body: JSON.stringify({ wallet_serial: null }) });
      return ensurePass({ ...m, wallet_serial: null });
    }
    if (!r.ok) throw new Error(`WALLET_API ${r.status}: ${(await r.text()).slice(0, 200)}`);
    await db(`members?id=eq.${m.id}`, { method: "PATCH", body: JSON.stringify({ wallet_points: m.points, wallet_level: lv }) });
  }
  return m;
}

const MCOLS = "id,name,member_code,points,lifetime_points,visits,wallet_serial,wallet_google_url,wallet_apple,wallet_points,wallet_level";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const url = new URL(req.url);
    // ---- Download der Apple-Karte ----
    if (req.method === "GET") {
      const d = url.searchParams.get("d");
      if (!uuid(d)) return new Response("Ungültiger Link", { status: 400, headers: cors });
      const dl = await one(`wallet_downloads?id=eq.${d}&expires_at=gt.${new Date().toISOString()}&select=member_id`);
      if (!dl) return new Response("Link abgelaufen – bitte in der App erneut auf „Zu Apple Wallet hinzufügen“ tippen.", { status: 410, headers: { ...cors, "Content-Type": "text/plain; charset=utf-8" } });
      await db(`wallet_downloads?id=eq.${d}`, { method: "DELETE" });
      let m = await one(`members?id=eq.${dl.member_id}&select=${MCOLS}`);
      m = await ensurePass(m);
      if (!m.wallet_apple) throw new Error("NO_APPLE_PASS");
      const bin = Uint8Array.from(atob(m.wallet_apple), (c) => c.charCodeAt(0));
      return new Response(bin, { headers: { ...cors, "Content-Type": "application/vnd.apple.pkpass", "Content-Disposition": 'attachment; filename="MonAmi-Club.pkpass"', "Cache-Control": "no-store" } });
    }

    const { token, action, member_id } = await req.json().catch(() => ({}));
    if (!uuid(token)) return json({ error: "SESSION_INVALID" }, 401);
    const ses = await one(`sessions?token=eq.${token}&expires_at=gt.${new Date().toISOString()}&select=member_id,staff_id`);
    if (!ses) return json({ error: "SESSION_INVALID" }, 401);

    let mid: string | null = ses.member_id;
    if (ses.staff_id) {
      const st = await one(`staff?id=eq.${ses.staff_id}&active=eq.true&select=id`);
      if (!st || !uuid(member_id)) return json({ error: "SESSION_INVALID" }, 401);
      mid = member_id;
    }
    let m = await one(`members?id=eq.${mid}&select=${MCOLS}`);
    if (!m) return json({ error: "NOT_FOUND" }, 404);

    if (action === "sync") {
      if (!m.wallet_serial || !(await wwKey())) return json({ ok: true, skipped: true });
      await ensurePass(m);
      return json({ ok: true });
    }

    // action 'get'
    m = await ensurePass(m);
    const dl = (await db("wallet_downloads", { method: "POST", body: JSON.stringify({ member_id: m.id }) }))[0];
    await db(`wallet_downloads?expires_at=lt.${new Date().toISOString()}`, { method: "DELETE" });
    return json({ google: m.wallet_google_url || null, apple: `${SB}/functions/v1/wallet?d=${dl.id}` });
  } catch (e) {
    const msg = String((e as Error).message || e);
    console.error(msg);
    return json({ error: msg.startsWith("WALLET_NOT_CONFIGURED") ? "WALLET_NOT_CONFIGURED" : "WALLET_ERROR", detail: msg.slice(0, 300) }, 500);
  }
});
