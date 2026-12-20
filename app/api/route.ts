import {duplicate} from "../edge";
import {protect,release,imageKeys} from "../vault";
import {changeAccountState} from "../accountBin";
import {market} from "../markets";
import {changeForAccount,present,validDay,validateExtras} from "../analysis";
import {validImage,validRecord} from "../validation";
import { grants, permitted } from "../permissions";
import { current, legit } from "../session";
import { eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb } from "../../db";
import { trades } from "../../db/schema";
import { transition } from "../plans";
import { cents, dailyMetrics } from "../logic";
import type { Trade } from "../model";
const bad = (msg = "Invalid record") => new Response(msg, { status: 400 });
export async function GET(request: Request) {
  const feed=new URL(request.url).searchParams.get("market");if(feed)return market(feed);
  const user = await current(request);
  if (!user) return new Response(null, { status: 401 });
  const scope = user.id === "legacy" ? "" : user.id + "/";
  if(new URL(request.url).searchParams.has("bin")){
    if(user.role==="visitor")return new Response(null,{status:403})
    const deleted=await env.DB!.prepare("SELECT id,removed,data FROM deleted_trades WHERE uid=? ORDER BY removed DESC").bind(user.id).all<{id:string,removed:number,data:string}>()
    return Response.json(deleted.results.map(x=>{const t=JSON.parse(x.data);return {id:x.id,removed:x.removed,symbol:t.symbol,date:t.date,net:t.net,stage:t.stage,account:t.account}}),{headers:{"Cache-Control":"no-store"}})
  }
  const key = new URL(request.url).searchParams.get("image");
  if (key) {
    if (
      !/^[a-f0-9-]{36}$/.test(key) ||
      (user.role === "visitor" && !grants(user).includes("proof"))
    )
      return new Response(null, { status: 404 });
    const matches = await env
      .DB!.prepare("SELECT data FROM trades WHERE owner=? AND (instr(data,?)>0 OR (json_extract(data,'$.kind')='account' AND json_extract(data,'$.removedAt') IS NOT NULL))")
      .bind(user.id, JSON.stringify(key))
      .all<{ data: string }>();
    const records = permitted(
      user,
      matches.results.map((x) => JSON.parse(x.data)),
    );
    if (
      !records.some((x) =>
        JSON.stringify(x).includes('"image":' + JSON.stringify(key)),
      )
    )
      return new Response(null, { status: 404 });
    const f = await env.BUCKET!.get(scope + key);
    return f
      ? new Response(f.body, {
          headers: {
            "Content-Type": f.httpMetadata!.contentType!,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
          },
        })
      : new Response(null, { status: 404 });
  }
  const query=new URL(request.url).searchParams;
  if(query.has("cursor") && user.role!=="visitor"){
    const batch=await env.DB!.prepare("SELECT id,data FROM trades WHERE owner=? AND id>? ORDER BY id LIMIT 301").bind(user.id,query.get("cursor")||"").all<{id:string,data:string}>();
    const page=batch.results.slice(0,300);
    return Response.json({name:user.name,items:page.map(x=>JSON.parse(x.data)),next:batch.results.length>300?page[299].id:null},{headers:{"Cache-Control":"private, no-store"}});
  }
  return Response.json(
    permitted(
      user,
      (
        await getDb().select().from(trades).where(eq(trades.owner, user.id))
      ).map((t) => JSON.parse(t.data)),
    ),
    { headers: { "Cache-Control": "no-store" } },
  );
}
const trade = (t: Trade) => !t.kind || t.kind === "trade";
export async function POST(request: Request) {
  const user = await current(request);
  if (
    !user ||
    request.headers.get("x-hfx-user") !== user.name ||
    user.role === "visitor" ||
    !legit(request)
  )
    return new Response(null, { status: 403 });
  const scope = user.id === "legacy" ? "" : user.id + "/";
  const form = await request.formData()
  const restore=String(form.get("restoreId")||""),purge=String(form.get("purgeId")||"")
  const item=restore||purge?await env.DB!.prepare("SELECT data FROM deleted_trades WHERE id=? AND uid=?").bind(restore||purge,user.id).first<{data:string}>():null
  if((restore||purge)&&!item)return bad("Trade no longer in the recycle bin.")
  if(purge&&item){
    const keys=imageKeys([JSON.parse(item.data)])
    await env.DB!.prepare("DELETE FROM deleted_trades WHERE uid=? AND id=?").bind(user.id,purge).run()
    await release(user.id,keys).catch(()=>{})
    return Response.json({id:purge,updated:[]})
  }
  const t = JSON.parse(item?.data||String(form.get("trade"))),
    file = form.get("file"),
    del = form.has("delete");
  const db = env.DB!,
    id = t.id || crypto.randomUUID();
  const stored=await getDb().select().from(trades).where(eq(trades.owner,user.id));
  const rows:Trade[]=stored.map(r=>JSON.parse(r.data));
  const old = rows.find((v) => v.id === id);
  if(restore&&form.has("personal")){t.account="personal";t.stage=""}
  if(restore){
    if(del||old||!trade(t)||t.id!==restore||form.has("file"))return bad("Cannot restore this trade.")
    if(t.account&&t.account!=="personal"&&!rows.some(x=>x.kind==="account"&&x.id===t.account&&x.stage===t.stage&&x.status==="Active"))return bad("The original phase is closed or unavailable. Restore as a personal copy instead.")
  }else if(t.id&&(!old||old.kind!==t.kind))return bad()
  if(del&&!old)return bad()
  const conflict=()=>new Response("Journal changed elsewhere. Refresh before saving again.",{status:409});
  if(old && (old.revision??0)!==(t.revision??0))return conflict();
  if(form.has("accountAction")){
    if(!old||del||restore)return bad("Select an existing account.")
    const next=changeAccountState(old,String(form.get("accountAction")))
    if(!next)return conflict()
    await protect(user.id,rows,true)
    const storedRow=stored.find(r=>r.id===id)!
    const result=await db.prepare("UPDATE trades SET data=? WHERE id=? AND owner=? AND data=?")
      .bind(JSON.stringify(next),id,user.id,storedRow.data).run()
    if(result.meta.changes!==1)return conflict()
    return Response.json({id,updated:[next]})
  }
  if(old?.removedAt||t.removedAt||rows.some(x=>x.kind==="account"&&x.removedAt&&(x.id===old?.account||x.id===t.account)))
    return bad("Restore the deleted account before editing its records.")
  if(!del && !validRecord(t))return bad("Check the record's dates, prices and amounts.");
  if(!del && trade(t) && t.account && t.account!=="personal" && !rows.some(a=>a.kind==="account"&&a.id===t.account))return bad("Choose an existing account.");
  if(!del && trade(t) && validateExtras(t))return bad(validateExtras(t));
  if(!del && t.kind==="account" && (!present(t.balance)||!present(t.equity)||!(t.capital>0)||!(t.loss>0)||t.loss>100||!Array.isArray(t.targets)||(t.snapshotThrough&&(!validDay(t.snapshotThrough)||t.snapshotThrough>t.checked))))return bad("Check the balance, equity, limits and snapshot cutoff.");
  if(!del && file instanceof File && file.size>0 && !(await validImage(file)))return bad("Invalid image.");
  if (
    t.kind &&
    ![
      "account",
      "payout",
      "proof",
      "certificate",
      "trade",
      "goal",
      "strategy",
    ].includes(t.kind)
  )
    return bad();
  if (
    [t.url, t.link, t.qr].some(
      (v) => v && (typeof v !== "string" || !/^https?:\/\//i.test(v)),
    )
  )
    return bad();
  if (t.kind === "goal" && !del) {
    if (
      !/^\d{4}-(0[1-9]|1[012])$/.test(t.month) ||
      typeof t.scope !== "string" ||
      ["profit", "days", "rules"].some(
        (k) => t[k] != null && (!Number.isFinite(t[k]) || t[k] <= 0),
      ) ||
      t.rules > 100 ||
      t.days > 31
    )
      return bad("Check targets.");
    if (
      rows.some(
        (x) =>
          x.kind === "goal" &&
          x.month === t.month &&
          x.scope === t.scope &&
          x.id !== t.id,
      )
    )
      return bad("Goal already exists. Refresh and edit it.");
  }
  if (t.kind === "account") {
    t.history = old?.history || [];
    t.proofs = old?.proofs || [];
  }
  if (
    !del &&
    ((trade(t) &&
      !(
        t.entry > 0 &&
        (t.sl == null ||
          (t.sl > 0 &&
            (t.entry - t.sl) * (t.direction === "Long" ? 1 : -1) > 0)) &&
        (!t.tp ||
          (t.tp > 0 &&
            (t.tp - t.entry) * (t.direction === "Long" ? 1 : -1) > 0)) &&
        (t.r == null || Number.isFinite(t.r))
      )) ||
      JSON.stringify(t).length > 95000 ||
      (t.link && !/^https?:\/\//i.test(t.link)))
  )
    return bad();
  if (t.kind === "account" && del && rows.some((v) => v.account === id))
    return bad("Archive accounts with existing activity.");
  const upload = !del && file instanceof File && file.size > 0;
  if (
    upload &&
    (file.size > 8388608 ||
      !["image/png", "image/jpeg", "image/webp"].includes(file.type))
  )
    return bad("Use a PNG, JPG or WebP image under 8 MB.");
  t.id = id;
  t.image = restore?t.image:upload ? crypto.randomUUID() : (t.image && old?.image) || "";
  const exitFile=form.get("exitFile")
  const addExit=!del&&!restore&&trade(t)&&exitFile instanceof File&&exitFile.size>0
  if(addExit&&!(await validImage(exitFile)))return bad("Use a PNG, JPEG or WebP closing chart up to 8 MB.")
  if(!restore){
    if(addExit)t.exitShot={image:crypto.randomUUID()}
    else if(trade(t)&&t.exitShot&&old?.exitShot)t.exitShot=old.exitShot
    else delete t.exitShot
  }
  const others = rows.filter((x) => x.id !== id);
  if (!del && ["payout", "certificate", "proof"].includes(t.kind)) {
    if (
      t.kind === "payout" &&
      (!Number.isFinite(+t.amount) || !(+t.amount > 0))
    )
      return bad("Enter the amount received.");
    const repeated =
      t.kind === "payout" &&
      others.some(
        (x) =>
          x.kind === "payout" &&
          x.account === t.account &&
          x.date === t.date &&
          cents(+x.amount) === cents(+t.amount),
      ) &&
      (!old ||
        old.account !== t.account ||
        old.date !== t.date ||
        +old.amount !== +t.amount);
    const digest = async (b: ArrayBuffer) =>
      Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", b)),
        (v) => v.toString(16).padStart(2, "0"),
      ).join("");
    t.proofHash = t.image ? old?.proofHash : undefined;
    let repeatImage = false;
    if (upload) {
      t.proofHash = await digest(await file.arrayBuffer());
      const candidates = others.filter(
        (x) => x.image && ["payout", "certificate", "proof"].includes(x.kind),
      );
      repeatImage = candidates.some((x) => x.proofHash === t.proofHash);
      if (!repeatImage && !form.has("confirmedDuplicate")) {
        const legacy = candidates
          .filter((x) => !x.proofHash)
          .sort(
            (a, b) =>
              Number(b.account === t.account) - Number(a.account === t.account),
          );
        for (const x of legacy.slice(0, 12)) {
          const key = scope + x.image;
          if ((await env.BUCKET!.head(key))?.size !== file.size) continue;
          const previous = await env.BUCKET!.get(key);
          if (
            previous &&
            (await digest(await previous.arrayBuffer())) === t.proofHash
          ) {
            repeatImage = true;
            break;
          }
        }
      }
    }
    if (!form.has("confirmedDuplicate") && (repeated || repeatImage))
      return bad(
        "Possible duplicate. " +
          (repeated ? "A payout has this account, date and amount. " : "") +
          (repeatImage ? "This image is already attached. " : "") +
          "Save again only if this is a separate record.",
      );
  }

  if (
    !del &&
    trade(t) &&
    t.account &&
    t.account !== "personal" &&
    !t.image && !t.exitShot?.image &&
    !t.link
  )
    return bad("Attach trade proof or a chart link.");
  if (
    !del &&
    trade(t) &&
    t.ticket &&
    others.some(
      (x) => trade(x) && (x.account||"") === (t.account||"") && String(x.ticket||"").trim() === String(t.ticket).trim(),
    )
  )
    return bad("This ticket is already in this journal.");
  if(!del&&trade(t)&&!restore&&!form.has("confirmedDuplicate")&&others.some(x=>duplicate(x,t)))
    return bad("Possible duplicate. A trade with the same date, time, symbol, direction, volume and prices is already here. Save separately only for a distinct fill.")
  const updated: Trade[] = [];
  const all = del ? others : [...others, t];
  function reconcile(a: Trade) {
    const entries = all.filter(
      (x) => trade(x) && x.account === a.id && x.stage === a.stage,
    );
    a.hasOpen = entries.some((x) => x.result === "Open");
    if (trade(t)) {
      const before = new Set(
        rows
          .filter((x) => trade(x) && x.account === a.id && x.stage === a.stage)
          .map((x) => x.date),
      ).size;
      const after = new Set(entries.map((x) => x.date)).size;
      a.days = Math.max(after, (+a.days || 0) + after - before);
    } else
      a.days = Math.max(+a.days || 0, new Set(entries.map((x) => x.date)).size);
    Object.assign(a, dailyMetrics(a, entries));
    return transition(a,t.kind==="account" && form.get("confirmedPass")==="1");
  }
  if (trade(t)) {
    for (const acc of rows.filter(
      (x) =>
        x.kind === "account" && (x.id === t.account || x.id === old?.account),
    )) {
      if (
        (old?.account === acc.id && old?.stage !== acc.stage) ||
        (!del && t.account === acc.id && t.stage !== acc.stage)
      )
        return bad(
          "This phase is archived. View its proof from the phase badge.",
        );
      const change = (v?:Trade)=>changeForAccount(v,acc);
      if(!present(acc.balance)||!present(acc.equity))return bad("Update account balance and equity first.");
      if (!del && t.account === acc.id && acc.status !== "Active" && !old)
        return bad("Use an active account.");
      if(!del && t.account===acc.id && t.result!=="Open" && !present(t.net))return bad("Record net P&L before closing a linked trade.");
      const delta = cents((del ? 0 : change(t)) - change(old));
      if (acc.balance < 0)
        return bad(
          "Correct the imported account balance before logging a trade.",
        );
      updated.push(
        reconcile({
          ...acc,
          balance: cents(+acc.balance + delta),
          equity: cents(+acc.equity + delta),
          checked: acc.checked,
        }),
      );
    }
  }
  if (!del && t.kind === "account") {
    if (t.balance < 0 || !Array.isArray(t.history))
      return bad(
        "Use the current account balance, not a negative history total.",
      );
    if (
      old &&
      old.checked !== t.checked &&
      old.balance !== t.balance &&
      old.stage !== t.stage
    )
      return bad("Reload the current account.");
    if (old?.image && upload)
      t.proofs = [
        ...(old.proofs || []),
        { image: old.image, date: old.checked },
      ];
    if (old && old?.stage !== t.stage)
      return bad("Phase changed. Refresh and reopen this account.");
    const next=reconcile(t);
    if(t.status==="Passed" && t.stage!=="Funded" && next.stage===t.stage)return bad("Review open positions, missing loss levels and phase confirmation.");
    updated.push(next);
  } else if (!del) updated.push(t);
  await protect(user.id,rows,!!old||!!restore)
  if(addExit)await env.BUCKET!.put(scope+t.exitShot.image,await exitFile.arrayBuffer(),{httpMetadata:{contentType:exitFile.type}})
  if (upload)
    await env.BUCKET!.put(scope + t.image, await file.arrayBuffer(), {
      httpMetadata: { contentType: file.type },
    });
  // A failed guard aborts the entire D1 batch through trades.data NOT NULL.
  // Compare exact stored bytes, including legacy records without a revision.
  const changed=new Set(updated.map(v=>v.id));
  if(del)changed.add(id);
  const guards=stored.filter(r=>changed.has(r.id)).map(r=>db.prepare(
    "INSERT INTO trades(id,owner,data) SELECT ?,?,NULL WHERE NOT EXISTS(SELECT 1 FROM trades WHERE owner=? AND id=? AND data=?)"
  ).bind(crypto.randomUUID(),user.id,user.id,r.id,r.data));
  if(restore) guards.push(db.prepare("INSERT INTO trades(id,owner,data) SELECT ?,?,NULL WHERE NOT EXISTS(SELECT 1 FROM deleted_trades WHERE uid=? AND id=? AND data=?)").bind(crypto.randomUUID(),user.id,user.id,id,item!.data));
  if(!del && trade(t) && t.ticket)guards.push(db.prepare("INSERT INTO trades(id,owner,data) SELECT ?,?,NULL WHERE EXISTS(SELECT 1 FROM trades WHERE owner=? AND id<>? AND coalesce(json_extract(data,'$.account'),'')=? AND CAST(json_extract(data,'$.ticket') AS TEXT)=?)").bind(crypto.randomUUID(),user.id,user.id,id,t.account||"",String(t.ticket)));
  for(const v of updated)v.revision=crypto.randomUUID();
  const ops = updated.map((v) =>
    db
      .prepare(
        "INSERT INTO trades (id,data,owner) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data WHERE trades.owner=excluded.owner",
      )
      .bind(v.id, JSON.stringify(v), user.id),
  );
  if(del&&old&&trade(old))ops.push(db.prepare("INSERT INTO deleted_trades(id,uid,data,removed) VALUES(?,?,?,?)").bind(id,user.id,JSON.stringify(old),Date.now()))
  if(restore)ops.push(db.prepare("DELETE FROM deleted_trades WHERE uid=? AND id=?").bind(user.id,restore))
  if (del)
    ops.push(
      db.prepare("DELETE FROM trades WHERE id=? AND owner=?").bind(id, user.id),
    );
  try { await db.batch([...guards,...ops]); }
  catch(e){
    if(addExit)await env.BUCKET!.delete(scope+t.exitShot.image).catch(()=>{});
    if(String(e).includes("NOT NULL constraint failed: trades.data")){
      if(upload)await env.BUCKET!.delete(scope+t.image).catch(()=>{});
      return conflict();
    }
    throw e;
  }
  if(old&&!(del&&trade(old))){
    const retained=new Set(imageKeys(updated))
    await release(user.id,imageKeys([old]).filter(id=>!retained.has(id))).catch(()=>{})
  }
  return Response.json({ id, updated });
}
