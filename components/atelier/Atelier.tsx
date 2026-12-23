"use client";
import { VisualizerSwitch } from "../VisualizerSwitch";
import { Tour } from "./Tour";
import { SettingsSection } from "./SettingsSection";
import { Projects, Modal } from "./Projects";
import { useRef, useEffect, useState, type CSSProperties } from "react";
import {
  Box,
  Calculator,
  Palette,
  Ruler,
  Scaling,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  LayoutGrid,
  Minus,
  Plus,
  Maximize,
  RotateCcw,
  Undo2,
  Redo2,
  ChevronDown,
  Search,
  Check,
  Sun,
  Orbit,
  MousePointer2,
  Layers,
  HelpCircle,
} from "lucide-react";
import { modelPath } from "@/lib/atelier/scenes";
import { estimate } from "@/lib/atelier/estimate";
import { layouts } from "@/lib/atelier/tile";
import {
  lights,
  daylight,
  views,
  accepts,
  rooms3,
  type Surface3,
  type StudioProps,
  type Look,
  type Coat,
} from "@/lib/atelier/model";
import type { Engine } from "@/lib/atelier/engine";
import { studioPath } from "@/lib/permissions";
import "./studio.css";

function groupIds(items: Surface3[], part: Surface3, grouped: boolean) {
  if (
    !grouped ||
    !["Cabinet", "Wardrobe"].includes(part.tag) ||
    part.group === "Unassigned"
  )
    return [part.id];
  return items
    .filter((s) => s.tag === part.tag && s.group === part.group)
    .map((s) => s.id);
}

