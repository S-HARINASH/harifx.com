"use client";
import {ShareControls} from "./ShowcaseView";
import { useEffect, useState } from "react";
import {
  UserRound,
  LockKeyhole,
  Eye,
  Camera,
  LogOut,
  ShieldCheck,
  ChartNoAxesCombined,
} from "lucide-react";
import { Sessions } from "./Safeguards";
import { sections } from "./permissions";
import type { Trade } from "./model";
async function keyOf(password: string, name: string) {
  if (!password) return "";
  const enc = new TextEncoder(),
    k = await crypto.subtle.importKey(
      "raw",
      enc.encode(password),
      "PBKDF2",
      false,
      ["deriveBits"],
    );
  const val = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: enc.encode("harifx-v1:" + name.trim().toLowerCase()),
      iterations: 600000,
    },
    k,
    256,
  );
  return Array.from(new Uint8Array(val))
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}
async function send(data: Trade) {
  const response = await fetch("/api/profile", {
    method: "POST",
    headers: { "x-journal": "1", "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const v: any = await response.json();
  if (!response.ok) throw Error(v.error || "Try again.");
  try {
    localStorage.setItem("hfx-change", String(Date.now()));
  } catch {}
  return v.profile;
}

function Secret({ title, ...props }: any) {
  const [show, T] = useState(false);
  return (
    <label>
      {title}
      <span className="secret">
        <input
          type={show ? "text" : "password"}
          minLength={8}
          maxLength={128}
          placeholder="8+ characters"
          {...props}
        />
        <button
          type="button"
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          onClick={() => T(!show)}
        >
          <Eye />
        </button>
      </span>
    </label>
  );
}
function makeCodes() {
  return Array.from({ length: 6 }, () =>
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
      b.toString(16).padStart(2, "0"),
    )
      .join("")
      .match(/.{8}/g)!
      .join("-"),
  );
}
async function codeKey(v: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(v.toLowerCase().replace(/[-\s]/g, "")),
      ),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
function Codes({ codes, name, done }: any) {
  return (
    <section className="codes">
      <h2>Save your recovery codes</h2>
      <p>
        Each code works once for {name}. Store these privately. They won’t
        appear again.
      </p>
      {codes.map((v: string) => (
        <code key={v}>{v}</code>
      ))}
      <button
        className="primary"
        onClick={() => {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(
            new Blob(
              ["Harifx recovery codes for " + name + "\n" + codes.join("\n")],
              { type: "text/plain" },
            ),
          );
          a.download = "Harifx-recovery.txt";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        }}
      >
        Download codes
      </button>
      <button onClick={done}>I’ve saved my codes</button>
    </section>
  );
}
export function Gate({ children }: any) {
  const [codes, C] = useState<string[]>([]);
  const [state, set] = useState<Trade>({ loading: true }),
    [mode, M] = useState("login"),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  useEffect(() => {
    const install = (e: Event) => {
      e.preventDefault();
      (window as any).__installHarifx = e;
    };
    window.addEventListener("beforeinstallprompt", install);
    function sync() {
      fetch("/api/profile", { cache: "no-store" })
        .then((r) => r.json() as Promise<Trade>)
        .then((v) => {
          set(v);
          if (v.owner && !new URLSearchParams(location.search).has("visit"))
            M("claim");
          else if(!v.setup) M((m) => (m === "claim" ? "login" : m));
        })
        .catch(() => set({ failed: true }));
    }
    sync();
    if (new URLSearchParams(location.search).has("visit")) M("visitor");else if(new URLSearchParams(location.search).has("register"))M("register");
    const listener = (e: StorageEvent) => {
      if (e.key === "hfx-change") location.reload();
    };
    const interval = setInterval(sync, 120000);
    window.addEventListener("storage", listener);
    return () => {
      window.removeEventListener("beforeinstallprompt", install);
      window.removeEventListener("storage", listener);
      clearInterval(interval);
    };
  }, []);
  if (state.loading) return <div className="empty">Opening Harifx…</div>;
  if (state.failed)
    return (
      <div className="empty">
        <button onClick={() => location.reload()}>Retry sign-in</button>
      </div>
    );
  if (state.profile && codes.length)
    return (
      <main className="welcome">
        <Codes codes={codes} name={state.profile.name} done={() => C([])} />
      </main>
    );
  if (state.profile)
    return children(state.profile, (profile: any) => set({ profile }));
  const reset = mode === "reset",
    create = reset || mode === "register" || mode === "claim",
    guest = mode === "visitor";
  return (
    <main className="welcome">
      <div className="authShell">
        <div className="intro">
          <div className="brand">
            <img width="46" src="/harifx-light.svg?v=6" alt="" />
            Harifx
          </div>
          <div>
            <small>TRADING JOURNAL</small>
            <h1>Every trade in context.</h1>
            <p>
              Review your entries, track funded accounts and measure what you
              take home.
            </p>
          </div>
          <svg viewBox="0 0 440 160" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="wash" x2="0" y2="1">
                <stop stopColor="#4be2bf" stopOpacity=".32" />
                <stop offset="1" stopColor="#4be2bf" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[30, 70, 110, 150].map((y) => (
              <path
                key={y}
                d={"M0 " + y + "H440"}
                stroke="#ffffff22"
                strokeDasharray="4 5"
              />
            ))}
            <path
              d="M0 134 25 126 47 130 78 103 106 109 130 87 156 93 180 74 200 85 222 66 247 78 272 54 295 62 318 39 339 46 357 32 377 42 401 14 428 9V160H0Z"
              fill="url(#wash)"
            />
            <path
              d="M0 134 25 126 47 130 78 103 106 109 130 87 156 93 180 74 200 85 222 66 247 78 272 54 295 62 318 39 339 46 357 32 377 42 401 14 428 9"
              stroke="#51e2be"
              strokeWidth="3"
            />
            <circle cx="428" cy="9" r="5" fill="#51e2be" />
          </svg>
        </div>
        <form
          key={mode}
          onSubmit={async (e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget),
              name = String(data.get("name")).toLowerCase().trim(),
              password = String(data.get("pass"));
            if (create && password !== data.get("confirm"))
              return E("Passwords do not match.");
            E("");
            B(true);
            try {
              const fresh = create && !reset ? makeCodes() : [];
              const profile = await send({
                codes: fresh.length
                  ? await Promise.all(fresh.map(codeKey))
                  : undefined,
                code: reset
                  ? await codeKey(String(data.get("recovery")))
                  : undefined,
                name,
                action: mode,ownerKey:mode==="claim"?data.get("activation"):undefined,
                pass: await keyOf(password, name),
              });
              C(fresh);
              set({ profile });
            } catch (err: any) {
              E(err.message);
            } finally {
              B(false);
            }
          }}
        >
          <div className="subnav">
            {[
              ["login", "Sign in"],
              ["visitor", "Visitor"],
              ["register", "Register"],
              ...(state.setup ? [["claim", "Owner"]] : []),
            ].map(([k, l]) => (
              <button
                type="button"
                key={k}
                className={mode === k ? "active" : ""}
                onClick={() => {
                  M(k);
                  E("");
                }}
              >
                {l}
              </button>
            ))}
          </div>
          <h2>
            {reset
              ? "Reset your password"
              : mode === "claim"
                ? "Activate your existing journal"
                : guest
                  ? "View a shared journal"
                  : create
                    ? "Create a journal"
                    : "Welcome back"}
          </h2>
          <p>
            {reset
              ? "Use one unused recovery code. This signs out all sessions and disables visitor access."
              : mode === "claim"
                ? "Enter the activation key set by the hosting administrator and choose your main password."
                : guest
                  ? "Use the owner’s username and visitor password for read-only access."
                  : create
                    ? "No email or phone required. Save your password securely. There is no email reset."
                    : "Sign in to manage your trades and accounts."}
          </p>
          <label>
            Username
            <input
              name="name"
              required
              readOnly={mode === "claim"}
              defaultValue={
                mode === "claim"
                  ? "harifx"
                  : guest
                    ? new URLSearchParams(location.search).get("visit") || ""
                    : ""
              }
              pattern="[a-zA-Z0-9_]{3,30}"
              title="3–30 letters, numbers or underscores"
              autoComplete="username"
            />
          </label>
          {mode==="claim"&&<Secret title="Owner activation key" name="activation" autoComplete="off" required/>}
          {reset && (
            <label>
              Recovery code
              <input name="recovery" required autoComplete="off" />
            </label>
          )}
          <Secret
            title={
              guest
                ? "Visitor password"
                : reset
                  ? "New main password"
                  : "Main password"
            }
            name="pass"
            required
            autoComplete={create ? "new-password" : "current-password"}
          />
          {create && (
            <Secret
              title="Confirm password"
              name="confirm"
              required
              autoComplete="new-password"
            />
          )}
          {mode === "login" && (
            <button
              type="button"
              className="plain"
              onClick={() => {
                M("reset");
                E("");
              }}
            >
              Forgot password?
            </button>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {guest ? <Eye /> : <LockKeyhole />}
            {busy
              ? "Please wait…"
              : guest
                ? "View journal"
                : create
                  ? reset
                    ? "Reset and sign in"
                    : "Set up journal"
                  : "Sign in"}
          </button>
        </form>
      </div>
    </main>
  );
}
export function Profile({ user, setUser, Modal, children }: any) {
  const [show, S] = useState(false),
    [photo, P] = useState<string | null>(null),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  const [mode, T] = useState("Visitor access"),
    [on, O] = useState(false),
    [codes, C] = useState<string[]>([]),
    [message, N] = useState("");
  const guest = user.role === "visitor";
  const avatar =
    (photo ?? user.avatar) ? (
      <img src={photo ?? user.avatar} alt="Profile" />
    ) : (
      <UserRound />
    );
  return (
    <>
      <button
        title="Profile"
        className="avatar person"
        aria-label="Profile"
        onClick={() => {
          T("Visitor access");
          O(user.sharing);
          C([]);
          N("");
          P(null);
          E("");
          S(true);
        }}
      >
        {avatar}
      </button>
      {show && (
        <Modal title="Profile" close={() => !busy && S(false)}>
          <div className="profile">
            <div className="row">
              <span className="portrait">{avatar}</span>
              <div>
                <h2>{user.name}</h2>
                <p>
                  {guest
                    ? "Visitor · Read only"
                    : user.role === "admin"
                      ? "Site owner"
                      : "Journal owner"}
                </p>
              </div>
            </div>
            {!guest&&!codes.length&&children&&<>{children}<ShareControls name={user.name}/></>}
            {!guest&&!codes.length&&<Sessions name={user.name}/>}
            {!guest &&
              (codes.length ? (
                <Codes codes={codes} name={user.name} done={() => C([])} />
              ) : (
                <>
                  <div className="subnav">
                    {[
                      "Visitor access",
                      "Main password",
                      "Recovery",
                      "Photo",
                    ].map((x) => (
                      <button
                        key={x}
                        disabled={busy}
                        className={mode === x ? "active" : ""}
                        onClick={() => {
                          T(x);
                          O(user.sharing);
                          E("");
                          N("");
                        }}
                      >
                        {x}
                      </button>
                    ))}
                  </div>
                  <form
                    key={mode + String(user.sharing)}
                    autoComplete="off"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      const f = new FormData(form),
                        pass = String(f.get("new") || ""),
                        visitor = String(f.get("guest") || ""),
                        old = String(f.get("old"));
                      if (pass !== String(f.get("confirm") || ""))
                        return E("Passwords do not match.");
                      if (mode === "Visitor access" && on && visitor === old)
                        return E("Use a different visitor password.");
                      const fresh = mode === "Recovery" ? makeCodes() : [];
                      B(true);
                      E("");
                      try {
                        const next = await send({
                          action: "settings",
                          name: user.name,
                          pass: await keyOf(pass, user.name),
                          visitor: await keyOf(visitor, user.name),
                          old: await keyOf(old, user.name),
                          avatar: mode === "Photo" ? photo : null,
                          codes: fresh.length
                            ? await Promise.all(fresh.map(codeKey))
                            : undefined,
                          disable: mode === "Visitor access" && !on,
                          visitorUntil:mode==="Visitor access" && on ? (f.get("until")?Date.parse(String(f.get("until"))):0):undefined,
                          access:
                            mode === "Visitor access" && on
                              ? f.getAll("access")
                              : undefined,
                        });
                        form
                          .querySelectorAll<HTMLInputElement>(
                            "input[name=old],input[name=guest],input[name=new],input[name=confirm]",
                          )
                          .forEach((x) => (x.value = ""));
                        setUser(next);
                        O(next.sharing);
                        C(fresh);
                        N(
                          mode === "Visitor access"
                            ? "Visitor access is " +
                                (next.sharing ? "on" : "off") +
                                "."
                            : "Saved successfully.",
                        );
                      } catch (err: any) {
                        E(err.message);
                      } finally {
                        B(false);
                      }
                    }}
                  >
                    {mode === "Photo" && (
                      <>
                        {" "}
                        <label className="upload">
                          <Camera /> Choose profile picture
                          <input
                            hidden
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              try {
                                if (f.size > 8388608) throw Error();
                                const b = await createImageBitmap(f),
                                  c = document.createElement("canvas"),
                                  s = Math.min(b.width, b.height);
                                c.width = c.height = 180;
                                c.getContext("2d")!.drawImage(
                                  b,
                                  (b.width - s) / 2,
                                  (b.height - s) / 2,
                                  s,
                                  s,
                                  0,
                                  0,
                                  180,
                                  180,
                                );
                                P(c.toDataURL("image/jpeg", 0.82));
                                b.close();
                              } catch {
                                E("Use an image under 8 MB.");
                              }
                            }}
                          />
                        </label>
                        {(photo ?? user.avatar) && (
                          <button type="button" onClick={() => P("")}>
                            Remove picture
                          </button>
                        )}
                      </>
                    )}
                    {mode === "Main password" && (
                      <div className="notes">
                        <Secret
                          title="New password"
                          name="new"
                          required
                          autoComplete="new-password"
                        />
                        <Secret
                          title="Confirm password"
                          name="confirm"
                          required
                          autoComplete="new-password"
                        />
                      </div>
                    )}
                    {mode === "Recovery" && (
                      <>
                        <h3>{user.recoveryCount} unused codes</h3>
                        <p>
                          Create six single-use codes. A new set invalidates any
                          previous codes. Without these codes there is no
                          password reset.
                        </p>
                      </>
                    )}
                    {mode === "Visitor access" && (
                      <>
                        <div className="between">
                          <h3>Read-only sharing</h3>
                          <button
                            className="switch"
                            type="button"
                            role="switch"
                            aria-checked={on}
                            onClick={() => {
                              O(!on);
                              N("");
                            }}
                          >
                            {on ? "On" : "Off"}
                            <span className={on ? "on" : ""} />
                          </button>
                        </div>
                        {on ? (
                          <>
                            <p>
                              Leave expiration blank for ongoing access. Visitors can copy what you share.
                            </p>
                            <label>Visitor expiration · local time<input name="until" type="datetime-local" defaultValue={user.sharing&&user.visitorUntil?new Date(user.visitorUntil-new Date(user.visitorUntil).getTimezoneOffset()*60000).toISOString().slice(0,16):""}/></label>
                            <label className="check"><input type="checkbox" name="access" value="portfolio" defaultChecked={user.sharing&&user.access.includes("portfolio")} onChange={e=>{if(e.target.checked)e.target.form?.querySelectorAll<HTMLInputElement>('input[name="access"]').forEach(x=>{if(x!==e.target)x.checked=false})}}/>Portfolio only · all-time results and records, including dollar amounts. No trade details or proof.</label>
                            {Object.entries(sections).map(([k, v]) => (
                              <label className="check" key={k}>
                                <input
                                  type="checkbox"
                                  name="access"
                                  onChange={e=>{const box=e.target.form?.querySelector<HTMLInputElement>('input[value="portfolio"]');if(box&&e.target.checked)box.checked=false}}
                                  value={k}
                                  defaultChecked={
                                    user.sharing
                                      ? user.access.includes(k)
                                      : k === "journal"
                                  }
                                />
                                {v}
                              </label>
                            ))}
                            <Secret
                              name="guest"
                              title={
                                user.sharing
                                  ? "Change visitor password"
                                  : "Set visitor password"
                              }
                              required={!user.sharing}
                              placeholder={
                                user.sharing
                                  ? "Leave blank to keep"
                                  : "8+ characters"
                              }
                              autoComplete="new-password"
                            />
                            {user.sharing && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await navigator.clipboard.writeText(
                                      location.origin +
                                        "/?visit=" +
                                        encodeURIComponent(user.name),
                                    );
                                    N(
                                      "Visitor link copied. Share the password separately.",
                                    );
                                  } catch {
                                    N(
                                      location.origin +
                                        "/?visit=" +
                                        encodeURIComponent(user.name),
                                    );
                                  }
                                }}
                              >
                                Copy visitor link
                              </button>
                            )}
                          </>
                        ) : (
                          <p>
                            Turn on the switch to choose sections and set a
                            visitor password. Save to apply changes.
                          </p>
                        )}
                      </>
                    )}
                    <Secret
                      title="Current main password"
                      name="old"
                      required
                      autoComplete="current-password"
                    />
                    <small>Saving signs out other sessions.</small>
                    <button className="primary" disabled={busy}>
                      <ShieldCheck />
                      {busy
                        ? "Saving…"
                        : mode === "Recovery"
                          ? "Generate new codes"
                          : mode === "Visitor access"
                            ? "Save visitor access"
                            : "Save changes"}
                    </button>
                    {message && (
                      <p role="status" className="green">
                        {message}
                      </p>
                    )}
                  </form>
                </>
              ))}
            {error && <p role="alert">{error}</p>}
            <button
              disabled={busy}
              className="red"
              onClick={async () => {
                try {
                  await send({ action: "logout" });
                  location.reload();
                } catch {
                  E("Sign out failed. Retry.");
                }
              }}
            >
              <LogOut />
              Sign out
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}


