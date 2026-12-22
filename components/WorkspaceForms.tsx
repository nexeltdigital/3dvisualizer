"use client";
import {
  useState,
  useRef,
  useEffect,
  type ReactNode,
  type FormEvent,
} from "react";
import { signOut, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { roles, permissions, allows, type Access } from "@/lib/permissions";
import {
  Copy,
  Users,
  Ellipsis,
  ShieldCheck,
  KeyRound,
  X,
  Layers3,
  LogOut,
} from "lucide-react";
export function FormDialog({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const e = ref.current!;
    e.showModal();
    return () => e.close();
  }, []);
  return (
    <dialog className="pdialog" ref={ref} onCancel={close}>
      <div className="pbar">
        <h2>{title}</h2>
        <button type="button" title="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export async function send(path: string, data: unknown) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "Request denied");
  return result;
}
export function LinkDisplay({ link }: { link: string }) {
  const [copied, set] = useState(false);
  return (
    <div>
      <p>
        Send this one-time invitation privately to the intended recipient. It
        expires in 48 hours. No email has been sent.
      </p>
      <input aria-label="Invitation link" readOnly value={link} />
      <button
        onClick={async () => {
          await navigator.clipboard.writeText(link);
          set(true);
        }}
      >
        <Copy />
        {copied ? "Copied" : "Copy invitation"}
      </button>
    </div>
  );
}
export function Join({
  slug,
  name,
  signedIn,
}: {
  slug: string;
  name: string;
  signedIn?: string;
}) {
  const [error, tell] = useState(""),
    [busy, wait] = useState(false),
    [login, mode] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    wait(true);
    tell("");
    const { email, password } = Object.fromEntries(
      new FormData(e.currentTarget),
    );
    try {
      if (login) {
        const res = await signIn("credentials", {
          email,
          password,
          redirect: false,
        });
        if (!res?.ok || res.error) throw Error("Check your credentials");
        location.reload();
        return;
      }
      await send("/api/join/" + slug, {
        email,
        password,
        token: location.hash.slice(1),
      });
      if (!signedIn)
        await signIn("credentials", { email, password, redirect: false });
      location.replace("/app/" + slug + "/dashboard");
    } catch (e) {
      tell((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <main className="join">
      <form onSubmit={submit} className="pdialog">
        <Layers3 />
        <h1>Join {name}</h1>
        <p>
          {signedIn
            ? "Accept your workspace invitation."
            : login
              ? "Sign in before accepting this invitation."
              : "Enter your invited email and choose a password."}
        </p>
        <label>
          Email
          <input type="email" name="email" required defaultValue={signedIn} />
        </label>
        {!signedIn && (
          <label>
            {login ? "Password" : "New password"}
            <input
              name="password"
              type="password"
              minLength={login ? 1 : 14}
              required
              autoComplete={login ? "current-password" : "new-password"}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="accent" disabled={busy}>
          {login ? "Sign in" : "Accept invitation"}
        </button>
        {!signedIn ? (
          <button type="button" onClick={() => mode(!login)}>
            {login ? "New account" : "Already have an account? Sign in"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: location.href })}
          >
            Sign out
          </button>
        )}
      </form>
    </main>
  );
}
type TeamProps = {
  access: Access;
  slug: string;
  company: string;
  platform: boolean;
  members: {
    userId: string;
    role: string;
    active: boolean;
    user: { email: string };
  }[];
  custom: { name: string; permissions: string[] }[];
  invitations: { email: string; role: string; id: string }[];
  events: {
    createdAt: Date;
    target: string;
    action: string;
    actor: { email: string } | null;
  }[];
};
export function WorkspaceBar({
  access: a,
  slug,
  company,
  platform,
  members,
  custom,
  invitations,
  events,
}: TeamProps) {
  const [toolsVisible, toggleTools] = useState(false);
  const [mode, set] = useState(""),
    [link, show] = useState(""),
    [result, tell] = useState(""),
    [busy, wait] = useState(false),
    [selected, pick] = useState("");
  const router = useRouter();
  const names = [...Object.keys(roles), ...custom.map((x) => x.name)].filter(
    (name) =>
      a.master ||
      a.role === "Company Owner" ||
      !["Company Owner", "Company Admin"].includes(name),
  );
  function open(key: string) {
    toggleTools(false);
    set(key);
    tell("");
    show("");
  }
  useEffect(() => {
    if (a.support) {
      const id = setTimeout(
        () => location.reload(),
        Math.max(0, Date.parse(a.support.expires) - Date.now()),
      );
      return () => clearTimeout(id);
    }
  }, [a.support]);
  async function save(action: string, values: Record<string, unknown>) {
    wait(true);
    tell("");
    show("");
    try {
      const r = await send(
        a.master ? "/api/master/" + slug + "/team" : "/api/team/" + slug,
        { action, ...values },
      );
      if (action === "password") {
        await signOut({ callbackUrl: location.href });
        return;
      }
      if (r.link) show(location.origin + r.link);
      else tell("Saved");
      router.refresh();
    } catch (e) {
      tell((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function submit(action: string) {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      save(action, {
        ...Object.fromEntries(fd),
        permissions: fd.getAll("permissions"),
        active: fd.has("active"),
      });
    };
  }
  return (
    <div className="workspacebar">
      <div>
        <Layers3 />
        <strong>{company}</strong>
        <small>{a.role}</small>
        {!a.support && (
          <button
            className="mobileTools"
            aria-label="Workspace actions"
            aria-expanded={toolsVisible}
            aria-controls="company-tools"
            onClick={() => toggleTools(!toolsVisible)}
          >
            <Ellipsis />
          </button>
        )}
      </div>
      <div id="company-tools" data-expanded={toolsVisible || !!a.support}>
        {a.support ? (
          <>
            <b>
              Read-only support · {a.support.reason} · until{" "}
              {new Date(a.support.expires).toLocaleTimeString()}
            </b>
            <button
              onClick={async () => {
                await send("/api/platform", { action: "end" });
                location.href = "/super-admin";
              }}
            >
              End session
            </button>
          </>
        ) : (
          <>
            {platform && !a.master && (
              <a href="/super-admin">
                <ShieldCheck />
                Platform
              </a>
            )}
            {!a.master && <a href={"/user/" + slug}>User panel</a>}
            {allows(a, "team") && (
              <button onClick={() => open("Team")}>
                <Users />
                Team
              </button>
            )}
            {allows(a, "export") && (
              <a
                href={
                  (a.master ? "/api/master/" : "/api/t/") + slug + "/export"
                }
                download={slug + "-catalog.json"}
              >
                Export catalog
              </a>
            )}
            {!a.master && (
              <button title="Account password" onClick={() => open("Password")}>
                <KeyRound />
                Password
              </button>
            )}
          </>
        )}
      </div>
      {mode && (
        <FormDialog title={mode} close={() => open("")}>
          {mode !== "Password" && (
            <div className="pactions">
              {["Team", "Roles", "Workspace log"].map((k) => (
                <button key={k} onClick={() => open(k)}>
                  {k}
                </button>
              ))}
            </div>
          )}
          {result && <p role="status">{result}</p>}
          {link && <LinkDisplay link={link} />}
          {mode === "Team" && (
            <>
              <form onSubmit={submit("invite")}>
                <label>
                  Invite email
                  <input type="email" name="email" required />
                </label>
                <label>
                  Workspace role
                  <select name="role" defaultValue="Viewer">
                    {names.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
                <button disabled={busy} className="accent">
                  Create invitation
                </button>
              </form>
              {invitations.map((v) => (
                <div className="prow" key={v.id}>
                  {v.email} · {v.role}
                  <button
                    disabled={busy}
                    onClick={() => save("revoke", { id: v.id })}
                  >
                    Revoke
                  </button>
                </div>
              ))}
              {members.map((m) =>
                m.userId === a.id ||
                (!a.master && m.role === "Company Owner") ||
                !names.includes(m.role) ? (
                  <div className="prow" key={m.userId}>
                    {m.user.email} · {m.role}
                  </div>
                ) : (
                  <form key={m.userId} onSubmit={submit("member")}>
                    <input type="hidden" name="userId" value={m.userId} />
                    <strong>{m.user.email}</strong>
                    <select name="role" defaultValue={m.role}>
                      {names.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                    <label>
                      <input
                        type="checkbox"
                        name="active"
                        defaultChecked={m.active}
                      />{" "}
                      Active
                    </label>
                    <button disabled={busy}>Save member</button>
                  </form>
                ),
              )}
            </>
          )}
          {mode === "Roles" && (
            <>
              <label>
                Custom role
                <select value={selected} onChange={(e) => pick(e.target.value)}>
                  <option value="">New role</option>
                  {custom.map((r) => (
                    <option key={r.name}>{r.name}</option>
                  ))}
                </select>
              </label>
              <form key={selected} onSubmit={submit("role")}>
                <label>
                  Role name
                  <input required name="name" defaultValue={selected} />
                </label>
                <div className="pfields">
                  {permissions
                    .filter((k) => a.permissions.includes(k))
                    .map((k) => (
                      <label key={k}>
                        <input
                          name="permissions"
                          value={k}
                          type="checkbox"
                          defaultChecked={
                            k === "view" ||
                            custom
                              .find((x) => x.name === selected)
                              ?.permissions.includes(k)
                          }
                        />{" "}
                        {k}
                      </label>
                    ))}
                </div>
                <button disabled={busy}>Save role</button>
              </form>
            </>
          )}
          {mode === "Workspace log" &&
            events.map((v, i) => (
              <div key={i} className="prow">
                <div>
                  {v.action} · {v.target}
                  <small>
                    {v.actor?.email} · {new Date(v.createdAt).toLocaleString()}
                  </small>
                </div>
              </div>
            ))}
          {mode === "Password" && (
            <form onSubmit={submit("password")}>
              <label>
                Current password
                <input
                  type="password"
                  name="current"
                  autoComplete="current-password"
                  required
                />
              </label>
              <label>
                New password · 14 characters minimum
                <input
                  type="password"
                  name="password"
                  autoComplete="new-password"
                  required
                  minLength={14}
                />
              </label>
              <button disabled={busy}>Update password and sign out</button>
            </form>
          )}
        </FormDialog>
      )}
    </div>
  );
}
