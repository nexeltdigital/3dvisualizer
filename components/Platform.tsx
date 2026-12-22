"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Bell,
  Settings,
  Layers,
  CreditCard,
  Package,
  Image as SceneIcon,
  ChartColumn,
  Activity,
  UserRound,
  ChevronDown,
  Boxes,
  Layers3,
  LayoutGrid,
  Building2,
  Users,
  History,
  LogOut,
  ChevronRight,
  Plus,
  Search,
  Download,
  PanelLeft,
  ArrowUpRight,
  KeyRound,
} from "lucide-react";
import { FormDialog, send, LinkDisplay } from "./WorkspaceForms";
import { PlanPanel } from "./Center";
import { Picker, pathFor } from "./CustomerPicker";
import type { systemData } from "@/lib/controls";
import { Insights, Directory, exportRows } from "./Insights";
export type Company = {
  id: string;
  owner: string;
  state: string;
  plan: string;
  expires: string;
  published: number;
  enquiries: number;
  shares: number;
  attempts: number;
  last: string;
  paid: { date: string; amount: number }[];
  items: { name: string; sku: string; published: boolean }[];
  scenes: { id: string; name: string; published: boolean }[];
  people: { role: string; email: string; active: boolean }[];
  slug: string;
  name: string;
  profile: Record<string, string>;
  status: string;
  created: string;
  deleteAfter: string;
  products: number;
  rooms: number;
  members: number;
  bytes: number;
};
type Entry = {
  id: string;
  who: string;
  company: string;
  action: string;
  detail: string;
  date: string;
};
type User = { email: string; platformRole: string | null };
const display = (value: string) => value.replaceAll("_", " ").toLowerCase();
const bytes = (n: number) =>
  n < 1024
    ? n + " B"
    : n < 1048576
      ? (n / 1024).toFixed(1) + " KB"
      : (n / 1048576).toFixed(1) + " MB";
