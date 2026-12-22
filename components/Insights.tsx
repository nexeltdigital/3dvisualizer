"use client";
import { useState } from "react";
import { pathFor } from "./CustomerPicker";
import type { Company } from "./Platform";
import { send } from "./WorkspaceForms";
import { useRouter } from "next/navigation";
export async function exportRows(name: string, rows: object[]) {
  if (!rows.length) {
    alert("No records to export");
    return;
  }
  if (!confirm("Export " + rows.length + " records? Keep this file private."))
    return;
  try {
    await send("/api/platform", { action: "export", name, count: rows.length });
  } catch {
    alert("Export authorization failed");
    return;
  }
  const csv = [Object.keys(rows[0]), ...rows.map((r) => Object.values(r))]
    .map((row) =>
      row
        .map((x) => {
          const v = String(x ?? "");
          return (
            '"' +
            (/^[=+@\s-]/.test(v) ? "'" : "") +
            v.replaceAll('"', '""') +
            '"'
          );
        })
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function chart(data: Record<string, number>, label: string) {
  const max = Math.max(1, ...Object.values(data));
  return (
    <div>
      <h2>{label}</h2>
      {Object.entries(data).map(([key, value]) => (
        <div className="barRow" key={key}>
          <small>{key}</small>
          <div>
            <i style={{ width: (100 * value) / max + "%" }} />
          </div>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
export function Insights({
  companies,
  finance,
}: {
  companies: Company[];
  finance: boolean;
}) {
  const [slug, pick] = useState(""),
    [from, start] = useState(""),
    [to, end] = useState("");
  const rows = companies.filter((c) => !slug || c.slug === slug);
  const within = (v: string) =>
    (!from || v.slice(0, 10) >= from) && (!to || v.slice(0, 10) <= to);
  const count = (
    key:
      "products" | "published" | "rooms" | "enquiries" | "shares" | "attempts",
  ) => rows.reduce((n, c) => n + c[key], 0);
  const growth: Record<string, number> = {},
    split: Record<string, number> = {};
  for (const c of rows) {
    split[c.state] = (split[c.state] || 0) + 1;
    if (within(c.created))
      growth[c.created.slice(0, 7)] = (growth[c.created.slice(0, 7)] || 0) + 1;
  }
  const cash = rows
    .flatMap((c) => c.paid)
    .filter((x) => within(x.date))
    .reduce((s, p) => s + p.amount, 0);
  return (
    <div className="panel insight">
      <div className="pbar">
        <h2>Business overview</h2>
        <div className="pactions">
          <select
            aria-label="Customer filter"
            value={slug}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">All companies</option>
            {companies.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            aria-label="From"
            type="date"
            value={from}
            onChange={(e) => start(e.target.value)}
          />
          <input
            aria-label="To"
            type="date"
            value={to}
            onChange={(e) => end(e.target.value)}
          />
        </div>
      </div>
      <div className="facts">
        {Object.entries({
          "New customers": rows.filter((c) => within(c.created)).length,
          ...(finance ? { "Manual receipts": "₹" + cash.toFixed(2) } : {}),
          "Published products": count("published"),
          "Room scenes": count("rooms"),
          "Active links": count("shares"),
          Enquiries: count("enquiries"),
          "AI requests · month": count("attempts"),
        }).map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="charts">
        {chart(growth, "Customers added")}
        {chart(split, "Subscription mix")}
      </div>
      <small>
        Dates filter new customers and manual receipts. Catalog and subscription
        totals reflect current records.
      </small>
    </div>
  );
}
export function Directory({
  companies,
  tab,
  manage,
}: {
  companies: Company[];
  tab: string;
  manage: boolean;
}) {
  const [q, set] = useState(""),
    [page, go] = useState(0),
    [target, to] = useState(""),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  const router = useRouter();
  if (tab === "System health")
    return (
      <div className="panel">
        <h2>Live database check</h2>
        <p>
          Application rendered successfully. PostgreSQL returned{" "}
          {companies.length} company records and workspace usage queries
          completed.
        </p>
        <button onClick={() => location.reload()}>Check again</button>
      </div>
    );
  const product = tab === "All products",
    room = tab === "All room scenes",
    users = tab === "Customer users",
    alerts = tab === "Notifications";
  const rows = companies
    .flatMap((c) => {
      const base = { company: c.name, slug: c.slug };
      if (product || room)
        return (product ? c.items : c.scenes).map((x) => ({
          ...base,
          name: x.name,
          identifier: "sku" in x ? x.sku : x.id,
          detail: x.published ? "Published" : "Draft",
        }));
      if (users)
        return c.people.map((x) => ({
          ...base,
          name: x.email,
          identifier: x.role,
          detail: x.active ? "Active" : "Inactive",
        }));
      if (
        alerts &&
        c.status === "ACTIVE" &&
        (!c.expires || Date.parse(c.expires) > Date.now() + 30 * 86400000)
      )
        return [];
      return [
        {
          ...base,
          name:
            tab === "Reports"
              ? c.products + " products · " + c.rooms + " rooms"
              : c.plan || "No plan",
          identifier:
            tab === "Reports"
              ? c.enquiries + " enquiries · " + c.shares + " links"
              : c.state,
          detail:
            tab === "Reports"
              ? (c.bytes / 1048576).toFixed(2) + " MiB"
              : c.status + " · " + (c.expires || "No expiry"),
        },
      ];
    })
    .filter((x) =>
      Object.values(x).join(" ").toLowerCase().includes(q.toLowerCase()),
    );
  async function copy(source: string, id: string) {
    if (
      !target ||
      source === target ||
      !confirm(
        "I have permission to reuse these assets in " +
          target +
          ". Copy as a new draft?",
      )
    )
      return;
    wait(true);
    try {
      await send("/api/master/" + target + "/copy", {
        source,
        id,
        kind: room ? "room" : "product",
        licensed: true,
      });
      say("Draft copied to " + target);
      router.refresh();
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="panel">
      <div className="pactions">
        <input
          className="field"
          type="search"
          placeholder="Search all customers and records"
          value={q}
          onChange={(e) => {
            set(e.target.value);
            go(0);
          }}
        />
        {manage && (
          <button onClick={() => exportRows(tab, rows)}>Export CSV</button>
        )}
        {(room || product) && (
          <select aria-label="Destination" onChange={(e) => to(e.target.value)}>
            <option value="">Copy destination</option>
            {companies
              .filter((c) => c.status === "ACTIVE")
              .map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
          </select>
        )}
      </div>
      {msg && <p role="status">{msg}</p>}
      {alerts && (
        <p>Inactive accounts and subscriptions expiring within 30 days.</p>
      )}
      {!rows.length ? (
        <p>No matching records.</p>
      ) : (
        <div className="ptable">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>
                  {product
                    ? "Product"
                    : room
                      ? "Scene"
                      : users
                        ? "Member"
                        : tab === "Reports"
                          ? "Catalog"
                          : "Plan"}
                </th>
                <th>
                  {users
                    ? "Role"
                    : product
                      ? "SKU"
                      : room
                        ? "Room ID"
                        : "Details"}
                </th>
                <th>Status / usage</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.slice(page * 15, page * 15 + 15).map((r, i) => (
                <tr key={i}>
                  <td>{r.company}</td>
                  <td>{r.name}</td>
                  <td>{r.identifier}</td>
                  <td>{r.detail}</td>
                  <td>
                    {manage &&
                      companies.find((c) => c.slug === r.slug)?.status ===
                        "ACTIVE" && (
                        <>
                          <a
                            href={pathFor(
                              r.slug,
                              room
                                ? "Room scenes"
                                : product
                                  ? "Products"
                                  : users
                                    ? "Overview"
                                    : "Subscription",
                            )}
                          >
                            Open
                          </a>
                          {target && target !== r.slug && (product || room) && (
                            <button
                              disabled={busy}
                              onClick={() => copy(r.slug, r.identifier)}
                            >
                              Copy draft
                            </button>
                          )}
                        </>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="pbar">
        <button disabled={!page} onClick={() => go(page - 1)}>
          Previous
        </button>
        <small>
          {rows.length} records · Page {page + 1}
        </small>
        <button
          disabled={(page + 1) * 15 >= rows.length}
          onClick={() => go(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
