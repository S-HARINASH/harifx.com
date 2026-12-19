"use client";
import {duplicate} from "./edge";
import { useState } from "react";
import {extras,validateExtras,validDay} from "./analysis";
import { defaults, settle } from "./logic";
import type { Trade } from "./model";
async function checksum(bytes:Uint8Array<ArrayBuffer>){
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
}
function download(data: any, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
const cols =
  "ticket date time symbol direction entry exit lots sl tp commission swap gross net result strategy setup reason tf session pair smt bias style orderType extra mistake why stop target lesson before after violation link r rr pip pv".split(
    " ",
  );
cols.push(...extras);
function images(t: Trade) {
  const keys = new Set<string>();
  JSON.stringify(t, (k, v) => {
    if (k === "image" && v) keys.add(v);
    return v;
  });
  return [...keys];
}
const normalized = (v: any) =>
  String(v ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
export function parseRows(rows: any[][]) {
  const header = rows.findIndex(
    (r) =>
      r.some((v) =>
        ["symbol", "instrument", "pairname"].includes(normalized(v)),
      ) &&
      r.some((v) =>
        ["entry", "price", "openprice", "entryprice"].includes(normalized(v)),
      ),
  );
  if (header < 0)
    throw Error(
      "No trade table found. Use a Harifx export or an English MT5 Positions report.",
    );
  const keys = rows[header].map(normalized),
    out: Trade[] = [];
  let skipped = 0;
  for (const row of rows.slice(header + 1)) {
    if (
      ["orders", "deals", "openpositions", "workingorders", "results"].includes(
        normalized(row[0]),
      )
    )
      break;
    if (!row.some(Boolean)) continue;
    function get(...names: string[]) {
      const i = keys.findIndex((k) => names.includes(k));
      return String(row[i] ?? "").trim();
    }
    const num = (s: any) =>
      String(s ?? "").trim()
        ? Number(
            String(s)
              .replace(/−/g,"-").replace(/^'(?=[-+])/, "")
              .replace(/[\s,]/g, ""),
          )
        : null;
    if(row.some((value,i)=>["price","profit","commission","fee","swap","volume"].includes(keys[i])&&/,[0-9]{1,2}$/.test(String(value).trim()))){skipped++;continue}
    const side = get("direction", "type", "side"),
      symbol = get("symbol", "instrument", "pairname")
        .split(".")[0]
        .toUpperCase();
    const dt = get("date", "opentime", "time"),
      match = dt.match(/(\d{4})[.\/-](\d\d)[.\/-](\d\d)/);
    const entry = num(get("entry", "price", "openprice", "entryprice")),
      last = keys.lastIndexOf("price");
    if (
      !symbol ||
      !entry ||
      entry <= 0 ||
      !match ||
      !/^long$|^short$|^buy$|^sell$/i.test(side)
    ) {
      skipped++;
      continue;
    }
    const t: Trade = {
      ...defaults(symbol),
      date: match.slice(1).join("-"),
      time: (get("opentime", "time").match(/\d\d:\d\d/) || [""])[0],
      ticket: get("ticket", "position", "positionid", "order").trim(),
      entry,
      direction: /buy|long/i.test(side) ? "Long" : "Short",
      exit:
        num(
          get("exit", "closeprice", "exitprice") ||
            (last > keys.indexOf("price") ? row[last] : ""),
        ) || "",
      lots: num(get("lots", "volume", "size")) || "",
      sl: num(get("sl", "stoploss")) || null,
      tp: num(get("tp", "takeprofit")) || null,
      commission:
        Math.abs(num(get("commission")) || 0) +
        (keys.includes("strategy") && keys.includes("rr") ? 0 : Math.abs(num(get("fee")) || 0)),
      swap: num(get("swap")) || 0,
      result: get("result") || "Open",
    };
    for (const k of "strategy setup reason tf session pair smt bias style orderType extra mistake why stop target lesson before after violation link".split(
      " ",
    ))
      if (get(k.toLowerCase())) t[k] = get(k.toLowerCase());
    for(const k of extras)if(get(k.toLowerCase()))t[k]=get(k.toLowerCase());
    const closed=get("closetime","closeddatetime") || (keys.lastIndexOf("time")!==keys.indexOf("time")?String(row[keys.lastIndexOf("time")]||""):"");
    const stamp=closed.match(/(\d{4})[.\/-](\d{2})[.\/-](\d{2})[T ](\d{2}:\d{2})/);
    if(stamp){t.closeDate=stamp.slice(1,4).join("-");t.closeTime=stamp[4]}
    if (!t.session) t.session = "Unspecified";
    if (!t.tf) t.tf = "Unspecified";
    if (!t.setup) t.setup = "Unspecified";
    if (!t.pair) t.pair = "None";
    if (!t.smt) t.smt = "Unspecified";
    if (num(get("pv"))) t.pv = num(get("pv"));
    if (num(get("pip"))) t.pip = num(get("pip"));
    const gross = num(get("gross", "profit")),
      net =
        num(get("net", "netpl", "netprofit")) ??
        (gross == null ? null : +(gross - t.commission + t.swap).toFixed(2));
    if(["commission","swap","fee","profit","net","volume","lots","sl","tp","closeprice","exit","exitprice"].some(k=>get(k)&&!Number.isFinite(num(get(k))))){skipped++;continue}
    if (net != null) {
      t.manualNet = true;
      t.net = net;
    }
    const dir = t.direction === "Long" ? 1 : -1;
    if (t.sl && (entry - t.sl) * dir <= 0) {
      t.stop = [t.stop, "Reported moved stop " + t.sl]
        .filter(Boolean)
        .join(" · ");
      t.sl = null;
    }
    if (t.tp && (t.tp - entry) * dir <= 0) t.tp = null;
    const v=settle(t);
    Object.assign(t, {
      result: v.result,
      net: v.net,
      gross: gross ?? v.gross,
      r: t.sl || t.originalSL ? (num(get("r")) ?? (v.result==="Open"?null:v.realized||null)) : null,
      rr: t.sl && t.tp ? Math.abs((t.tp - entry) / (entry - t.sl)) : 0,
    });
    if (
      !validDay(t.date) || validateExtras(t) || (t.result==="Open" && t.closeDate) ||
      !["Open", "Win", "Loss", "Breakeven"].includes(t.result) ||
      [t.net, t.lots, t.exit].some(
        (x) => x !== "" && x != null && !Number.isFinite(+x),
      )
    ) {
      skipped++;
      continue;
    }
    out.push(t);
  }
  return { out, skipped };
}
export async function readSheet(f: File) {
  const bytes = await f.arrayBuffer();
  if (/\.xlsx$/i.test(f.name)) {
    const Excel = (await import("exceljs")).default,
      w = new Excel.Workbook();
    await w.xlsx.load(bytes);
    const rows: any[][] = [];
    w.worksheets[0].eachRow((r) => {
      const row: any[] = [];
      r.eachCell(
        { includeEmpty: true },
        (cell, i) =>
          (row[i - 1] =
            cell.value instanceof Date ? cell.value.toISOString() : cell.text),
      );
      rows.push(row);
    });
    return rows;
  }
  const text = new TextDecoder(
    new Uint8Array(bytes)[0] === 255 ? "utf-16le" : new Uint8Array(bytes)[0]===254?"utf-16be":"utf-8",
  ).decode(bytes);
  if (/\.html?$/i.test(f.name)) {
    const decode = (s: string) =>
      s
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;|&#160;|&#xA0;/gi, " ")
        .replace(/&amp;/g, "&")
        .trim();
    return Array.from(text.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi), (r) =>
      Array.from(r[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi), (c) =>
        decode(c[1]),
      ),
    );
  }
  return (await import("papaparse")).default.parse<string[]>(text, {
    skipEmptyLines: true,
  }).data;
}
export default function Transfer({ real, rows, name, save, csv, reload, backups=false,accounts=[] }: any) {
  const [proof,setProof]=useState(""),[included,include]=useState(true)

  const [busy, B] = useState(false),
    [msg, M] = useState(""),
    [draft, D] = useState<Trade[]>([]),
    [dest, A] = useState(""),
    [archive, Z] = useState<any>(null);
  const prop=accounts.find((a:Trade)=>a.id===dest)
  async function run(fn: () => Promise<void>) {
    B(true);
    M("");
    try {
      await fn();
    } catch (e: any) {
      M(e.message || "File processing failed.");
    } finally {
      B(false);
    }
  }
  async function backup() {
    const { zipSync, strToU8 } = await import("fflate");
    const files: any = {},
      types: Trade = {};
    const fresh=await fetch("/api",{cache:"no-store"});
    if(!fresh.ok)throw Error("Sign in again before backing up.");
    const snapshot:Trade[]=await fresh.json();
    const versions=(data:Trade[])=>JSON.stringify(data.map(x=>x.id+":"+(x.revision??0)).sort());
    if(versions(snapshot)!==versions(real))throw Error("Journal has changed. Refresh before backing up.");
    let size=0;
    const hashes:Record<string,string>={};
    for (const key of new Set<string>(snapshot.flatMap(images))) {
      const res = await fetch("/api?image=" + key);
      if (!res.ok) throw Error("A screenshot is unavailable. Backup stopped.");
      files[key] = new Uint8Array(await res.arrayBuffer());
      size+=files[key].length;
      if(size>500000000)throw Error("Backup exceeds the 500 MB device limit.");
      hashes[key]=await checksum(files[key]);
      types[key] = res.headers.get("content-type");
    }
    files["journal.json"] = strToU8(
      JSON.stringify({ name, types, hashes, records: snapshot }),
    );
    const archive=zipSync(files,{level:0});
    if(archive.length>500000000)throw Error("Backup exceeds the 500 MB restore limit.");
    download(archive,"Harifx-backup.zip");
  }
  async function preview(f: File) {
    D([]);
    Z(null);
    const zip=/\.zip$/i.test(f.name);
    if(zip!==backups)throw Error(backups?"Choose a Harifx backup ZIP.":"Use Profile for backup ZIP files.")
    if(f.size>(zip?500000000:100000000))throw Error(zip?"Use a backup below 500 MB.":"Use a file below 100 MB.");
    if (zip) {
      const { unzipSync, strFromU8 } = await import("fflate");
      let size = 0;
      const files = unzipSync(new Uint8Array(await f.arrayBuffer()), {
        filter: (x) => {
          size += x.originalSize;
          if (size > 500000000) throw Error("Backup is too large.");
          return true;
        },
      });
      const data = JSON.parse(strFromU8(files["journal.json"]));
      if (data.name !== name || !Array.isArray(data.records))
        throw Error("Use a backup for this username.");
      const existing=new Set(real.map((x:Trade)=>x.id));
      const missing=data.records.filter((x:Trade)=>!existing.has(x.id));
      for(const key of new Set<string>(missing.flatMap(images))){
        if(!files[key]?.length || !data.types?.[key] || (data.hashes && data.hashes[key]!==await checksum(files[key])))throw Error("Missing or damaged image. Restore cancelled.");
      }
      Z({ files, types: data.types });
      D(missing);
      M(missing.length + " missing records. Existing records will be kept.");
      return;
    }
    const { out, skipped } = parseRows(await readSheet(f));
    const buckets=new Map<string,Trade[]>(),tickets=new Set<string>()
    function remember(t:Trade){
      const k=t.date+"|"+(t.time||"")+"|"+t.symbol
      if(t.ticket)tickets.add(String(t.ticket).trim())
      if(!buckets.has(k))buckets.set(k,[])
      buckets.get(k)!.push(t)
    }
    real.filter((t:Trade)=>(!t.kind||t.kind==="trade")&&(t.account||"")===dest).forEach(remember)
    const unique=out.filter(t=>{
      t.account=dest
      const k=t.date+"|"+(t.time||"")+"|"+t.symbol
      if((t.ticket&&tickets.has(String(t.ticket).trim()))||buckets.get(k)?.some(v=>duplicate(t,v)))return false
      remember(t)
      return true
    })
    M(
      unique.length +
        " ready · " +
        (out.length - unique.length) +
        " duplicates · " +
        skipped +
        " skipped. Check prices and times before importing.",
    );
    D(unique);
  }
  async function apply() {
    let added = 0, processed=0;
    try {
      for (const x of draft) {
        const fd = new FormData();
        if (archive) {
          fd.set("record", JSON.stringify(x));
          for (const k of images(x))
            fd.append(
              k,
              new Blob([archive.files[k]], { type: archive.types[k] }),
              k,
            );
          const res = await fetch("/api/restore", {
            method: "POST",
            headers: { "x-journal": "1", "x-hfx-user": name },
            body: fd,
          });
          if (!res.ok) throw Error("Restore stopped. Check the backup.");
          if (((await res.json()) as any).added) added++;
        } else {
          if(dest&&dest!=="personal"&&!prop)throw Error("Account unavailable.")
          fd.set("trade", JSON.stringify({ ...x, account: dest,...(prop?{stage:prop.stage,inSnapshot:included,link:x.link||proof.trim()}:{}) }));
          await save(fd, false);
          added++;
        }
        processed++;M(added + " records added");
      }
    } catch(e:any){
      D(draft.slice(processed));
      throw Error(processed+" processed. "+e.message+" Retry to resume, or refresh and reselect the file.");
    }
    D([]);Z(null);reload();M(added+" added · "+(processed-added)+" skipped");
  }
  return (
    <div className="transfer">
      {!backups&&<><h3>Export filtered trades</h3>
      <div className="actions5">
        <button disabled={busy} onClick={csv}>
          CSV
        </button>
        <button
          disabled={busy}
          onClick={() =>
            run(async () => {
              const Excel = (await import("exceljs")).default,
                w = new Excel.Workbook(),
                s = w.addWorksheet("Trades");
              s.addRow(cols);
              for (const x of rows) s.addRow(cols.map((k) => x[k] ?? ""));
              s.getRow(1).font = { bold: true, color: { argb: "FF008970" } };
              s.columns.forEach((c) => (c.width = 17));
              download(await w.xlsx.writeBuffer(), "Harifx.xlsx");
            })
          }
        >
          Excel
        </button>
      </div></>}
      {backups&&<><h3>Local copy</h3><div className="actions5">
        <button disabled={busy} onClick={() => run(backup)}>
          Full backup (.zip)
        </button>
      </div>
      <p>
        Backups include all journals, strategies, prop records and images. Store
        privately. Passwords and recovery codes are excluded.
      </p>
      <h3>Restore ZIP</h3><small>Only missing records are added. Existing entries and recycled trades are left untouched.</small></>}
      {!backups&&<><h3>Import trades</h3>
      <label>
        Destination for trades
        <select
          disabled={busy}
          value={dest}
          onChange={(e) => {
            A(e.target.value);setProof("");include(true);
            D([]);
            M("");
          }}
        >
          <option value="">Backtesting</option>
          <option value="personal">Personal</option>
          {accounts.filter((v:Trade)=>v.status==="Active").map((v:Trade)=><option key={v.id} value={v.id}>{v.firm} · {v.alias||v.plan} · {v.stage}</option>)}
        </select>
      </label>
      {prop&&<div className="notice"><p>Import only the current phase ({prop.stage}). Add a private statement or chart link as proof for trades missing a URL.</p>
        <label>Proof URL<input type="url" value={proof} onChange={e=>setProof(e.target.value)} placeholder="https://"/></label>
        <label className="check"><input type="checkbox" checked={included} onChange={e=>include(e.target.checked)}/>Already reflected in broker balance</label>
        {!included&&<small>Net results after your snapshot cutoff will update the account balance.</small>}</div>}
      <p>Use English MT5 Positions (HTML, CSV or XLSX) or a Harifx trade export. Use USD statements. Times stay in broker time. Review the preview before importing.</p></>}
      <input
        type="file"
        disabled={busy}
        accept={backups?".zip":".csv,.xlsx,.html,.htm"}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) run(() => preview(f));
        }}
      />
      <p role="status">
        {busy ? "Working… " : ""}
        {msg}
      </p>
      {!!draft.length && (
        <>
          {!archive&&<p>Net P&amp;L · {draft.reduce((sum,x)=>sum+Number(x.net||0),0).toFixed(2)} USD · {draft.filter(x=>x.net!=null&&x.net!=="").length} priced</p>}
          <div className="scroll5">
            {draft.map((x, i) => (
              <div key={i} className="item">
                {x.date} {x.time} {x.ticket?"· #"+x.ticket:""} · {x.symbol || x.kind || x.name} {x.direction}{" "}
                {x.entry} {x.net !== undefined ? " · $" + x.net : ""}
              </div>
            ))}
          </div>
          <button
            disabled={busy||!!(prop&&draft.some(x=>!/^https?:\/\//i.test(x.link||proof.trim())))}
            className="primary"
            onClick={() => run(apply)}
          >
            {archive ? "Restore" : "Import"} {draft.length} records
          </button>
        </>
      )}
    </div>
  );
}
