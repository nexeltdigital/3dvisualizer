"use client";
import { useState, useEffect } from "react";
import {
  Building2,
  ChevronsUpDown,
  ArrowLeft,
  ArrowUpRight,
} from "lucide-react";
import { FormDialog } from "./WorkspaceForms";
export type Choice = {
  slug: string;
  name: string;
  id: string;
  search: string;
  state: string;
  logo?: string;
};
export const pathFor = (slug: string, section = "Overview") =>
  "/super-admin/customers/" + slug + "?section=" + encodeURIComponent(section);
export function Picker({
  options,
  current,
}: {
  options: Choice[];
  current?: string;
}) {
  const [open, toggle] = useState(false),
    [q, set] = useState(""),
    [recent, save] = useState<string[]>([]);
  useEffect(() => {
    try {
      const prior: string[] = JSON.parse(
        sessionStorage.getItem("master-recent") || "[]",
      );
      const list = current
        ? [current, ...prior.filter((i) => i !== current)].slice(0, 5)
        : prior;
      save(list);
      sessionStorage.setItem("master-recent", JSON.stringify(list));
    } catch {}
  }, [current]);
  const rows = options
    .filter((x) =>
      [x.name, x.slug, x.id, x.search]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        (recent.indexOf(a.slug) + 1 || 99) - (recent.indexOf(b.slug) + 1 || 99),
    );
  return (
    <>
      <button
        className="customerPick"
        title="Switch customer"
        onClick={() => {
          set("");
          toggle(true);
        }}
      >
        <Building2 />
        <span>
          {options.find((c) => c.slug === current)?.name || "All customers"}
        </span>
        <ChevronsUpDown />
      </button>
      {open && (
        <FormDialog title="Switch customer" close={() => toggle(false)}>
          <label>
            Search active customers
            <input
              type="search"
              placeholder="Name, email, ID or website"
              value={q}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <a href="/super-admin">Global platform</a>
          {!rows.length && <p>No matching customers.</p>}
          {rows.map((c) => (
            <div className="prow" key={c.slug}>
              <a href={pathFor(c.slug)}>
                {c.logo && (
                  <img
                    alt=""
                    src={c.logo}
                    width="22"
                    referrerPolicy="no-referrer"
                  />
                )}
                {c.name}
              </a>
              <small>
                {!q && recent.includes(c.slug) ? "Recent · " : ""}
                {c.slug} · {c.state}
              </small>
            </div>
          ))}
        </FormDialog>
      )}
    </>
  );
}
export function MasterBanner({
  slug,
  options,
}: {
  slug: string;
  options: Choice[];
}) {
  return (
    <div className="masterBanner workspacebar">
      <a href="/super-admin">
        <ArrowLeft />
        Platform
      </a>
      <Picker current={slug} options={options} />
      <b>Managing /{slug}</b>
      <a href={"/v/" + slug} target="_blank" rel="noreferrer">
        Open visualizer <ArrowUpRight />
      </a>
    </div>
  );
}
