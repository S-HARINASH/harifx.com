import {validImage,validRecord} from "../../validation";
import { env } from "cloudflare:workers";
import { current, legit } from "../../session";
const uuid = /^[a-f0-9-]{36}$/;
export async function POST(req: Request) {
  const user = await current(req);
  if (
    !user ||
    user.role === "visitor" ||
    !legit(req) ||
    req.headers.get("x-hfx-user") !== user.name
  )
    return new Response(null, { status: 403 });
  const data = await req.formData(),
    raw = String(data.get("record")),
    t = JSON.parse(raw),
    db = env.DB!;
  const bad = () => new Response("Invalid backup record", { status: 400 });
  if (
    raw.length > 96000 ||
    !uuid.test(t.id) ||
    ![
      "trade",
      "goal",
      "strategy",
      "payout",
      "account",
      "certificate",
      "proof",
    ].includes(t.kind || "trade")
  )
    return bad();
  const images = new Set<string>();
  function safe(o: any): boolean {
    if (!o || typeof o !== "object") return true;
    return Object.entries(o).every(([k, v]: any) => {
      if (k === "image" && v) {
        if (typeof v !== "string" || !uuid.test(v)) return false;
        images.add(v);
      }
      if (
        ["url", "link", "qr"].includes(k) &&
        v &&
        (typeof v !== "string" || !/^https?:\/\//i.test(v))
      )
        return false;
      return !["__proto__", "constructor", "prototype"].includes(k) && safe(v);
    });
  }
  if (
    !safe(t) || !validRecord(t) ||
    (t.kind === "account" &&
      (!Array.isArray(t.targets) || !Array.isArray(t.history))) ||
    ((!t.kind || t.kind === "trade") &&
      (!(t.entry > 0) ||
        typeof t.date !== "string" ||
        typeof t.symbol !== "string"))
  )
    return bad();
  if(await db.prepare("SELECT id FROM deleted_trades WHERE id=?").bind(t.id).first())return Response.json({added:false});
  if (await db.prepare("SELECT id FROM trades WHERE id=?").bind(t.id).first())
    return Response.json({ added: false });
  for(const key of images){
    const blob=data.get(key);
    if(!(blob instanceof File)||!(await validImage(blob)))return bad();
  }
  for (const key of images) {
    const file = data.get(key);
    if (
      !(file instanceof File) ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 8388608
    )
      return bad();
    const path = (user.id === "legacy" ? "" : user.id + "/") + key;
    if (!(await env.BUCKET!.head(path)))
      await env.BUCKET!.put(path, await file.arrayBuffer(), {
        httpMetadata: { contentType: file.type },
      });
  }
  const result = await db
    .prepare("INSERT OR IGNORE INTO trades (id,data,owner) VALUES (?,?,?)")
    .bind(t.id, raw, user.id)
    .run();
  return Response.json({ added: !!result.meta.changes });
}
