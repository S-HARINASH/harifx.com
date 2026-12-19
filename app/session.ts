import { grants, sections, expires } from "./permissions";
import { env } from "cloudflare:workers";

const enc = new TextEncoder();
const hex = (v: ArrayBuffer) =>
  Array.from(new Uint8Array(v), (n) => n.toString(16).padStart(2, "0")).join(
    "",
  );
const digest = async (s: string) =>
  hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
const cookie = "__Host-hfx";
const token = (r: Request) =>
  r.headers
    .get("cookie")
    ?.split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith(cookie + "="))
    ?.slice(cookie.length + 1) || "";
export const legit = (r: Request) =>
  r.headers.get("x-journal") === "1" &&
  (!r.headers.has("sec-fetch-site") ||
    r.headers.get("sec-fetch-site") === "same-origin");
export async function current(r: Request) {
  if (!token(r)) return null;
  const currentUser = await env
    .DB!.prepare(
      "SELECT p.*,s.role FROM logins s JOIN profiles p ON p.id=s.uid AND p.epoch=s.epoch WHERE token=? AND expires>?",
    )
    .bind(await digest(token(r)), Date.now())
    .first<any>();
  if(currentUser?.role==="visitor" && expires(currentUser) && expires(currentUser)<=Date.now())return null;
  return currentUser;
}
const reply = (data: unknown, status = 200, key?: string) => {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
  });
  if (key !== undefined)
    headers.set(
      "Set-Cookie",
      cookie +
        "=" +
        key +
        "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" +
        (key ? 28800 : 0),
    );
  return Response.json(data, { status, headers });
};
function owner(key:unknown) {
 const expected=(env as any).HARIFX_OWNER_KEY;
 return typeof key==="string" && typeof expected==="string" && expected.length>=32 && key===expected;
}
const info = (p: any) => ({
  name: p.name,
  role:
    p.role === "visitor" ? "visitor" : p.id === "legacy" ? "admin" : "member",
  sharing: !!p.visitor && (!expires(p)||expires(p)>Date.now()),
  visitorUntil:expires(p),
  access: grants(p),
  recoveryCount:
    p.role === "visitor" ? 0 : JSON.parse(p.recovery || "[]").length,
  avatar: p.avatar,
});
export async function status(r: Request) {
  const p = await current(r);
  if (p) return reply({ profile: info(p) });
  const setup = !(await env
    .DB!.prepare("SELECT id FROM profiles WHERE id='legacy'")
    .first());
  return reply({ setup, owner: false });
}
async function derive(pass: string, salt: string) {
  const k = await crypto.subtle.importKey(
    "raw",
    enc.encode(pass),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        iterations: 100000,
        salt: enc.encode(salt),
      },
      k,
      256,
    ),
  );
}
async function encode(pass: string) {
  const salt = crypto.randomUUID();
  return salt + ":" + (await derive(pass, salt));
}
async function matches(pass: string, stored: string) {
  const [salt, val] = (stored || "dummy:").split(":");
  const raw = await derive(pass, salt);
  let diff = val.length ^ raw.length;
  for (let i = 0; i < raw.length; i++)
    diff |= raw.charCodeAt(i) ^ val.charCodeAt(i);
  return diff === 0;
}
async function limited(key: string, max: number) {
  const now = Date.now();
  const v = await env
    .DB!.prepare(
      "INSERT INTO limits (key,hits,until) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN until<? THEN 1 ELSE hits+1 END, until=CASE WHEN until<? THEN excluded.until ELSE until END RETURNING hits",
    )
    .bind(await digest(key), now + 600000, now, now)
    .first<any>();
  return v.hits > max;
}
const error = (error: string, status = 400) => reply({ error }, status);
export async function change(r: Request) {
  if (!legit(r)) return error("Request denied", 403);
  const db = env.DB!,
    body: any = await r.json();
  const { action, pass, old, visitor, avatar } = body;
  const name = String(body.name || "")
    .trim()
    .toLowerCase();
  const revoke = db
    .prepare("DELETE FROM logins WHERE token=? OR expires<?")
    .bind(await digest(token(r)), Date.now());
  async function start(p: any, role = "main") {
    const key = crypto.randomUUID() + crypto.randomUUID();
    const ua=r.headers.get("user-agent")||""
    const device=(/Edg/.test(ua)?"Edge":/Firefox/.test(ua)?"Firefox":/Chrome|CriOS/.test(ua)?"Chrome":/Safari/.test(ua)?"Safari":"Browser")+" · "+(/Android/.test(ua)?"Android":/iPhone|iPad/.test(ua)?"iOS":/Windows/.test(ua)?"Windows":/Mac/.test(ua)?"Mac":/Linux/.test(ua)?"Linux":"Other")
    await db.batch([
      revoke,
      db.prepare("DELETE FROM login_history WHERE uid=? AND started<?").bind(p.id,Date.now()-30*86400000),
      db.prepare("INSERT INTO login_history(id,uid,ref,role,device,started) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),p.id,await digest(key),role,device,Date.now()),
      db
        .prepare(
          "INSERT INTO logins (token,uid,role,epoch,expires) VALUES (?,?,?,?,?)",
        )
        .bind(await digest(key), p.id, role, p.epoch, Date.now() + 28800000),
    ]);
    return reply({ profile: info({ ...p, role }) }, 200, key);
  }
  if(action==="sessions"||action==="endSession"){
    const user=await current(r)
    if(!user||user.role==="visitor"||user.name!==name)return error("Owner access required.",403)
    const ref=await digest(token(r))
    if(action==="endSession"){
      if(typeof body.id!=="string")return error("Choose a session.")
      const sql=body.id==="others"?"":" AND token IN (SELECT ref FROM login_history WHERE id=? AND uid=?)"
      await db.prepare("DELETE FROM logins WHERE uid=? AND token<>?"+sql).bind(user.id,ref,...(body.id==="others"?[]:[body.id,user.id])).run()
    }
    const list=await db.prepare("SELECT h.id,h.role,h.started,h.device,h.ref=? AS here, s.token IS NOT NULL AS active FROM login_history h LEFT JOIN logins s ON s.token=h.ref AND h.uid=s.uid AND s.epoch=? AND s.expires>? WHERE h.uid=? AND h.started>=? ORDER BY h.started DESC LIMIT 100").bind(ref,user.epoch,Date.now(),user.id,Date.now()-30*86400000).all()
    return reply({sessions:list.results})
  }
  if (action === "logout") {
    await revoke.run();
    return reply({}, 200, "");
  }
  if (!/^[a-z0-9_]{3,30}$/.test(name))
    return error("Use 3–30 letters, digits or underscores.");
  const ip = r.headers.get("cf-connecting-ip");
  if (
    (ip && (await limited("ip:" + ip, 65))) ||
    (await limited("login:" + name, 18))
  )
    return error("Too many attempts. Try again in 10 minutes.", 429);
  const valid = (v: any) => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);
  const codes = body.codes;
  if (
    codes &&
    (!Array.isArray(codes) ||
      codes.length !== 6 ||
      new Set(codes).size !== 6 ||
      !codes.every(valid))
  )
    return error("Invalid recovery set");
  if (action === "reset") {
    if (!valid(pass) || !valid(body.code))
      return error("Enter a recovery code and new password.");
    const p = await db
      .prepare("SELECT * FROM profiles WHERE name=?")
      .bind(name)
      .first<any>();
    const remaining: string[] = JSON.parse(p?.recovery || "[]");
    if (!p || !remaining.includes(body.code))
      return error("Check your username and unused recovery code.", 403);
    if (await matches(pass, p.visitor))
      return error("Choose a different new password.");
    const recovery = JSON.stringify(remaining.filter((k) => k !== body.code));
    const main = await encode(pass);
    const result = await db
      .prepare(
        "UPDATE profiles SET recovery=?, main=?, visitor=NULL, epoch=epoch+1 WHERE id=? AND epoch=?",
      )
      .bind(recovery, main, p.id, p.epoch)
      .run();
    if (!result.meta.changes) return error("Code expired. Try again.", 403);
    return start({ ...p, recovery, visitor: null, epoch: p.epoch + 1 });
  }
  if (action === "register" || action === "claim") {
    const admin = action === "claim";
    if (admin && (!owner(body.ownerKey) || name !== "harifx"))
      return error("Check the owner activation key.", 403);
    if (!admin && ["harifx", "admin", "administrator", "owner"].includes(name))
      return error("This username is reserved.");
    if (!valid(pass)) return error("Choose a main password.");
    if (ip && (await limited("registration:" + ip, 8)))
      return error("Try again later.", 429);
    const id = admin ? "legacy" : crypto.randomUUID();
    const result = await db
      .prepare(
        "INSERT OR IGNORE INTO profiles (id,name,main,recovery) VALUES (?,?,?,?)",
      )
      .bind(id, name, await encode(pass), JSON.stringify(codes || []))
      .run();
    if (!result.meta.changes)
      return error("Username unavailable. Sign in or choose another.");
    return start({ name, id, epoch: 0, recovery: JSON.stringify(codes || []) });
  }
  if (action === "login" || action === "visitor") {
    const p = await db
      .prepare("SELECT * FROM profiles WHERE name=?")
      .bind(name)
      .first<any>();
    const role = action === "visitor" ? "visitor" : "main";
    if (!valid(pass) || !(await matches(pass, p?.[role])) || !p)
      return error("Check username, access type and password.", 401);
    if(role==="visitor" && expires(p) && expires(p)<=Date.now())return error("Visitor access expired.",403);
    await db.prepare("DELETE FROM limits WHERE until<?").bind(Date.now()).run();
    return start(p, role);
  }
  const profile = await current(r);
  if (
    action !== "settings" ||
    !profile ||
    profile.role === "visitor" ||
    profile.name !== name ||
    !valid(old) ||
    !(await matches(old, profile.main))
  )
    return error("Check your current main password.", 403);
  if ((pass && !valid(pass)) || (visitor && !valid(visitor)))
    return error("Invalid password.");
  if (
    (visitor && (visitor === (pass || old) || visitor === old)) ||
    (pass && (await matches(pass, profile.visitor)))
  )
    return error("Main and visitor passwords must be different.");
  if (
    avatar != null &&
    avatar !== "" &&
    (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(avatar) ||
      avatar.length > 90000)
  )
    return error("Choose a smaller profile photo.");
  const main = pass ? await encode(pass) : profile.main,
    share = body.disable
      ? null
      : visitor
        ? await encode(visitor)
        : profile.visitor,
    photo = avatar ?? profile.avatar;
  const access = body.access ?? grants(profile);
  if (
    !Array.isArray(access) ||
    access.some((k: string) => k!=="portfolio" && !Object.hasOwn(sections, k)) ||
    (access.includes("portfolio") && access.length!==1) || (share && !access.includes("portfolio") && !access.some((k: string) => k === "journal" || k === "prop"))
  )
    return error("Choose at least one section to share.");
  const until=share?(body.visitorUntil??expires(profile)):0;
  if(!Number.isSafeInteger(until)||until<0||(until&&body.visitorUntil!==undefined&&until<=Date.now()))return error("Choose a future expiration.");
  const permissions = JSON.stringify(until?[...access,"until:"+until]:access),
    recovery = codes ? JSON.stringify(codes) : profile.recovery;
  const res = await db
    .prepare(
      "UPDATE profiles SET main=?,visitor=?,avatar=?,permissions=?,recovery=?,epoch=epoch+1 WHERE id=? AND epoch=?",
    )
    .bind(main, share, photo, permissions, recovery, profile.id, profile.epoch)
    .run();
  if (!res.meta.changes) return error("Sign in again.", 401);
  return start({
    ...profile,
    visitor: share,
    permissions,
    recovery,
    avatar: photo,
    epoch: profile.epoch + 1,
  });
}


