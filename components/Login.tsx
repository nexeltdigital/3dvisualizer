"use client";
import { signIn, signOut } from "next-auth/react";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Eye,
  EyeOff,
  Layers3,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import "@/app/entry.css";

const portals = {
  user: {
    title: "User",
    href: "/login",
    icon: UserRound,
    heading: "Welcome back",
    intro: "Explore rooms and try materials in your space.",
  },
  company: {
    title: "Company Admin",
    href: "/company/login",
    icon: Building2,
    heading: "Company workspace",
    intro: "Manage your materials, room scenes and team.",
  },
  platform: {
    title: "Super Admin",
    href: "/super-admin/login",
    icon: ShieldCheck,
    heading: "Platform access",
    intro: "Manage companies, subscriptions and platform settings.",
  },
};
type Mode = keyof typeof portals;
const galleries = {
  user: [
    ["Siena Loft", "loft"],
    ["Atelier Blanc", "scene-3-hd"],
    ["Paris Balcony", "scene-8-hd"],
  ],
  company: [
    ["Library Study", "scene-5-hd"],
    ["Forest Kitchen", "scene-12-hd"],
    ["Walnut Suite", "scene-10-hd"],
  ],
};
export function AccountExit({ mode }: { mode: Mode }) {
  return (
    <button onClick={() => signOut({ redirectTo: portals[mode].href })}>
      Sign out
    </button>
  );
}
export function Login({ mode = "company" }: { mode?: Mode }) {
  const [error, tell] = useState(""),
    [busy, wait] = useState(false),
    [visible, show] = useState(false),
    [index, move] = useState(0);
  const current = portals[mode],
    photos = mode === "platform" ? null : galleries[mode];
  return (
    <main className={"entry " + mode + "Entry"}>
      {photos && (
        <section
          aria-label="Room showcase"
          className="entryPhoto"
          style={{
            backgroundImage: "url(/rooms/" + photos[index][1] + ".webp)",
          }}
        >
          <div>
            <div aria-live="polite">
              <span>
                Featured room &nbsp; / &nbsp; 0{index + 1} of 0{photos.length}
              </span>
              <h2>{photos[index][0]}</h2>
            </div>
            <button
              aria-label="Previous room"
              onClick={() => move((index + photos.length - 1) % photos.length)}
            >
              <ArrowLeft />
            </button>
            <button
              aria-label="Next room"
              onClick={() => move((index + 1) % photos.length)}
            >
              <ArrowRight />
            </button>
          </div>
        </section>
      )}
      <section className="entryBody">
        <a className="entryLogo" href="/">
          <Layers3 />
          Forma
        </a>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const values = Object.fromEntries(new FormData(e.currentTarget));
            wait(true);
            tell("");
            try {
              const res = await signIn("credentials", {
                redirect: false,
                ...values,
              });
              if (res?.ok && !res.error) {
                location.reload();
                return;
              }
              tell("Check your email and password or try again later.");
            } catch {
              tell("Unable to connect. Please try again.");
            }
            wait(false);
          }}
        >
          <div className="entryKind">
            <current.icon />
            {current.title}
          </div>
          <h1>{current.heading}</h1>
          <p>{current.intro}</p>
          <label htmlFor="login-email">Email</label>
          <div className="entryField">
            <Mail />
            <input
              id="login-email"
              placeholder="name@company.com"
              type="email"
              name="email"
              autoComplete="username"
              required
            />
          </div>
          <label htmlFor="login-password">Password</label>
          <div className="entryField">
            <LockKeyhole />
            <input
              id="login-password"
              type={visible ? "text" : "password"}
              name="password"
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              aria-label={visible ? "Hide characters" : "Show characters"}
              onClick={() => show(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          <button className="entrySubmit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
            <ArrowRight />
          </button>
          {mode === "user" ? (
            <a className="guestLink" href="/visualizer">
              Explore as a guest <ArrowUpRight />
            </a>
          ) : (
            <small>
              <LockKeyhole />
              Restricted to authorized{" "}
              {mode === "company" ? "team members" : "platform staff"}
            </small>
          )}
        </form>
        <nav aria-label="Other portals">
          {Object.values(portals)
            .filter((p) => p !== current)
            .map((p) => (
              <a key={p.title} href={p.href}>
                <p.icon />
                {p.title}
              </a>
            ))}
        </nav>
      </section>
    </main>
  );
}
