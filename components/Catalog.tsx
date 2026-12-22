import { useState } from "react";
import {
  Search,
  Heart,
  Check,
  SlidersHorizontal,
  X,
  ChevronDown,
} from "lucide-react";
import { Button } from "./ui/button";
import { compatible, type Product, type Surface } from "@/lib/types";
const fields = [
  "Material",
  "Collection",
  "Size",
  "Color",
  "Finish",
  "Application",
  "Brand",
] as const;
function value(p: Product, k: string) {
  return k === "Size"
    ? p.width + " × " + p.height + " mm"
    : String(p[k.toLowerCase() as keyof Product]);
}
export function CatalogPanel({
  products,
  surface,
  sku,
  apply,
  favorites,
  toggle,
  only,
  setOnly,
}: {
  products: Product[];
  surface: Surface;
  sku?: string;
  apply: (p: Product) => void;
  favorites: string[];
  toggle?: (s: string) => void;
  only: boolean;
  setOnly: (b: boolean) => void;
}) {
  const [q, search] = useState(""),
    [open, expand] = useState(false),
    [filters, filter] = useState<Record<string, string>>({}),
    [count, more] = useState(16),
    [group, choose] = useState("All");
  const available = products.filter(
    (p) => compatible(p, surface) && (!only || favorites.includes(p.sku)),
  );
  const shown = available.filter(
    (p) =>
      (group === "All" ||
        (group === "Tiles" && p.material.includes("Tiles")) ||
        (group === "Stone" &&
          ["Marble", "Granite", "Natural Stone"].includes(p.material)) ||
        (group === "Wood" && p.collection === "Wood") ||
        (group === "More" &&
          !p.material.includes("Tiles") &&
          !["Marble", "Granite", "Natural Stone"].includes(p.material) &&
          p.collection !== "Wood")) &&
      [p.name, p.sku, p.material, p.collection, p.brand, p.color]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase().trim()) &&
      Object.entries(filters).every(
        ([k, v]) => !v || value(p, k).split(",").includes(v),
      ),
  );
  function reset() {
    search("");
    filter({});
    choose("All");
    setOnly(false);
  }
  return (
    <>
      <div className="catalog-head">
        <div className="row">
          <h1>{only ? "Favorites" : "Materials"}</h1>
          {only ? (
            <Button onClick={reset}>
              <X /> Show all
            </Button>
          ) : (
            <Button
              className="filterbutton"
              variant="outline"
              size="sm"
              onClick={() => expand(!open)}
            >
              <SlidersHorizontal /> Filters
              {Object.values(filters).filter(Boolean).length || ""}
            </Button>
          )}
        </div>
        <label className="search">
          <Search />
          <input
            type="search"
            placeholder="Search materials or SKU"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {open ? (
          <div className="filters">
            {fields.map((k) => (
              <label key={k}>
                {k}
                <select
                  value={filters[k] ?? ""}
                  onChange={(e) => filter({ ...filters, [k]: e.target.value })}
                >
                  <option value="">All</option>
                  {Array.from(
                    new Set(available.flatMap((p) => value(p, k).split(","))),
                  ).map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            ))}
            <Button onClick={reset}>Clear filters</Button>
            <Button variant="default" onClick={() => expand(false)}>
              Show {shown.length}
            </Button>
          </div>
        ) : (
          <div className="chips">
            {["All", "Tiles", "Stone", "Wood", "More"].map((g) => (
              <button
                className={group === g ? "current" : ""}
                key={g}
                onClick={() => choose(g)}
              >
                {g}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="scroll">
        <div className="swatches">
          {shown.slice(0, count).map((p) => (
            <div
              key={p.sku}
              className={"swatch " + (sku === p.sku ? "selected" : "")}
            >
              <button onClick={() => apply(p)} aria-pressed={sku === p.sku}>
                <div className="sample">
                  <img loading="lazy" src={p.thumbnail} alt="" />
                  {sku === p.sku && <Check className="tick" />}
                </div>
                <strong>{p.name}</strong>
                <small>{value(p, "Size")}</small>
              </button>
              <button
                aria-label={"Favorite " + p.name}
                className="heart"
                aria-pressed={favorites.includes(p.sku)}
                disabled={!toggle}
                onClick={() => toggle?.(p.sku)}
              >
                <Heart />
              </button>
            </div>
          ))}
        </div>
        {count < shown.length && (
          <Button className="w-full" onClick={() => more(count + 16)}>
            Load more <ChevronDown />
          </Button>
        )}
        {!shown.length && (
          <div className="empty">
            No {only ? "favorites" : "materials"} for{" "}
            {surface.name.toLowerCase()} match this selection.
            <Button onClick={reset}>Show all compatible materials</Button>
          </div>
        )}
      </div>
    </>
  );
}