export default function Atelier(studio: StudioProps) {
  const {
    slug,
    scene,
    products,
    brand,
    primary,
    logo,
    disabled,
    embedded,
    watermark,
    initial,
  } = studio;
  const groupMode = useRef(true);
  const [byGroup, setByGroup] = useState(true);
  const [measure, setMeasure] = useState(""),
    [unit, units] = useState("m"),
    [theme, palette] = useState("Any"),
    [collection, category] = useState(""),
    [full, all] = useState(false),
    [bill, showBill] = useState(false),
    [waste, loss] = useState(10),
    [pack, box] = useState(4);
  const conversion: Record<string, number> = {
    mm: 1000,
    cm: 100,
    m: 1,
    in: 39.3701,
    ft: 3.28084,
  };
  const [selection, select] = useState<string[]>(initial?.selection || []);
  function event(k: string) {
    if (!disabled.includes("analytics"))
      fetch("/api/atelier/" + slug, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({ action: "event", event: k }),
      }).catch(() => {});
  }
  function replace(l: Look) {
    setLook(l);
    savePast([]);
    saveFuture([]);
  }
  function surprise() {
    const next = { ...look },
      groups = new Map<string, string>();
    for (const s of surfaces) {
      if (look[s.id]?.lock) continue;
      const accepted = products.filter((p) => accepts(p, s));
      const tones: Record<string, RegExp> = {
        Warm: /brown|oak|beige|clay|cream|red/i,
        Cool: /grey|green|white/i,
        Neutral: /grey|white|cream|beige/i,
        Luxury: /marble|granite/i,
        Minimal: /white|beige/i,
        Modern: /black|ash|grey/i,
        Natural: /oak|wood|walnut/i,
        Contrast: s.tag === "Floor" ? /black|grey/i : /white|cream/i,
      };
      const pref = accepted.filter((p) =>
        tones[theme]?.test([p.color, p.name, p.material].join(" ")),
      );
      const picks = pref.length ? pref : accepted;
      if (!picks.length) continue;
      const sku =
        groups.get(s.group) ||
        picks[Math.floor(Math.random() * picks.length)].sku;
      groups.set(s.group, sku);
      next[s.id] = { sku };
    }
    commit(next);
    event("Surprise");
  }

  const on = (key: string) => !disabled.includes(key);
  useEffect(() => {
    if (!embedded) return;
    function receive(e: MessageEvent) {
      if (
        e.source !== parent ||
        !studio.origins.includes(e.origin) ||
        e.data?.type !== "forma:product"
      )
        return;
      const p = products.find((x) => x.sku === e.data.sku),
        s = p && surfaces.find((x) => accepts(p, x));
      if (s && p) {
        const keys = groupIds(surfaces, s, groupMode.current);
        choose(keys);
        commit({
          ...look,
          ...Object.fromEntries(keys.map((k) => [k, { sku: p.sku }])),
        });
      }
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  });
  const compareHost = useRef<HTMLDivElement>(null);
  const [catalogTools, setCatalogTools] = useState<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<Engine | null>(null);
  const [surfaces, list] = useState<Surface3[]>([]),
    [ids, pick] = useState<string[]>([]),
    [progress, setProgress] = useState(0),
    [error, fail] = useState(""),
    [notice, note] = useState(""),
    [hover, over] = useState("");
  const [look, setLook] = useState<Look>(initial?.looks[initial.active] || {}),
    [past, savePast] = useState<Look[]>([]),
    [future, saveFuture] = useState<Look[]>([]);
  const [left, showLeft] = useState(true),
    [right, showRight] = useState(true),
    [sheet, open] = useState(""),
    [query, search] = useState(""),
    [kind, filter] = useState(""),
    [light, illuminate] = useState(initial?.light || studio.spec.lighting);
  const room = studio.spec,
    selected = surfaces.filter((s) => ids.includes(s.id)),
    target = selected[0];
  const doors = surfaces.filter(
    (s) => s.tag === "Cabinet" || s.tag === "Wardrobe",
  );
  const doorGroups = Array.from(new Set(doors.map((s) => s.group)));
  const doorSelection = !!target && selected.every((s) => doors.includes(s));
  const mixed = new Set(selected.map((s) => look[s.id]?.sku ?? s.sku)).size > 1;
  const selectedGroup =
    doorSelection && ids.length > 1
      ? ids.length === doors.length
        ? "All doors"
        : selected.every((s) => s.group === target.group) &&
            doors.filter((s) => s.group === target.group).length === ids.length
          ? target.group
          : ""
      : "";
  function selectDoors(parts: Surface3[], group: boolean) {
    groupMode.current = group;
    setByGroup(group);
    choose(parts.map((s) => s.id));
    if (window.innerWidth <= 960) {
      showLeft(true);
      open("catalog");
    }
  }
  const advanced =
    on("pbr3d") &&
    (on("laminate3d") ||
      !selected.some((s) => ["Cabinet", "Wardrobe"].includes(s.tag)));
  const current: Coat = target
    ? look[target.id] || studio.spec.surface[target.id] || { sku: target.sku }
    : { sku: "" };
  const product = products.find((p) => p.sku === current.sku);
  const options = products.filter(
    (p) => selected.length && selected.every((s) => accepts(p, s)),
  );
  const pool = full ? products : options;
  const collections = Array.from(
    new Set(
      pool.filter((p) => !kind || p.material === kind).map((p) => p.collection),
    ),
  );
  const available = pool.filter(
    (p) =>
      (!collection || p.collection === collection) &&
      (!kind || p.material === kind) &&
      [p.name, p.sku, p.collection, p.color, p.finish]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  useEffect(() => {
    let active = true;
    let editable: Surface3[] = [];
    import("@/lib/atelier/engine")
      .then(({ mount }) => {
        if (!active) return;
        event("Opened");
        if (studio.showroom) event("Showroom");
        engine.current = mount(
          canvas.current!,
          modelPath(slug, studio.spec),
          products,
          {
            ready: (items) => {
              if (!active) return;
              editable = items;
              list(items);
              event("Loaded");
              const wanted = new URLSearchParams(location.search).get(
                  "product",
                ),
                p = products.find((p) => p.sku === wanted);
              const first = p && items.find((s) => accepts(p, s));
              const start =
                first ??
                items.find((s) => s.id === "lower_1") ??
                items.find((s) => s.id === "island_top") ??
                items.find((s) => s.tag === "Floor") ??
                items[0];
              const keys = groupIds(items, start, true);
              pick(keys);
              if (first && p && !initial)
                setLook(
                  Object.fromEntries(keys.map((id) => [id, { sku: p.sku }])),
                );
              if (initial) engine.current?.view(initial.pose, false);
              category(
                new URLSearchParams(location.search).get("collection") || "",
              );
              setProgress(100);
            },
            pick: (id, multi) => {
              event("Selected");
              const hit = editable.find((s) => s.id === id);
              if (!hit) return;
              if (multi) {
                groupMode.current = false;
                setByGroup(false);
              }
              pick((prev) =>
                multi
                  ? prev.includes(id)
                    ? prev.length === 1
                      ? prev
                      : prev.filter((k) => k !== id)
                    : [...prev, id]
                  : groupIds(editable, hit, groupMode.current),
              );
              search("");
              filter("");
              category("");
              all(false);
              showRight(true);
              open("settings");
            },
            hover: over,
            error: (msg) => {
              fail(msg);
              event("Failed");
            },
            progress: setProgress,
          },
          disabled,
          studio.spec,
        );
      })
      .catch(() => fail("3D requires WebGL 2 and hardware acceleration."));
    return () => {
      active = false;
      engine.current?.dispose();
      engine.current = null;
    };
  }, [scene, products, disabled]);
  useEffect(() => {
    if (surfaces.length)
      engine.current
        ?.look(look)
        .catch(() =>
          note("Texture unavailable. Please choose another material."),
        );
  }, [look, surfaces]);
  useEffect(() => {
    engine.current?.highlight(ids);
  }, [ids]);
  useEffect(() => {
    engine.current?.light(light);
  }, [light, surfaces]);
  function commit(next: Look) {
    savePast([...past.slice(-39), look]);
    saveFuture([]);
    setLook(next);
  }
  function patch(changes: Partial<Coat>) {
    if (changes.sku) event("Applied");
    if (changes.finish) event("Finish");
    const next = { ...look };
    for (const s of selected)
      next[s.id] = { ...(look[s.id] || { sku: s.sku }), ...changes };
    commit(next);
  }
  function choose(keys: string[]) {
    pick(keys);
    search("");
    filter("");
    category("");
    all(false);
  }
  function undo() {
    if (past.length) {
      saveFuture([look, ...future]);
      setLook(past[past.length - 1]);
      savePast(past.slice(0, -1));
    }
  }
  function redo() {
    if (future.length) {
      savePast([...past, look]);
      setLook(future[0]);
      saveFuture(future.slice(1));
    }
  }
  function range(
    title: string,
    key:
      | "scale"
      | "angle"
      | "relief"
      | "rough"
      | "coat"
      | "grout"
      | "offset"
      | "turn"
      | "move"
      | "width"
      | "height"
      | "depth",
    min: number,
    max: number,
    step: number,
    value: number,
  ) {
    return (
      <label className="arange">
        {title}
        <output>{current[key] ?? value}</output>
        <input
          aria-label={title}
          type="range"
          min={min}
          max={max}
          step={step}
          value={current[key] ?? value}
          onChange={(e) => patch({ [key]: +e.target.value })}
        />
      </label>
    );
  }
  return (
    <main
      className="atelier"
      style={{ "--accent": primary || "#255ce3" } as CSSProperties}
      data-sheet={sheet}
    >
      <header>
        <a className="alogo" href={embedded ? undefined : studioPath(slug)}>
          {logo ? (
            <img src={logo} alt={brand} />
          ) : (
            <>
              <Layers />
              {brand}
            </>
          )}
        </a>
        <VisualizerSwitch slug={slug} to="2D" embedded={embedded} />
        <div className="aname">
          <b>{room.title}</b>
          <small>Interactive 3D</small>
        </div>
        <button title="Undo" onClick={undo} disabled={!past.length}>
          <Undo2 />
        </button>
        <button title="Redo" onClick={redo} disabled={!future.length}>
          <Redo2 />
        </button>
        <span className="agrow" />
        {surfaces.length > 0 && (
          <Projects
            host={compareHost.current!}
            catalogTools={catalogTools}
            studio={studio}
            getEngine={() => engine.current}
            parts={surfaces}
            look={look}
            replace={replace}
            light={light}
            setLight={illuminate}
            surprise={surprise}
            event={event}
            selection={selection}
            select={select}
          />
        )}
        <button
          title="Full screen"
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : document.querySelector(".atelier")?.requestFullscreen()
          }
        >
          <Maximize />
        </button>
        <button
          title="Help"
          onClick={() =>
            note(
              "Drag to orbit, scroll or pinch to zoom, right-drag to pan. Tap a surface to edit it. Shift-click selects multiple parts.",
            )
          }
        >
          <HelpCircle />
        </button>
      </header>
      <div className="astage">
        {left && (
          <aside className="acatalog">
            <div className="arow">
              <h2>Catalogue</h2>
              <button
                title="Collapse catalog"
                onClick={() => {
                  showLeft(false);
                  open("");
                }}
              >
                <ChevronLeft />
              </button>
            </div>
            <div className="aswitch">
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  aria-pressed={full === v}
                  onClick={() => {
                    all(v);
                    filter("");
                    category("");
                    search("");
                  }}
                >
                  {v ? "Full catalogue" : "Compatible"} ·{" "}
                  {v ? products.length : options.length}
                </button>
              ))}
            </div>
            <div className="compareCatalog" ref={setCatalogTools} />
            <label className="asearch">
              <Search />
              <input
                placeholder="Name or SKU"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            {(!doorSelection || full) && (
              <select
                aria-label="Material"
                value={kind}
                onChange={(e) => {
                  filter(e.target.value);
                  category("");
                }}
              >
                <option value="">All materials</option>
                {Array.from(
                  new Set((full ? products : options).map((p) => p.material)),
                ).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            )}
            {doorSelection && !full ? (
              <div className="achips" aria-label="Collections">
                {["", ...collections].map((c) => (
                  <button
                    key={c}
                    aria-pressed={c === collection}
                    onClick={() => category(c)}
                  >
                    {c || "All"}
                  </button>
                ))}
              </div>
            ) : (
              <select
                aria-label="Collection"
                value={collection}
                onChange={(e) => category(e.target.value)}
              >
                <option value="">All collections</option>
                {collections.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            )}
            <div className="arow">
              <small>
                {available.length} {full ? "products" : "finishes"}
              </small>
              <small>{selectedGroup || target?.title}</small>
            </div>
            <div className="atiles">
              {available.map((p) => (
                <button
                  key={p.sku}
                  title={p.sku}
                  aria-pressed={!mixed && current.sku === p.sku}
                  onClick={() => {
                    if (!options.includes(p)) {
                      const s = surfaces.find((s) => accepts(p, s));
                      if (!s) {
                        note("No compatible surface in this room");
                        return;
                      }
                      const keys = groupIds(surfaces, s, groupMode.current);
                      choose(keys);
                      commit({
                        ...look,
                        ...Object.fromEntries(
                          keys.map((k) => [k, { sku: p.sku }]),
                        ),
                      });
                    } else patch({ sku: p.sku, finish: p.finish });
                    open("");
                  }}
                >
                  <img src={p.thumbnail} loading="lazy" alt="" />
                  {!mixed && current.sku === p.sku && <Check />}
                  <b>{p.name}</b>
                  <small>
                    {p.sku} · {p.finish}
                  </small>
                </button>
              ))}
            </div>
            {!!surfaces.length && !available.length && (
              <div>
                No matching materials for this selection.
                <button
                  onClick={() => {
                    search("");
                    category("");
                    filter("");
                  }}
                >
                  Clear filters
                </button>
              </div>
            )}
          </aside>
        )}
        <section className="aview">
          <canvas
            aria-label="3D room"
            data-ready={!!surfaces.length}
            ref={canvas}
          />
          <div className="compareHost" ref={compareHost} />
          {(!surfaces.length || error) && (
            <div className="aload">
              {error ? (
                <>
                  <b>{error}</b>
                  <button onClick={() => location.reload()}>
                    Reload studio
                  </button>
                  <a href={studioPath(slug)}>Use 2D visualizer</a>
                </>
              ) : (
                <>
                  <Box />
                  Loading {room.title} · {progress}%
                </>
              )}
            </div>
          )}
          <div className="ahud">
            {!left && (
              <button onClick={() => showLeft(true)} title="Show materials">
                <LayoutGrid />
              </button>
            )}
            <div className="aselect">
              <Box />
              <select
                aria-label="Editable surface"
                value={ids.length > 1 ? "" : target?.id || ""}
                onChange={(e) => {
                  const part = surfaces.find((s) => s.id === e.target.value);
                  if (part && doors.includes(part)) selectDoors([part], false);
                  else choose([e.target.value]);
                }}
              >
                {ids.length > 1 && (
                  <option value="" disabled>
                    {selectedGroup || "Selected"} · {ids.length}
                  </option>
                )}
                {surfaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </div>
            <span className="agrow" />
            {!right && (
              <button title="Show settings" onClick={() => showRight(true)}>
                <SlidersHorizontal />
              </button>
            )}
          </div>
          {measure && (
            <button
              className="ameasure"
              onClick={() => {
                setMeasure("");
                engine.current?.measure();
              }}
            >
              {measure} · {unit} ×
            </button>
          )}
          {hover && <div className="ahover">{hover}</div>}
          {studio.showroom && (
            <div className="aroute">
              {studio.directory.map((r) => (
                <a
                  key={r.slug}
                  aria-current={scene === r.slug}
                  href={"/v/" + slug + "/showroom?room=" + r.slug}
                >
                  {r.title}
                </a>
              ))}
            </div>
          )}
          {watermark && <strong className="amark">{brand}</strong>}
          <div className="adock">
            <button
              title="Reset camera"
              onClick={() => engine.current?.view(studio.spec.camera)}
            >
              <Orbit />
            </button>
            <select
              aria-label="Camera"
              defaultValue=""
              onChange={(e) => {
                engine.current?.view(
                  [...studio.spec.cameras].find(
                    (c) => c.title === e.target.value,
                  )?.pose || views[e.target.value],
                );
                e.target.value = "";
              }}
            >
              <option disabled value="">
                Views
              </option>
              {[
                ...Object.keys(views),
                ...studio.spec.cameras.map((c) => c.title),
              ].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <button title="Zoom out" onClick={() => engine.current?.zoom(0.86)}>
              <Minus />
            </button>
            <button title="Zoom in" onClick={() => engine.current?.zoom(1.16)}>
              <Plus />
            </button>
            {on("light3d") && (
              <button
                title="Day / night"
                onClick={() =>
                  illuminate(
                    light.name === "Night"
                      ? daylight
                      : {
                          name: "Night",
                          exposure: 1,
                          ambient: 0.18,
                          intensity: 0.24,
                          tint: "#b9cdff",
                        },
                  )
                }
              >
                <Sun />
              </button>
            )}
          </div>
        </section>
        {right && (
          <aside className="asettings">
            <div className="arow">
              <h2>Surface</h2>
              <button
                title="Collapse settings"
                onClick={() => {
                  showRight(false);
                  open("");
                }}
              >
                <ChevronRight />
              </button>
            </div>
            {doors.length > 1 && (
              <section className="adoors">
                <div className="arow">
                  <b>Cabinet doors</b>
                  <button
                    aria-pressed={doorSelection && ids.length === doors.length}
                    onClick={() => selectDoors(doors, true)}
                  >
                    All doors · {doors.length}
                  </button>
                </div>
                <div className="agroups">
                  {doorGroups.map((name) => {
                    const parts = doors.filter((s) => s.group === name);
                    const hero = products.find(
                      (p) => p.sku === (look[parts[0].id]?.sku ?? parts[0].sku),
                    );
                    return (
                      <button
                        key={name}
                        aria-pressed={parts.every((s) => ids.includes(s.id))}
                        onClick={() => selectDoors(parts, true)}
                      >
                        <span
                          style={{
                            backgroundImage: hero
                              ? "url(" + hero.thumbnail + ")"
                              : undefined,
                          }}
                        />
                        {name}
                        <small>{parts.length}</small>
                      </button>
                    );
                  })}
                </div>
                <div className="aswitch">
                  {[true, false].map((v) => (
                    <button
                      key={String(v)}
                      aria-pressed={byGroup === v}
                      onClick={() => {
                        const part = doorSelection ? target : doors[0];
                        groupMode.current = v;
                        setByGroup(v);
                        choose(groupIds(surfaces, part, v));
                      }}
                    >
                      {v ? "By group" : "Single door"}
                    </button>
                  ))}
                </div>
                <small>
                  {byGroup
                    ? "Tap a door to select its group."
                    : "Tap a door to edit it separately."}
                </small>
              </section>
            )}
            {target && (
              <>
                <div className="atarget">
                  <MousePointer2 />
                  <b>
                    {ids.length > 1
                      ? (selectedGroup || "Selected") + " · " + ids.length
                      : target.title}
                  </b>
                </div>
                <div className="arow">
                  {!doorSelection && (
                    <button
                      onClick={() =>
                        choose(
                          surfaces
                            .filter((s) => s.group === target.group)
                            .map((s) => s.id),
                        )
                      }
                    >
                      All {target.group.toLowerCase()}
                    </button>
                  )}
                  {doorSelection && (
                    <small>
                      {mixed
                        ? "Mixed finishes"
                        : "Apply to " + ids.length + " selected"}
                    </small>
                  )}
                  <button
                    title="Reset surface"
                    onClick={() => {
                      const next = { ...look };
                      ids.forEach((k) => delete next[k]);
                      commit(next);
                    }}
                  >
                    <RotateCcw />
                  </button>
                </div>
                {product && !doorSelection && (
                  <button
                    onClick={() =>
                      choose(
                        surfaces
                          .filter((s) => accepts(product, s))
                          .map((s) => s.id),
                      )
                    }
                  >
                    Select all compatible
                  </button>
                )}
                <label>
                  <input
                    type="checkbox"
                    checked={!!current.lock}
                    onChange={(e) => patch({ lock: e.target.checked })}
                  />{" "}
                  Lock for surprise
                </label>
                {on("furniture3d") && target.id === "table_top" && (
                  <>
                    {range("Move table (m)", "move", -1, 1, 0.05, 0)}
                    {range("Rotate table", "turn", -90, 90, 15, 0)}
                    <button onClick={() => patch({ hide: !current.hide })}>
                      {current.hide ? "Restore table" : "Hide table"}
                    </button>
                  </>
                )}
                {on("parametric3d") &&
                  studio.spec.source === "kitchen" &&
                  target.id === "island_top" && (
                    <SettingsSection icon={Scaling} title="Island dimensions">
                      {range("Width (m)", "width", 2.5, 3.6, 0.05, 2.8)}
                      {range("Height (m)", "height", 0.85, 1.12, 0.01, 0.96)}
                      {range("Depth (m)", "depth", 1, 1.55, 0.005, 1.215)}
                      <small>
                        Panel preview only. Verify dimensions before
                        fabrication.
                      </small>
                    </SettingsSection>
                  )}
                <hr />
                <h2>Material</h2>
                <div className="apicked">
                  {product && <img src={product.thumbnail} alt="" />}
                  <div>
                    <b>
                      {mixed
                        ? "Mixed finishes"
                        : product?.name || "Original finish"}
                    </b>
                    <small>
                      {product
                        ? product.width + " × " + product.height + " mm"
                        : target.tag}
                    </small>
                  </div>
                </div>
                {product && (
                  <>
                    <button
                      className="achoice"
                      onClick={() =>
                        select(
                          selection.includes(product.sku)
                            ? selection.filter((v) => v !== product.sku)
                            : [...selection, product.sku],
                        )
                      }
                    >
                      {selection.includes(product.sku)
                        ? "Remove from selection"
                        : "Add to selection"}
                    </button>
                    {advanced && (
                      <>
                        <label>
                          Finish
                          <select
                            aria-label="Finish"
                            value={current.finish || product.finish}
                            onChange={(e) =>
                              patch({
                                finish: e.target.value,
                                rough: undefined,
                                coat: undefined,
                              })
                            }
                          >
                            {Array.from(
                              new Set([
                                product.finish,
                                "Matte",
                                "Satin",
                                "Gloss",
                                "High gloss",
                                "Textured",
                                "Metallic",
                                "Woodgrain",
                                "Stone",
                                "Fabric",
                              ]),
                            ).map((x) => (
                              <option key={x}>{x}</option>
                            ))}
                          </select>
                        </label>
                        {range("Relief", "relief", 0, 1, 0.05, 0)}
                        <small>
                          Estimated relief and gloss. Actual finish may vary.
                        </small>
                      </>
                    )}
                    {advanced && (
                      <SettingsSection
                        icon={SlidersHorizontal}
                        title="PBR controls"
                      >
                        {range("Roughness", "rough", 0, 1, 0.01, 0.45)}
                        {range("Clearcoat", "coat", 0, 1, 0.05, 0.05)}
                        {range("Offset", "offset", 0, 1, 0.05, 0)}
                      </SettingsSection>
                    )}
                    {on("pattern") &&
                      on("pattern3d") &&
                      ["Floor", "Wall", "Kitchen Backsplash"].includes(
                        target.tag,
                      ) && (
                        <>
                          <label>
                            Layout
                            <select
                              aria-label="Layout"
                              value={current.pattern || ""}
                              onChange={(e) =>
                                patch({ pattern: e.target.value })
                              }
                            >
                              <option value="">Continuous</option>
                              {layouts.map((x) => (
                                <option key={x}>{x}</option>
                              ))}
                            </select>
                          </label>
                          {current.pattern && (
                            <>
                              {range("Grout mm", "grout", 0, 15, 0.5, 3)}
                              <label>
                                Joint color{" "}
                                <input
                                  type="color"
                                  value={current.line || "#adaba6"}
                                  onChange={(e) =>
                                    patch({ line: e.target.value })
                                  }
                                />
                              </label>
                            </>
                          )}
                        </>
                      )}
                    {range("Texture scale", "scale", 0.25, 3, 0.05, 1)}
                    {on("rotation") &&
                      (on("laminate3d") ||
                        !["Cabinet", "Wardrobe"].includes(target.tag)) &&
                      range("Grain rotation", "angle", 0, 360, 5, 0)}
                  </>
                )}
                <hr />
                <div className="studioSectionGroup">
                  <SettingsSection icon={Palette} title="Design combinations">
                    <select
                      aria-label="Style"
                      value={theme}
                      onChange={(e) => palette(e.target.value)}
                    >
                      {[
                        "Any",
                        "Warm",
                        "Cool",
                        "Neutral",
                        "Luxury",
                        "Minimal",
                        "Modern",
                        "Natural",
                        "Contrast",
                      ].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                    <button onClick={surprise}>Surprise me</button>
                  </SettingsSection>
                  {on("light3d") && (
                    <SettingsSection icon={Sun} title="Lighting studio">
                      <select
                        aria-label="Lighting preset"
                        value={light.name}
                        onChange={(e) => {
                          illuminate(lights[e.target.value]);
                          event("Lighting");
                        }}
                      >
                        {Object.keys(lights).map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                      {(["exposure", "ambient", "intensity"] as const).map(
                        (k) => (
                          <label key={k}>
                            {k}
                            <input
                              type="range"
                              min={k === "exposure" ? 0.1 : 0}
                              max={k === "exposure" ? 3 : 5}
                              step=".05"
                              value={light[k]}
                              onChange={(e) =>
                                illuminate({ ...light, [k]: +e.target.value })
                              }
                            />
                          </label>
                        ),
                      )}
                      <input
                        aria-label="Light color"
                        type="color"
                        value={light.tint}
                        onChange={(e) =>
                          illuminate({ ...light, tint: e.target.value })
                        }
                      />
                    </SettingsSection>
                  )}
                  {on("measure3d") && (
                    <SettingsSection icon={Ruler} title="Measurements">
                      <select
                        aria-label="Units"
                        value={unit}
                        onChange={(e) => {
                          units(e.target.value);
                          engine.current?.measure();
                          setMeasure("");
                        }}
                      >
                        {Object.keys(conversion).map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                      <p>
                        {target.dims
                          .map((n) => (n * conversion[unit]).toFixed(2))
                          .join(" × ")}{" "}
                        {unit}
                      </p>
                      <p>
                        {target.area.toFixed(2)} m² ·{" "}
                        {(target.area * 10.7639).toFixed(2)} ft²
                      </p>
                      <button
                        onClick={() => {
                          engine.current?.measure(
                            measure ? undefined : setMeasure,
                            conversion[unit],
                          );
                          setMeasure(measure ? "" : "Select two points");
                          open("");
                        }}
                      >
                        {measure ? "Stop measuring" : "Measure two points"}
                      </button>
                    </SettingsSection>
                  )}
                  <Tour
                    studio={studio}
                    get={() => engine.current}
                    canvas={() => canvas.current}
                  />
                </div>
                {on("estimate3d") && (
                  <button
                    className="achoice estimateAction"
                    onClick={() => showBill(true)}
                  >
                    <Calculator aria-hidden="true" />
                    Estimate quantities
                  </button>
                )}
                <hr />
                <label>
                  Quality
                  <select
                    aria-label="Quality"
                    onChange={(e) => engine.current?.quality(e.target.value)}
                  >
                    {["Auto", "Low", "Medium", "High", "Ultra"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
          </aside>
        )}
      </div>
      <nav>
        <button
          onClick={() => {
            showLeft(true);
            open(sheet === "catalog" ? "" : "catalog");
          }}
        >
          <LayoutGrid />
          Materials
        </button>
        <button
          onClick={() => {
            showRight(true);
            open(sheet === "settings" ? "" : "settings");
          }}
        >
          <SlidersHorizontal />
          Surface
        </button>
      </nav>
      {bill && (
        <Modal title="Material estimate" close={() => showBill(false)}>
          <label>
            Wastage %
            <input
              type="number"
              value={waste}
              min={0}
              max={100}
              onChange={(e) =>
                loss(Math.min(100, Math.max(0, +e.target.value)))
              }
            />
          </label>
          <label>
            Units per box
            <input
              type="number"
              min={1}
              value={pack}
              onChange={(e) => box(Math.max(1, Math.floor(+e.target.value)))}
            />
          </label>
          <small>
            Per-surface allowance, no offcut reuse. Sheet grain follows the
            chosen angle. Prices use the catalog unit price when present. Verify
            all quantities before ordering.
          </small>
          {estimate(surfaces, look, products, waste, pack).map(
            ({ s, product, count, boxes, cost }) => (
              <div key={s.id}>
                <b>
                  {s.title} · {product.name}
                </b>
                <small>
                  {product.sku} · {product.material} · {product.width} ×{" "}
                  {product.height} mm
                </small>
                {s.area.toFixed(2)} m² · {count} units · {boxes} boxes{" "}
                {on("cost3d") &&
                  cost !== undefined &&
                  " · " +
                    product.price +
                    " each · " +
                    cost.toFixed(2) +
                    " total"}
              </div>
            ),
          )}
        </Modal>
      )}
      {notice && (
        <button className="anotice" onClick={() => note("")}>
          {notice} ×
        </button>
      )}
    </main>
  );
}