export function Platform({
  system,
  user,
  users,
  companies,
  events,
}: {
  system: Awaited<ReturnType<typeof systemData>>;
  user: User;
  users: User[];
  companies: Company[];
  events: Entry[];
}) {
  const superuser = user.platformRole === "SUPER_ADMIN",
    support = user.platformRole !== "FINANCE_ADMIN";
  const [tab, open] = useState("Dashboard"),
    [compact, collapse] = useState(false),
    [q, search] = useState(""),
    [status, filter] = useState(""),
    [page, turn] = useState(0);
  const [chosen, pick] = useState<Company>(),
    [mode, dialog] = useState(""),
    [message, tell] = useState(""),
    [link, share] = useState(""),
    [busy, wait] = useState(false);
  const router = useRouter();
  const [order, sort] = useState("Recent"),
    [planName, byPlan] = useState(""),
    [profile, showProfile] = useState(false),
    [picked, select] = useState<string[]>([]);
  const choices = companies
    .filter((x) => x.status === "ACTIVE")
    .map((x) => ({
      ...x,
      logo: x.profile.logo,
      search: [x.owner, x.profile.email, x.profile.website].join(" "),
    }));
  const rows = companies
    .filter(
      (c) =>
        (!status || c.status === status || c.state === status) &&
        (!planName || c.plan === planName) &&
        [c.name, c.id, c.slug, c.owner, c.profile.website, c.profile.email]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase().trim()),
    )
    .sort((a, b) =>
      order === "Name"
        ? a.name.localeCompare(b.name)
        : order === "Storage"
          ? b.bytes - a.bytes
          : order === "Expiry"
            ? (a.expires || "z").localeCompare(b.expires || "z")
            : 0,
    );
  const active = companies.filter((c) => c.status === "ACTIVE").length;
  const totals = (k: "products" | "rooms" | "members" | "bytes") =>
    companies.reduce((n, c) => n + c[k], 0);
  const tabs = [
    ["Dashboard", LayoutGrid],
    ["Companies", Building2],
    ["Notifications", Bell],
    ["Workspace usage", Boxes],
    ...(superuser
      ? ([
          ["Customer users", UserRound],
          ["All products", Package],
          ["All room scenes", SceneIcon],
          ["Subscription plans", CreditCard],
          ["Subscriptions", Layers],
          ["Reports", ChartColumn],
          ["Global settings", Settings],
          ["System health", Activity],
          ["Platform users", Users],
          ["Audit logs", History],
        ] as const)
      : []),
  ] as const;
  async function bulkStatus(status: string) {
    const reason = prompt(
      "Reason for changing access for " + picked.length + " selected companies",
    );
    if (!reason || !confirm(status + " · " + picked.join(", ") + "?")) return;
    wait(true);
    try {
      await send("/api/platform", {
        action: "bulkStatus",
        slugs: picked,
        status,
        reason,
      });
      select([]);
      tell("Company access updated");
      router.refresh();
    } catch (e) {
      tell((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function navigate(v: string) {
    open(v);
    turn(0);
    search("");
    filter("");
    tell("");
    byPlan("");
    select([]);
    showProfile(false);
  }
  function edit(action: string, row?: Company) {
    pick(row);
    dialog(action);
    tell("");
    share("");
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (
      ["status", "support", "platformRole", "owner"].includes(mode) &&
      !confirm(
        "Confirm " + mode + " for " + (chosen?.name || "this account") + "?",
      )
    )
      return;
    wait(true);
    tell("");
    const {
      name,
      slug,
      owner,
      reason,
      status,
      deleteAfter,
      role,
      account,
      ...profile
    } = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const result = await send("/api/platform", {
        action: mode,
        slug: chosen?.slug || slug,
        name,
        profile,
        owner,
        reason,
        status,
        deleteAfter,
        role: role || null,
        email: account,
      });
      router.refresh();
      if (result.link) {
        share(location.origin + result.link);
        dialog("invited");
      } else if (mode === "support")
        location.assign("/app/" + chosen!.slug + "/dashboard");
      else {
        dialog("");
        tell("Changes saved");
      }
    } catch (err) {
      tell((err as Error).message);
    } finally {
      wait(false);
    }
  }
  const labels: Record<string, string> = {
    create: "Create company",
    edit: "Company profile",
    status: "Manage access",
    support: "Start support session",
    owner: "Invite company owner",
    invited: "Invitation ready",
    platformRole: "Manage platform access",
  };
  const overview = tab === "Dashboard",
    usage = tab === "Workspace usage";
  return (
    <main className={"platform " + (compact ? "mini" : "")}>
      <aside>
        <div className="platformname">
          <Layers3 />
          <b>{system.global.name}</b>
          <span>Platform</span>
        </div>
        <nav>
          {Object.entries({
            Overview: ["Dashboard", "Notifications"],
            Customers: ["Companies", "Customer users", "Workspace usage"],
            Visualizer: ["All products", "All room scenes"],
            Commercial: ["Subscription plans", "Subscriptions", "Reports"],
            Administration: [
              "Platform users",
              "Audit logs",
              "Global settings",
              "System health",
            ],
          })
            .filter(([, items]) =>
              items.some((t) => tabs.some(([k]) => k === t)),
            )
            .map(([group, items]) => (
              <details open key={group}>
                <summary>{group}</summary>
                {tabs
                  .filter(([name]) => items.includes(name))
                  .map(([name, Icon]) => (
                    <button
                      title={name}
                      key={name}
                      className={tab === name ? "current" : ""}
                      onClick={() => navigate(name)}
                    >
                      <Icon />
                      <span>{name}</span>
                    </button>
                  ))}
              </details>
            ))}
        </nav>
        <div className="lower">
          {superuser && (
            <a href="/super-admin/3d-scenes" title="3D studios">
              <Layers3 />
              <span>3D studios</span>
            </a>
          )}
          <a href="/company/login">
            <ArrowUpRight />
            <span>Company Admin</span>
          </a>
          <button
            onClick={() => signOut({ redirectTo: "/super-admin/login" })}
            title="Sign out"
          >
            <LogOut />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
      <article>
        <header>
          <div>
            <button
              title="Toggle navigation"
              onClick={() => collapse(!compact)}
            >
              <PanelLeft />
            </button>
            <span>Platform</span>
            <ChevronRight />
            {tab}
          </div>
          {superuser && <Picker options={choices} />}
          <div className="identity">
            <button
              title="Global search"
              onClick={() => {
                navigate("Companies");
                setTimeout(
                  () =>
                    document
                      .querySelector<HTMLInputElement>(".psearch input")
                      ?.focus(),
                  50,
                );
              }}
            >
              <Search />
            </button>
            <button
              title="Open notifications"
              onClick={() => navigate("Notifications")}
            >
              <Bell />
            </button>
            <button title="Profile" onClick={() => showProfile(!profile)}>
              <ChevronDown />
            </button>
            {profile && (
              <div className="profileMenu">
                <strong>{user.email}</strong>
                <small>{display(user.platformRole!)}</small>
                <a href="/login">User panel</a>
                <button
                  onClick={() => signOut({ redirectTo: "/super-admin/login" })}
                >
                  Sign out
                </button>
              </div>
            )}
            <b>{user.email[0].toUpperCase()}</b>
            <div>
              {user.email}
              <small>{display(user.platformRole!)}</small>
            </div>
          </div>
        </header>
        <section>
          <div className="pbar">
            <div>
              <h1>{overview ? "Platform overview" : tab}</h1>
              <p>
                {overview
                  ? "Company access and resource usage across workspaces."
                  : usage
                    ? "Current records and uploaded file storage by company."
                    : tab === "Audit logs"
                      ? "Latest 100 platform events."
                      : tab === "Companies"
                        ? "Manage company profiles and workspace access."
                        : tab === "Platform users"
                          ? "Platform roles are separate from workspace membership."
                          : ""}
              </p>
            </div>
            {superuser && (overview || tab === "Companies") && (
              <button className="accent" onClick={() => edit("create")}>
                <Plus />
                Create company
              </button>
            )}
            {tab === "Platform users" && (
              <button className="accent" onClick={() => edit("platformRole")}>
                <KeyRound />
                Manage access
              </button>
            )}
          </div>
          {message && !mode && <p role="status">{message}</p>}
          {overview && (
            <div className="metrics">
              {(
                [
                  ["Companies", companies.length, Building2],
                  ["Active", active, LayoutGrid],
                  [
                    "Suspended",
                    companies.filter((x) => x.status === "SUSPENDED").length,
                    KeyRound,
                  ],
                  ["Active memberships", totals("members"), Users],
                ] as const
              ).map(([label, n, Icon]) => (
                <div key={label}>
                  <i>
                    <Icon />
                  </i>
                  <small>{label}</small>
                  <strong>{n}</strong>
                </div>
              ))}
            </div>
          )}
          {overview && (
            <Insights
              companies={companies}
              finance={superuser || user.platformRole === "FINANCE_ADMIN"}
            />
          )}
          {tab === "Subscription plans" || tab === "Global settings" ? (
            <PlanPanel
              key={tab}
              {...system}
              settings={tab === "Global settings"}
            />
          ) : [
              "Customer users",
              "All products",
              "All room scenes",
              "Subscriptions",
              "Reports",
              "Notifications",
              "System health",
            ].includes(tab) ? (
            <Directory
              key={tab}
              tab={tab}
              companies={companies}
              manage={superuser}
            />
          ) : tab === "Audit logs" ? (
            <div className="panel">
              <div className="pactions">
                <input
                  className="field"
                  placeholder="Filter audit events"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                />
                <button
                  onClick={() =>
                    exportRows(
                      "audit",
                      events.filter((e) =>
                        JSON.stringify(e)
                          .toLowerCase()
                          .includes(q.toLowerCase()),
                      ),
                    )
                  }
                >
                  Export CSV
                </button>
              </div>
              {events
                .filter((e) =>
                  JSON.stringify(e).toLowerCase().includes(q.toLowerCase()),
                )
                .map((e) => (
                  <div className="prow" key={e.id}>
                    <div>
                      <strong>{e.action}</strong> · {e.detail}
                      <small>
                        {e.who} {e.company} · {e.id}
                      </small>
                    </div>
                    <small>{new Date(e.date).toLocaleString()}</small>
                  </div>
                ))}
            </div>
          ) : tab === "Platform users" ? (
            <div className="panel">
              {users.map((u) => (
                <div className="prow" key={u.email}>
                  <strong>{u.email}</strong>
                  <span className="badge">{display(u.platformRole!)}</span>
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="panel">
                <div className="pbar">
                  <h2>
                    {overview ? "Recent companies" : rows.length + " companies"}
                  </h2>
                  {overview ? (
                    <button onClick={() => navigate("Companies")}>
                      View all <ChevronRight />
                    </button>
                  ) : (
                    <div className="pactions">
                      <label className="psearch">
                        <Search />
                        <input
                          type="search"
                          placeholder="Search companies"
                          value={q}
                          onChange={(e) => {
                            search(e.target.value);
                            turn(0);
                          }}
                        />
                      </label>
                      <select
                        value={status}
                        onChange={(e) => {
                          filter(e.target.value);
                          turn(0);
                        }}
                      >
                        <option value="">Any status</option>
                        {[
                          "ACTIVE",
                          "SUSPENDED",
                          "ARCHIVED",
                          "Trial",
                          "Expired",
                          "Cancelled",
                          "Grace",
                        ].map((s) => (
                          <option key={s} value={s}>
                            {display(s)}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Sort by"
                        value={order}
                        onChange={(e) => sort(e.target.value)}
                      >
                        {["Recent", "Name", "Storage", "Expiry"].map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                      <select
                        aria-label="Filter plan"
                        value={planName}
                        onChange={(e) => {
                          byPlan(e.target.value);
                          turn(0);
                        }}
                      >
                        <option value="">All plans</option>
                        {Array.from(
                          new Set(companies.map((x) => x.plan).filter(Boolean)),
                        ).map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                      {superuser && (
                        <button
                          onClick={() =>
                            exportRows(
                              "companies",
                              rows.map(
                                ({
                                  name,
                                  slug,
                                  id,
                                  owner,
                                  plan,
                                  state,
                                  status,
                                  expires,
                                  products,
                                  rooms,
                                  bytes,
                                }) => ({
                                  name,
                                  slug,
                                  id,
                                  owner,
                                  plan,
                                  state,
                                  status,
                                  expires,
                                  products,
                                  rooms,
                                  bytes,
                                }),
                              ),
                            )
                          }
                        >
                          <Download />
                          CSV
                        </button>
                      )}
                    </div>
                  )}
                </div>
                {superuser && !overview && picked.length > 0 && (
                  <div className="pactions">
                    <span>{picked.length} selected</span>
                    <button
                      disabled={busy}
                      onClick={() => bulkStatus("SUSPENDED")}
                    >
                      Suspend selected
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => bulkStatus("ACTIVE")}
                    >
                      Activate selected
                    </button>
                    <button onClick={() => select([])}>Clear</button>
                  </div>
                )}
                <div className="ptable">
                  <table>
                    <thead>
                      <tr>
                        {superuser && !overview && <th>Select</th>}
                        <th>Company</th>
                        <th>Status</th>
                        <th>Plan / expiry</th>
                        <th>Members</th>
                        <th>Products</th>
                        <th>Rooms</th>
                        <th>Storage</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {rows
                        .slice(page * 12, page * 12 + (overview ? 5 : 12))
                        .map((c) => (
                          <tr key={c.slug}>
                            {superuser && !overview && (
                              <td>
                                <input
                                  aria-label={"Select " + c.name}
                                  type="checkbox"
                                  checked={picked.includes(c.slug)}
                                  onChange={(e) =>
                                    select(
                                      e.target.checked
                                        ? [...picked, c.slug]
                                        : picked.filter((x) => x !== c.slug),
                                    )
                                  }
                                />
                              </td>
                            )}
                            <td>
                              <div className="company">
                                {c.profile.logo ? (
                                  <img
                                    src={c.profile.logo}
                                    alt=""
                                    referrerPolicy="no-referrer"
                                    width="32"
                                  />
                                ) : (
                                  <b>{c.name.slice(0, 2).toUpperCase()}</b>
                                )}
                                <div>
                                  {superuser && c.status === "ACTIVE" ? (
                                    <a
                                      className="companyLink"
                                      href={pathFor(c.slug)}
                                    >
                                      {c.name}
                                    </a>
                                  ) : (
                                    <strong>{c.name}</strong>
                                  )}
                                  {!overview && (
                                    <>
                                      <small>{c.id}</small>
                                      <small>
                                        {c.owner || c.profile.email}
                                      </small>
                                      <small>
                                        {c.profile.phone} {c.profile.website}
                                      </small>
                                      <small>
                                        Created {c.created.slice(0, 10)} · Last
                                        change {c.last.slice(0, 10) || "—"}
                                      </small>
                                    </>
                                  )}
                                  <small>/v/{c.slug}</small>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className={"badge " + c.status}>
                                {display(c.status)}
                              </span>
                              {c.deleteAfter && (
                                <small>
                                  Review {c.deleteAfter.slice(0, 10)}
                                </small>
                              )}
                            </td>
                            <td>
                              {c.plan || "No plan"}
                              <small>
                                {c.state} {c.expires}
                              </small>
                            </td>
                            <td>{c.members}</td>
                            <td>{c.products}</td>
                            <td>{c.rooms}</td>
                            <td>{bytes(c.bytes)}</td>
                            <td>
                              {superuser && c.status === "ACTIVE" && (
                                <a href={pathFor(c.slug)}>Open workspace</a>
                              )}{" "}
                              <button onClick={() => edit("details", c)}>
                                Manage <ChevronRight />
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
                {!rows.length && <p>No matching companies</p>}
                {!overview && (
                  <div className="pbar">
                    <button disabled={!page} onClick={() => turn(page - 1)}>
                      Previous
                    </button>
                    <small>Page {page + 1}</small>
                    <button
                      disabled={(page + 1) * 12 >= rows.length}
                      onClick={() => turn(page + 1)}
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
              {overview && (
                <div className="summary">
                  <div className="panel">
                    <h2>Catalog footprint</h2>
                    {(["products", "rooms", "bytes"] as const).map((k) => (
                      <div className="prow" key={k}>
                        <span>
                          {k === "products"
                            ? "Products"
                            : k === "rooms"
                              ? "Room scenes"
                              : "Uploaded storage"}
                        </span>
                        <strong>
                          {k === "bytes" ? bytes(totals(k)) : totals(k)}
                        </strong>
                      </div>
                    ))}
                  </div>
                  {superuser && (
                    <div className="panel">
                      <h2>Latest activity</h2>
                      {events.slice(0, 3).map((e) => (
                        <div className="prow" key={e.id}>
                          <div>
                            {e.action}
                            <small>{e.company || e.who}</small>
                          </div>
                          <small>{new Date(e.date).toLocaleDateString()}</small>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </article>
      {mode && (
        <FormDialog
          title={labels[mode] || chosen!.name}
          close={() => dialog("")}
        >
          {mode === "details" && chosen ? (
            <>
              <div className="prow">
                <strong>{chosen.slug}</strong>
                <span className={"badge " + chosen.status}>
                  {chosen.status}
                </span>
              </div>
              {Object.entries(chosen.profile)
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div className="prow" key={k}>
                    <small>{k}</small>
                    {v}
                  </div>
                ))}
              <div className="pactions">
                {chosen.status === "ACTIVE" && (
                  <a href={"/v/" + chosen.slug} target="_blank">
                    View visualizer ↗
                  </a>
                )}
                {superuser && (
                  <>
                    <button onClick={() => edit("edit", chosen)}>
                      Edit profile
                    </button>
                    <button onClick={() => edit("status", chosen)}>
                      Manage access
                    </button>
                    {chosen.status === "ACTIVE" && (
                      <button onClick={() => edit("owner", chosen)}>
                        Invite owner
                      </button>
                    )}
                  </>
                )}
                {support && chosen.status === "ACTIVE" && (
                  <button onClick={() => edit("support", chosen)}>
                    Support session
                  </button>
                )}
              </div>
            </>
          ) : link ? (
            <>
              <LinkDisplay link={link} />
              <a
                href={pathFor(
                  new URL(link).pathname.split("/").at(-1)!,
                  "Subscription",
                )}
              >
                Continue setup · Assign a plan
              </a>
            </>
          ) : (
            <form onSubmit={submit}>
              {["create", "edit"].includes(mode) && (
                <div className="pfields">
                  <label>
                    Company name
                    <input name="name" required defaultValue={chosen?.name} />
                  </label>
                  <label>
                    Company slug
                    <input
                      name="slug"
                      required
                      pattern="[a-z0-9]+(\-[a-z0-9]+)*"
                      disabled={!!chosen}
                      defaultValue={chosen?.slug}
                    />
                  </label>
                  {Object.entries({
                    industry: "Industry",
                    contact: "Contact person",
                    email: "Contact email",
                    phone: "Phone",
                    country: "Country",
                    address: "Address",
                    website: "Website URL",
                    logo: "Logo HTTPS URL",
                    gstin: "GSTIN",
                    billing: "Billing information",
                  }).map(([k, label]) => (
                    <label key={k}>
                      {label}
                      <input name={k} defaultValue={chosen?.profile[k]} />
                    </label>
                  ))}
                </div>
              )}
              {["create", "owner"].includes(mode) && (
                <label>
                  Owner email
                  <input required name="owner" type="email" />
                </label>
              )}
              {mode === "support" && (
                <>
                  <p>
                    A read-only support session lasts 15 minutes. Your identity
                    and reason are recorded.
                  </p>
                  <label>
                    Reason for access
                    <textarea name="reason" required minLength={10} />
                  </label>
                </>
              )}
              {mode === "status" && (
                <>
                  <label>
                    Account status
                    <select name="status" defaultValue={chosen?.status}>
                      <option>ACTIVE</option>
                      <option>SUSPENDED</option>
                      <option>ARCHIVED</option>
                    </select>
                  </label>
                  <label>
                    Reason
                    <input name="reason" required minLength={5} />
                  </label>
                  <label>
                    Deletion review date for archived accounts
                    <input
                      name="deleteAfter"
                      type="date"
                      defaultValue={chosen?.deleteAfter.slice(0, 10)}
                    />
                  </label>
                  <p>
                    Scheduling flags the company for manual review. All records
                    are retained.
                  </p>
                </>
              )}
              {mode === "platformRole" && (
                <>
                  <label>
                    Existing user email
                    <input type="email" name="account" required />
                  </label>
                  <label>
                    Platform role
                    <select name="role">
                      <option value="">Remove access</option>
                      <option>SUPPORT_ADMIN</option>
                      <option>FINANCE_ADMIN</option>
                      <option>SUPER_ADMIN</option>
                    </select>
                  </label>
                </>
              )}
              {message && <p role="alert">{message}</p>}
              <button disabled={busy} className="accent">
                {busy ? "Saving…" : labels[mode]}
              </button>
            </form>
          )}
        </FormDialog>
      )}
    </main>
  );
}
