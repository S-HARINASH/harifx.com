"use client";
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
              .replace(/^'(?=[-+])/, "")
              .replace(/[\s,]/g, ""),
          )
        : null;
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
      ticket: get("ticket", "position", "positionid", "order"),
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
        (keys.includes("ticket") ? 0 : Math.abs(num(get("fee")) || 0)),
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
    if (!t.smt) t.smt = "None";
    if (num(get("pv"))) t.pv = num(get("pv"));
    if (num(get("pip"))) t.pip = num(get("pip"));
    const gross = num(get("gross", "profit")),
      net =
        num(get("net", "netpl", "netprofit")) ??
        (gross == null ? null : +(gross - t.commission + t.swap).toFixed(2));
    if (net != null) {
      t.manualNet = true;
      t.net = net;
    }
    const v = settle(t),
      dir = t.direction === "Long" ? 1 : -1;
    if (t.sl && (entry - t.sl) * dir <= 0) {
      t.stop = [t.stop, "Reported moved stop " + t.sl]
        .filter(Boolean)
        .join(" · ");
      t.sl = null;
    }
    if (t.tp && (t.tp - entry) * dir <= 0) t.tp = null;
    Object.assign(t, {
      result: v.result,
      net: v.net,
      gross: gross ?? v.gross,
      r: t.sl || t.originalSL ? (num(get("r")) ?? (v.result==="Open"?null:v.realized)) : null,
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
    new Uint8Array(bytes)[0] === 255 ? "utf-16le" : "utf-8",
  ).decode(bytes);
  if (/\.html?$/i.test(f.name)) {
    const decode = (s: string) =>
      s
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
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
export default function Transfer({ real, rows, name, save, csv, reload }: any) {
  const [busy, B] = useState(false),
    [msg, M] = useState(""),
    [draft, D] = useState<Trade[]>([]),
    [dest, A] = useState(""),
    [archive, Z] = useState<any>(null);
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
    try{localStorage.setItem("backup10:"+name,String(Date.now()));window.dispatchEvent(new Event("backup10"))}catch{}
  }
  async function preview(f: File) {
    D([]);
    Z(null);
    const zip=/\.zip$/i.test(f.name);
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
    const key = (x: Trade) =>
      x.ticket
        ? "ticket:" + x.ticket
        : [x.date, x.time, x.symbol, x.entry, x.exit, x.lots, x.direction].join(
            "|",
          );
    const found = new Set(
      real
        .filter(
          (x: Trade) =>
            (!x.kind || x.kind === "trade") && (x.account || "") === dest,
        )
        .map(key),
    );
    const unique = out.filter((x) => {
      const id = key(x);
      if (found.has(id)) return false;
      found.add(id);
      return true;
    });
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
          fd.set("trade", JSON.stringify({ ...x, account: dest }));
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
      <h3>Export filtered trades</h3>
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
        <button disabled={busy} onClick={() => run(backup)}>
          Full backup (.zip)
        </button>
      </div>
      <p>
        Backups include all journals, strategies, prop records and images. Store
        privately. Passwords and recovery codes are excluded.
      </p>
      <h3>Import or restore</h3>
      <label>
        Destination for trades
        <select
          disabled={busy}
          value={dest}
          onChange={(e) => {
            A(e.target.value);
            D([]);
            M("");
          }}
        >
          <option value="">Backtesting</option>
          <option value="personal">Personal</option>
        </select>
      </label>
      <p>
        Use a Harifx CSV or XLSX, an English MT5 HTML Positions report, or your
        full backup ZIP. A restore adds missing records to their original
        journals. Review any linked account balance after a restore.
      </p>
      <input
        type="file"
        disabled={busy}
        accept=".zip,.csv,.xlsx,.html,.htm"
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
          <div className="scroll5">
            {draft.map((x, i) => (
              <div key={i} className="item">
                {x.date} · {x.symbol || x.kind || x.name} {x.direction}{" "}
                {x.entry} {x.net !== undefined ? " · $" + x.net : ""}
              </div>
            ))}
          </div>
          <button
            disabled={busy}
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
