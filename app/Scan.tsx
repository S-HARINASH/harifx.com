"use client";
import { useState } from "react";
import { ScanLine } from "lucide-react";
import { parseImage, tickets, historyScreen, settle } from "./logic";
export function Scan({ kind, apply, working }: any) {
  const [items, I] = useState<any[]>([]),
    [chosen, C] = useState(-1);
  const [msg, M] = useState(""),
    [busy, B] = useState(false),
    [preview, P] = useState(""),
    [raw, T] = useState("");
  async function run(f: File) {
    if (preview) URL.revokeObjectURL(preview);
    P("");
    T("");
    M("");
    I([]);
    C(-1);
    if (!f) return;
    if (kind === "certificate" || kind === "payout")
      apply({ qr: "", manual: false });
    if (kind === "proof") {
      P(URL.createObjectURL(f));
      return;
    }
    if (f.size > 8388608) return M("Choose an image under 8 MB.");
    P(URL.createObjectURL(f));
    B(true);
    working(true);
    let w: any;
    let timer: any;
    function limited<T>(p: Promise<T>): Promise<T> {
      clearTimeout(timer);
      return Promise.race([
        p,
        new Promise<T>((_, fail) => {
          timer = setTimeout(() => fail(Error("timeout")), 45000);
        }),
      ]);
    }
    try {
      M("Reading screenshot on this device…");
      const root = location.origin + "/ocr/";
      if (!(window as any).Tesseract)
        await limited(
          new Promise((ok, no) => {
            const s = document.createElement("script");
            s.onload = ok;
            s.onerror = no;
            s.src = root + "tesseract.min.js";
            document.head.appendChild(s);
          }),
        );
      w = await limited(
        (window as any).Tesseract.createWorker("eng", 1, {
          workerPath: root + "worker.min.js",
          corePath: root + "core.js",
          langPath: root,
          gzip: false,
          workerBlobURL: false,
          errorHandler: () => {},
        }),
      );
      await limited(w.setParameters({ tessedit_pageseg_mode: "6" }));
      const bitmap = await createImageBitmap(f),
        c = document.createElement("canvas"),
        scale = Math.min(2.5, 3000 / Math.max(bitmap.width, bitmap.height));
      c.width = bitmap.width * scale;
      c.height = bitmap.height * scale;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(bitmap, 0, 0, c.width, c.height);
      bitmap.close();
      const pixels = ctx.getImageData(0, 0, c.width, c.height);
      if (kind === "payout" || kind === "certificate") {
        try {
          if (!(window as any).jsQR)
            await limited(
              new Promise((ok, no) => {
                const s = document.createElement("script");
                s.onload = ok;
                s.onerror = no;
                s.src = root + "jsQR.js";
                document.head.appendChild(s);
              }),
            );
          const code = (window as any).jsQR(pixels.data, c.width, c.height);
          if (code?.data && /^https:\/\//i.test(code.data))
            apply({ qr: code.data, manual: false });
        } catch {}
        if (kind === "certificate") {
          M(
            "Check the issuer’s website before marking this certificate verified.",
          );
          return;
        }
      }
      const p = pixels.data;
      let dark = 0;
      for (let j = 0; j < p.length; j += 64) if (p[j + 1] < 90) dark++;
      if (dark > p.length / 128) {
        for (let j = 0; j < p.length; j += 4) {
          const v =
            p[j] * 0.25 + p[j + 1] * 0.6 + p[j + 2] * 0.15 > 77 ? 0 : 255;
          p[j] = p[j + 1] = p[j + 2] = v;
        }
        ctx.putImageData(pixels, 0, 0);
      }
      const { data } = await limited<any>(w.recognize(c));
      T(data.text);
      const rows = tickets(data.text);
      if (kind === "account" && (rows.length || historyScreen(data.text))) {
        M(
          "Trade history detected. No balance changed. Use Log trade on this account to record individual positions.",
        );
        return;
      }
      if (kind === "trade" && rows.length) {
        I(rows);
        if (rows.length === 1) {
          C(0);
          apply(rows[0]);
        }
        M(
          rows.length > 1
            ? "Choose one position. Save it, then select the next position in a new entry."
            : "Review the position and commission below.",
        );
        return;
      }
      if (kind === "trade" && historyScreen(data.text)) {
        M(
          "Could not separate positions. Crop one ticket or enter it manually.",
        );
        return;
      }
      const v = parseImage(data.text, kind);
      apply(v);
      M(
        Object.keys(v).length
          ? "Draft updated. Verify every field before saving."
          : "No clear labels detected. Fill the fields manually.",
      );
    } catch {
      M("Could not read this image. You can still enter the values manually.");
    } finally {
      clearTimeout(timer);
      B(false);
      working(false);
      w?.terminate();
    }
  }
  return (
    <div className="scan">
      <div className="row">
        <ScanLine />
        <b>{kind === "proof" ? "Attach proof" : "Read screenshot"}</b>
        <label className="upload">
          {busy ? "Reading…" : "Choose image"}
          <input
            hidden
            disabled={busy}
            type="file"
            name="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => run(e.target.files![0])}
          />
        </label>
      </div>
      <small>
        PNG, JPG or WebP up to 8 MB. Use a clear English-language{" "}
        {kind === "trade"
          ? "trade ticket or MT5 positions history"
          : kind === "account"
            ? "account summary"
            : kind === "proof"
              ? "proof image"
              : "payout certificate"}
        . The image is attached when saved.
      </small>
      {preview && (
        <>
          <img src={preview} alt="Selected screenshot" />
          <strong role="status">{msg}</strong>
          <div className="ticketlist">
            {items.map((t, i) => (
              <button
                type="button"
                key={i}
                className={chosen === i ? "picked" : ""}
                onClick={() => {
                  C(i);
                  apply(t);
                }}
              >
                {t.symbol} · {t.direction} {t.lots} · {t.entry} to {t.exit} ·
                Net {settle(t).net} USD
              </button>
            ))}
          </div>
          {items.length > 1 && chosen < 0 && (
            <input
              required
              placeholder="Select one position above"
              value=""
              onChange={() => {}}
            />
          )}
          {raw && (
            <details>
              <summary>Detected text</summary>
              <pre>{raw}</pre>
            </details>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={(e) => {
              (
                e.currentTarget
                  .closest("form")!
                  .elements.namedItem("file") as HTMLInputElement
              ).value = "";
              P("");
              M("");
              I([]);
            }}
          >
            Detach image
          </button>
        </>
      )}
      {!preview && msg}
    </div>
  );
}
