"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { FormDialog, send } from "./WorkspaceForms";
import {
  features,
  keys,
  meters,
  resources,
  stages,
  type Plan,
  type Global,
  type Rules,
  type Feature,
  month,
} from "@/lib/offers";
import type { CenterData } from "@/lib/controls";
import type { Catalog } from "@/lib/types";
export const centerPages = [
  "Company profile",
  "Room library",
  "Custom domains",
  ...stages,
];
const today = () => new Date().toISOString().slice(0, 10);
function values(fd: FormData) {
  return Object.fromEntries(fd);
}
function limits(fd: FormData) {
  return Object.fromEntries(
    meters.filter((k) => fd.get(k) !== "").map((k) => [k, Number(fd.get(k))]),
  );
}
function flags(fd: FormData) {
  return Object.fromEntries(keys.map((k) => [k, fd.has("flag-" + k)]));
}
export function Controls({
  action,
  slug,
  children,
  make,
  label,
  after,
  path,
  planKey,
}: {
  action: string;
  slug: string;
  children?: ReactNode;
  make: (fd: FormData) => unknown;
  label: string;
  after?: () => void;
  path?: string;
  planKey?: string;
}) {
  const router = useRouter(),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      fd = new FormData(form);
    if (!confirm(label + " · " + slug + "?")) return;
    wait(true);
    say("");
    try {
      const value = make(fd);
      const r = await send(
        path || "/api/master/" + slug + "/control",
        path
          ? { action, slug, ...(value as object) }
          : { action, key: planKey, value, reason: fd.get("reason") },
      );
      say(
        r.count !== undefined
          ? "Revoked sessions for " + r.count + " identities"
          : "Changes saved",
      );
      if (action === "receipt") form.reset();
      router.refresh();
      after?.();
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <form className="controlForm" onSubmit={submit}>
      {children}
      {!path && (
        <label>
          Reason for change
          <input
            name="reason"
            minLength={5}
            maxLength={300}
            required
            placeholder="Describe the change"
          />
        </label>
      )}
      <div className="pactions">
        <button disabled={busy} className="accent">
          {busy ? "Saving…" : label}
        </button>
        {msg && <span role="status">{msg}</span>}
      </div>
    </form>
  );
}
function FeatureFields({ initial }: { initial: Rules["flags"] }) {
  return (
    <div className="fields">
      {keys.map((k) => (
        <label className="tick" key={k}>
          <input
            type="checkbox"
            name={"flag-" + k}
            defaultChecked={initial[k] !== false}
          />
          {features[k]}
        </label>
      ))}
    </div>
  );
}
export function PlanPanel({
  plans,
  global,
  settings,
}: {
  plans: Plan[];
  global: Global;
  settings: boolean;
}) {
  const [editing, set] = useState<{ plan?: Plan; copy?: boolean }>(),
    p = editing?.plan;
  if (settings)
    return (
      <div className="panel">
        <Controls
          action="global"
          slug="platform"
          label="Save global settings"
          make={(fd) => ({
            name: fd.get("name"),
            maintenance: fd.has("maintenance"),
            flags: flags(fd),
          })}
        >
          <label>
            Platform name
            <input name="name" required defaultValue={global.name} />
          </label>
          <label className="tick">
            <input
              type="checkbox"
              name="maintenance"
              defaultChecked={global.maintenance}
            />
            Maintenance across all public studios and customer admin pages
          </label>
          <h2>Global feature availability</h2>
          <p>
            Turning a feature off here blocks it across every plan and override.
          </p>
          <FeatureFields initial={global.flags} />
        </Controls>
      </div>
    );
  return (
    <div className="panel">
      <div className="pbar">
        <h2>Plan versions</h2>
        <button className="accent" onClick={() => set({})}>
          Create plan
        </button>
      </div>
      <p>
        Publishing a revision leaves existing agreements on their assigned
        version. Prices are in INR.
      </p>
      {!plans.length && (
        <p>No plans yet. Existing customers retain their current access.</p>
      )}
      {plans.map((r) => (
        <div key={r.key} className="prow">
          <div>
            <strong>
              {r.name} · v{r.version}
            </strong>
            <small>
              ₹{r.monthly} monthly · {r.trial} trial days{" "}
              {r.archived ? "· Archived" : ""}
            </small>
          </div>
          <div className="pactions">
            <button onClick={() => set({ plan: r })}>New revision</button>
            <button onClick={() => set({ plan: r, copy: true })}>
              Duplicate
            </button>
            {!r.archived && (
              <button onClick={() => set({ plan: r, copy: false })}>
                Archive
              </button>
            )}
          </div>
        </div>
      ))}
      {editing && (
        <FormDialog
          title={
            editing.copy === false
              ? "Archive " + p?.name
              : p
                ? "Plan revision"
                : "New plan"
          }
          close={() => set(undefined)}
        >
          {editing.copy === false ? (
            <Controls
              slug="platform"
              action="archivePlan"
              label="Archive version"
              planKey={p?.key}
              make={() => ({})}
              after={() => set(undefined)}
            />
          ) : (
            <Controls
              slug="platform"
              action="plan"
              planKey={editing.copy ? undefined : p?.key}
              label="Publish version"
              after={() => set(undefined)}
              make={(fd) => ({
                ...values(fd),
                ...Object.fromEntries(
                  [
                    "monthly",
                    "quarterly",
                    "annual",
                    "setup",
                    "trial",
                    "gst",
                  ].map((k) => [k, Number(fd.get(k))]),
                ),
                flags: flags(fd),
                limits: limits(fd),
                watermark: fd.has("watermark"),
              })}
            >
              <label>
                Plan name
                <input
                  name="name"
                  defaultValue={editing.copy ? p?.name + " copy" : p?.name}
                  required
                />
              </label>
              <div className="fields">
                {(
                  [
                    "monthly",
                    "quarterly",
                    "annual",
                    "setup",
                    "trial",
                    "gst",
                  ] as const
                ).map((k) => (
                  <label key={k}>
                    {k === "trial"
                      ? "Trial days"
                      : k === "gst"
                        ? "GST (%)"
                        : k + " (₹)"}
                    <input
                      name={k}
                      required
                      type="number"
                      min={0}
                      step={k === "trial" ? 1 : 0.01}
                      defaultValue={p?.[k] ?? 0}
                    />
                  </label>
                ))}
              </div>
              <h3>Limits · blank means unlimited</h3>
              <div className="fields">
                {meters.map((k) => (
                  <label key={k}>
                    {resources[k]}
                    <input
                      name={k}
                      type="number"
                      min={0}
                      defaultValue={p?.limits[k]}
                    />
                  </label>
                ))}
              </div>
              <label className="tick">
                <input
                  name="watermark"
                  type="checkbox"
                  defaultChecked={p?.watermark}
                />
                Require export watermark
              </label>
              <FeatureFields initial={p?.flags || {}} />
            </Controls>
          )}
        </FormDialog>
      )}
    </div>
  );
}
export function Center({
  page,
  slug,
  info,
}: {
  page: string;
  slug: string;
  info: CenterData;
  catalog: Catalog;
}) {
  const { policy: p, usage: u, plans } = info,
    { rules: r, agreement: a } = p;
  const [override, set] = useState(r.flags),
    [selected, choose] = useState(a?.plan || ""),
    [query, search] = useState("");
  const plan = plans.find((x) => x.key === selected);
  function all(v?: boolean) {
    set(v === undefined ? {} : Object.fromEntries(keys.map((k) => [k, v])));
  }
  if (page === "Custom domains")
    return (
      <>
        <Controls
          action="domains"
          slug={slug}
          label="Register domain"
          make={(fd) => ({ host: fd.get("host"), mode: "add" })}
        >
          <label>
            Domain name
            <input name="host" required placeholder="studio.example.com" />
          </label>
          <p>
            Verify ownership with a DNS TXT record. Routing and HTTPS must be
            configured separately by the hosting operator.
          </p>
        </Controls>
        {info.domains.map((d) => (
          <Controls
            key={d.host}
            action="domains"
            slug={slug}
            label="Apply domain action"
            make={(fd) => ({ host: d.host, mode: fd.get("mode") })}
          >
            <h3>{d.host}</h3>
            <p>
              {d.verifiedAt
                ? "TXT verified on " + d.verifiedAt
                : "Awaiting verification"}
            </p>
            <code>
              _forma.{d.host} TXT {d.token}
            </code>
            <select name="mode">
              <option value="verify">Check TXT record</option>
              <option value="remove">Remove registration</option>
            </select>
          </Controls>
        ))}
      </>
    );
  if (page === "Room library")
    return (
      <Controls
        action="copy"
        slug={slug}
        path={"/api/master/" + slug + "/copy"}
        label="Add draft room"
        make={(fd) => ({
          id: fd.get("id"),
          source: "samples",
          library: true,
          kind: "room",
          licensed: fd.has("licensed"),
        })}
      >
        <label>
          Bundled scene
          <select name="id">
            {info.samples.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <label className="tick">
          <input type="checkbox" name="licensed" required />I have permission to
          use this scene in this workspace.
        </label>
      </Controls>
    );
  if (page === "Company profile")
    return (
      <Controls
        action="edit"
        slug={slug}
        path="/api/platform"
        label="Save company profile"
        make={(fd) => {
          const { name, ...profile } = values(fd);
          return { name, profile };
        }}
      >
        <div className="fields">
          <label>
            Company name
            <input name="name" required defaultValue={info.company} />
          </label>
          {[
            "contact",
            "email",
            "phone",
            "industry",
            "country",
            "website",
            "address",
            "logo",
            "billing",
            "gstin",
          ].map((k) => (
            <label key={k}>
              {k}
              <input name={k} defaultValue={info.profile[k]} />
            </label>
          ))}
        </div>
      </Controls>
    );
  if (page === "Subscription")
    return (
      <Controls
        slug={slug}
        action="subscription"
        label="Save subscription"
        make={(fd) => ({
          ...values(fd),
          cancel: fd.has("cancel"),
          price: fd.get("price") === "" ? undefined : Number(fd.get("price")),
          grace: Number(fd.get("grace")),
          discount: Number(fd.get("discount")),
        })}
      >
        <p>
          Current access · <strong>{p.state}</strong> {p.plan?.name}{" "}
          {a?.expires && "through " + a.expires}
        </p>
        <div className="fields">
          <label>
            Plan version
            <select
              name="plan"
              required
              value={selected}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">Choose a version</option>
              {plans
                .filter((x) => !x.archived || x.key === a?.plan)
                .map((x) => (
                  <option key={x.key} value={x.key}>
                    {x.name} v{x.version} · ₹{x.monthly}/month
                  </option>
                ))}
            </select>
          </label>
          <label>
            Subscription status
            <select name="status" defaultValue={a?.status}>
              {["Trial", "Active", "Suspended", "Cancelled"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Valid through (UTC)
            <input
              key={selected}
              type="date"
              name="expires"
              required
              defaultValue={
                selected === a?.plan
                  ? a?.expires
                  : new Date(
                      Date.now() +
                        Math.max(0, (plan?.trial || 1) - 1) * 86400000,
                    )
                      .toISOString()
                      .slice(0, 10)
              }
            />
          </label>
          <label>
            Grace days
            <input
              type="number"
              name="grace"
              min={0}
              max={180}
              defaultValue={a?.grace || 0}
            />
          </label>
          <label>
            Monthly override (₹)
            <input
              type="number"
              name="price"
              min={0}
              step=".01"
              defaultValue={a?.price}
            />
          </label>
          <label>
            Discount (%)
            <input
              type="number"
              name="discount"
              min={0}
              max={100}
              step=".01"
              defaultValue={a?.discount || 0}
            />
          </label>
        </div>
        <label className="tick">
          <input type="checkbox" name="cancel" defaultChecked={a?.cancel} />
          Cancel at expiry without grace
        </label>
        <h3>Agreement history</h3>
        {info.history
          .filter((h) => h.action === "subscription")
          .map((h) => (
            <details key={h.at}>
              <summary>
                {h.at.slice(0, 10)} · {h.reason}
              </summary>
              <pre>{JSON.stringify(h.value, null, 2)}</pre>
            </details>
          ))}
      </Controls>
    );
  if (page === "Feature permissions")
    return (
      <>
        <Controls
          slug={slug}
          action="access"
          label="Save feature permissions"
          make={() => ({ ...r, flags: override })}
        >
          <div className="pactions">
            {info.templates.length > 0 && (
              <select
                aria-label="Load template"
                defaultValue=""
                onChange={(e) => {
                  const template = info.templates.find(
                    (x) => x.key === e.target.value,
                  );
                  if (template) set(template.flags);
                }}
              >
                <option value="">Load template</option>
                {info.templates.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.key.slice(9)}
                  </option>
                ))}
              </select>
            )}
            {["Enable all", "Disable all", "Inherit all"].map((t, i) => (
              <button
                type="button"
                key={t}
                onClick={() => all(i === 2 ? undefined : i === 0)}
              >
                {t}
              </button>
            ))}
          </div>
          <p>
            Overrides apply to this customer only. Role permissions can further
            restrict access.
          </p>
          <div className="gridScroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Feature",
                    "Global",
                    "Plan",
                    "Override",
                    "Effective policy",
                    "Role gate",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {keys.map((k) => {
                  const v = override[k],
                    def = p.plan?.flags[k] !== false,
                    global = p.global.flags[k] !== false;
                  return (
                    <tr key={k}>
                      <td>{features[k]}</td>
                      <td>{global ? "Available" : "Blocked"}</td>
                      <td>{def ? "On" : "Off"}</td>
                      <td>
                        <select
                          aria-label={features[k]}
                          value={v === undefined ? "" : String(v)}
                          onChange={(e) =>
                            set({
                              ...override,
                              [k]:
                                e.target.value === ""
                                  ? undefined
                                  : e.target.value === "true",
                            })
                          }
                        >
                          <option value="">Inherit</option>
                          <option value="true">Enable</option>
                          <option value="false">Disable</option>
                        </select>
                      </td>
                      <td>
                        {!global
                          ? "Global block"
                          : p.blocked
                            ? "Subscription block"
                            : ((v ?? def) ? "On" : "Off") +
                              " · " +
                              (v === undefined ? "plan" : "override")}
                      </td>
                      <td>
                        {(
                          {
                            editor: "rooms",
                            rooms: "rooms",
                            products: "products",
                            media: "media",
                            import: "import",
                            export: "export",
                            analytics: "analytics",
                            team: "team",
                            branding: "branding",
                            embed: "settings",
                          } as Partial<Record<Feature, string>>
                        )[k] || "Public"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Controls>
        <Controls
          slug={slug}
          action="copyFlags"
          label="Replace overrides"
          make={(fd) => fd.get("source")}
          after={() => location.reload()}
        >
          <label>
            Copy saved overrides from customer slug
            <input required name="source" />
          </label>
        </Controls>
        <Controls
          slug={slug}
          action="template"
          label="Save current overrides as template"
          make={(fd) => fd.get("template")}
        >
          <label>
            Template name
            <input name="template" required />
          </label>
          <p>Uses saved overrides. Apply changes above first.</p>
        </Controls>
      </>
    );
  if (page === "Usage limits")
    return (
      <Controls
        slug={slug}
        action="access"
        label="Save usage limits"
        make={(fd) => ({ ...r, limits: limits(fd) })}
      >
        <p>
          Blank overrides inherit plan limits. AI attempts reset monthly at
          00:00 UTC. Current period {month()}.
        </p>
        <div className="gridScroll">
          <table>
            <thead>
              <tr>
                {["Resource", "Used", "Plan", "Available", "Override"].map(
                  (t) => (
                    <th key={t}>{t}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {meters.map((k) => {
                const cap = p.limits[k];
                return (
                  <tr key={k}>
                    <td>{resources[k]}</td>
                    <td>{Number(u[k].toFixed(2))}</td>
                    <td>{p.plan?.limits[k] ?? "Unlimited"}</td>
                    <td>
                      {cap === undefined
                        ? "Unlimited"
                        : Math.max(0, cap - u[k]).toFixed(2) +
                          " · " +
                          (cap ? Math.round((100 * u[k]) / cap) : 0) +
                          "% used"}
                    </td>
                    <td>
                      <input
                        aria-label={resources[k]}
                        name={k}
                        min={0}
                        type="number"
                        defaultValue={r.limits[k]}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Controls>
    );
  if (page === "Account controls")
    return (
      <>
        <Controls
          slug={slug}
          action="access"
          label="Update access"
          make={(fd) => ({
            ...r,
            admin: fd.has("admin"),
            public: fd.has("public"),
            maintenance: fd.has("maintenance"),
          })}
        >
          {(["public", "admin", "maintenance"] as const).map((k, i) => (
            <label key={k} className="tick">
              <input type="checkbox" name={k} defaultChecked={r[k]} />
              {
                [
                  "Publish public visualizer",
                  "Allow customer admin",
                  "Public maintenance mode",
                ][i]
              }
            </label>
          ))}
          <p>
            Uploads and AI processing are controlled in Feature permissions.
          </p>
        </Controls>
        <Controls
          slug={slug}
          action="sessions"
          make={() => ({})}
          label="Revoke member sessions"
        >
          <p>
            Revokes non-platform member sessions on all devices, including other
            workspaces of the same users.
          </p>
        </Controls>
      </>
    );
  if (page === "Payments")
    return (
      <Controls
        slug={slug}
        action="receipt"
        label="Record manual receipt"
        make={(fd) => ({ ...values(fd), amount: Number(fd.get("amount")) })}
      >
        <p>
          Offline receipts only. No gateway verification or automatic
          activation.
        </p>
        <div className="fields">
          <label>
            Amount (₹)
            <input type="number" step=".01" min=".01" required name="amount" />
          </label>
          <label>
            Received
            <input
              name="date"
              type="date"
              required
              defaultValue={today()}
              max={today()}
            />
          </label>
          <label>
            Method
            <select name="method">
              {["Bank transfer", "UPI", "Cheque", "Cash", "Other"].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            Reference
            <input name="reference" required />
          </label>
        </div>
        {info.receipts.map((x) => (
          <div key={x.reference}>
            {x.date} · {x.method} · ₹{x.amount} · {x.reference}
          </div>
        ))}
      </Controls>
    );
  return (
    <div className="controlForm">
      <input
        type="search"
        placeholder="Search activity"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {info.logs
        .filter((l) =>
          JSON.stringify(l).toLowerCase().includes(query.toLowerCase()),
        )
        .map((l) => (
          <div className="prow" key={l.requestId}>
            <div>
              <strong>{l.action}</strong> · {l.target}
              <small>
                {l.actorId} · {l.requestId}
              </small>
            </div>
            <small>{l.createdAt.toISOString().slice(0, 16)}</small>
          </div>
        ))}
    </div>
  );
}
