"use client";
import { VisualizerSwitch } from "./VisualizerSwitch";
import { useEffect, useState } from "react";
import {
  ChevronDown,
  Check,
  Image as Picture,
  Upload,
  Undo2,
  Redo2,
  RotateCcw,
  Contrast,
  Heart,
  Download,
  Share2,
  Maximize,
  Minimize,
  Minus,
  Plus,
  RotateCw,
  Grid2X2,
  SlidersHorizontal,
  Info,
  ChevronRight,
  Search,
  ScanLine,
  Columns2,
  Layers3,
  Eye,
  EyeOff,
  SplitSquareHorizontal,
} from "lucide-react";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";
import { useStudio } from "@/lib/store";
import {
  type Catalog,
  type Design,
  type Finish,
  type Product,
  type Room,
  compatible,
  finishFor,
} from "@/lib/types";
import { CatalogPanel } from "./Catalog";
import Viewport from "./Viewport";
import { Settings } from "./Settings";
import { Editor, Uploader } from "./Editor";
import { clientEndpoint, studioPath, DEFAULT } from "@/lib/permissions";
import { flatten } from "@/lib/renderer";

export function Brand({ name }: { name: string }) {
  return (
    <div className="brand">
      <svg viewBox="0 0 34 36" fill="currentColor">
        <path d="M2 10 17 1 32 10 17 19Z" />
        <path d="M2 14 15.3 22V35L2 27Z" />
        <path d="M18.7 22 32 14V21L18.7 29Z" opacity=".67" />
      </svg>
      {name}
    </div>
  );
}
function save(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}
export default function Studio({
  disabled = [],
  catalog,
  slug = DEFAULT,
  embedded = false,
  shared,
}: {
  embedded?: boolean;
  catalog: Catalog;
  disabled?: string[];
  slug?: string;
  shared?: { room: Room; design: Design };
}) {
  const { products, rooms, config } = catalog;
  const on = (key: string) => !disabled.includes(key);
  const canUpload = on("upload") && on("editor");
  const {
    room,
    active,
    design,
    load,
    select,
    change,
    undo,
    redo,
    past,
    future,
  } = useStudio();
  const [edit, draft] = useState<Room>(),
    [warning, warn] = useState("");
  const [modal, show] = useState(""),
    [panel, pop] = useState(""),
    [only, setOnly] = useState(false),
    [favorites, fav] = useState<string[]>([]),
    [zoom, magnify] = useState(1),
    [full, screen] = useState(false),
    [markers, mark] = useState(true);
  const [compare, mode] = useState(""),
    [snapshot, snap] = useState<Design>({}),
    [drawer, expand] = useState(false),
    [category, filter] = useState("All"),
    [query, search] = useState(""),
    [busy, wait] = useState(""),
    [hd, format] = useState(false),
    [branding, brand] = useState(false),
    [link, url] = useState(""),
    [notice, msg] = useState("");
  const s = room?.surfaces.find((x) => x.id === active),
    f = design[active],
    p = products.find((x) => x.sku === f?.sku);
  function close() {
    show("");
    msg("");
    draft(undefined);
    warn("");
  }
  function choose(r: Room) {
    load(r);
    setOnly(false);
    search("");
    filter("All");
    mode("");
    pop("");
    magnify(1);
    close();
    expand(false);
  }
  function togglePanel(k: string) {
    pop(panel === k ? "" : k);
  }
  useEffect(() => {
    const params = new URLSearchParams(location.search),
      sku = params.get("product") || config.defaultProduct;
    const wanted = products.find((x) => x.sku === sku);
    const r =
      rooms.find(
        (r) =>
          r.id === (params.get("room") || config.defaultRoom) ||
          r.slug === params.get("room"),
      ) ??
      (wanted &&
        rooms.find((r) => r.surfaces.some((s) => compatible(wanted, s)))) ??
      rooms[0];
    if (shared) load(shared.room, undefined, shared.design);
    else if (r)
      load(
        r,
        products.find((x) => x.sku === sku) ??
          (!sku
            ? products.find((x) => r.surfaces.some((s) => compatible(x, s)))
            : undefined),
      );
    try {
      fav(
        JSON.parse(
          localStorage.getItem(
            slug === DEFAULT ? "forma-likes" : "forma-likes-" + slug,
          ) || "[]",
        ),
      );
    } catch {}
    const sync = () => screen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [catalog, shared, load, rooms, products]);
  useEffect(() => {
    url("");
  }, [design, room]);
  useEffect(() => {
    if (window === parent || !location.pathname.startsWith("/embed/")) return;
    const receive = (event: MessageEvent) => {
      if (
        event.source !== parent ||
        !config.origins.includes(event.origin) ||
        event.data?.type !== "forma:product"
      )
        return;
      const target = products.find((item) => item.sku === event.data.sku);
      if (target && s && compatible(target, s)) apply(target);
    };
    window.addEventListener("message", receive);
    if (p)
      for (const origin of config.origins)
        parent.postMessage({ type: "forma:selection", sku: p.sku }, origin);
    return () => window.removeEventListener("message", receive);
  }, [config, products, p, s, design]);
  function toggle(sku: string) {
    const a = favorites.includes(sku)
      ? favorites.filter((v) => v !== sku)
      : [...favorites, sku];
    fav(a);
    try {
      localStorage.setItem(
        slug === DEFAULT ? "forma-likes" : "forma-likes-" + slug,
        JSON.stringify(a),
      );
    } catch {}
  }
  function update(patch: Partial<Finish>) {
    change({ ...design, [active]: { ...f, ...patch } });
  }
  function apply(product: Product) {
    change({
      ...design,
      [active]: { ...finishFor(product), ...s?.defaults, sku: product.sku },
    });
    expand(false);
  }
  function pick(id: string) {
    select(id);
    pop("");
    if (id !== active) setOnly(false);
  }
  if (!room || !s)
    return (
      <div className="empty">
        {rooms.length ? "Opening studio…" : "No rooms published."}
      </div>
    );
  const viewport = {
    room,
    products,
    design,
    active,
    select: pick,
    markers,
    zoom,
  };
  async function download(ext: string) {
    wait("Preparing export…");
    try {
      const output = await flatten(
        room!,
        design,
        products,
        hd && on("hd"),
        config.watermark
          ? config.watermarkText || config.brand
          : branding
            ? config.brand
            : "",
      );
      save(
        output.toDataURL("image/" + ext, 0.97),
        "forma-room." + (ext === "jpeg" ? "jpg" : ext),
      );
      close();
    } catch {
      msg("Unable to render export. Check WebGL and try again.");
    } finally {
      wait("");
    }
  }
  async function share() {
    wait("Creating link…");
    try {
      const res = await fetch(clientEndpoint("share"), {
        method: "POST",
        body: JSON.stringify({ room, design }),
      });
      if (!res.ok) throw Error();
      url(
        location.origin + studioPath(slug) + "?share=" + (await res.json()).id,
      );
    } catch {
      msg("Unable to create a link. Check the server and photo size.");
    } finally {
      wait("");
    }
  }
  const isSlider = compare === "slider",
    side = compare === "side";
  return (
    <main
      className="studio"
      style={{ "--blue": config.primary } as React.CSSProperties}
    >
      <nav className="top">
        <a
          href={embedded ? undefined : "/user/" + slug}
          title={embedded ? undefined : "User panel"}
        >
          {config.logo ? (
            <img
              alt={config.brand}
              src={config.logo}
              style={{ maxWidth: 145, maxHeight: 40 }}
            />
          ) : (
            <Brand name={config.brand} />
          )}
        </a>
        <i />
        {on("studio3d") && (
          <VisualizerSwitch slug={slug} to="3D" embedded={embedded} />
        )}
        <Button title="Change room" onClick={() => show("Change room")}>
          <Picture />
          <span>Change room</span>
          <ChevronDown className="chev" />
        </Button>
        {canUpload && (
          <Button title="Upload room" onClick={() => show("Upload room")}>
            <Upload />
            <span>Upload room</span>
          </Button>
        )}
        <div className="spacer" />
        <Button size="icon" title="Undo" disabled={!past.length} onClick={undo}>
          <Undo2 />
        </Button>
        <Button
          size="icon"
          title="Redo"
          disabled={!future.length}
          onClick={redo}
        >
          <Redo2 />
        </Button>
        <Button
          size="icon"
          title="Reset"
          onClick={() => {
            change({});
            magnify(1);
            mode("");
            pop("");
          }}
        >
          <RotateCcw />
        </Button>
        <div className="spacer" />
        <Button
          disabled={!on("compare")}
          title="Compare"
          aria-pressed={!!compare}
          onClick={() => {
            if (compare) mode("");
            else {
              pop("");
              mode("slider");
            }
          }}
        >
          <SplitSquareHorizontal />
          <span>Compare</span>
        </Button>
        <i />
        <Button
          size="icon"
          aria-pressed={only}
          disabled={!on("favorites")}
          title="Favorites"
          onClick={() => {
            setOnly(!only);
            expand(true);
          }}
        >
          <Heart />
        </Button>
        <Button
          size="icon"
          disabled={!on("download")}
          title="Download"
          onClick={() => show("Download")}
        >
          <Download />
        </Button>
        <Button
          variant="default"
          disabled={!on("share")}
          title="Share"
          onClick={() => show("Share design")}
        >
          <Share2 />
          <span>Share</span>
        </Button>
      </nav>
      <div className="workspace">
        <aside
          onClick={(e) => {
            if ((e.target as HTMLElement).closest(".filterbutton"))
              expand(true);
          }}
          className={drawer ? "expanded" : ""}
        >
          <button
            className="handle"
            aria-label="Toggle drawer"
            onClick={() => expand(!drawer)}
          >
            <div />
          </button>
          <CatalogPanel
            key={room.id + active + String(only)}
            products={products}
            surface={s}
            sku={p?.sku}
            apply={apply}
            favorites={favorites}
            toggle={on("favorites") ? toggle : undefined}
            only={only}
            setOnly={setOnly}
          />
        </aside>
        <section className="stage">
          <div className="scene">
            {side ? (
              <div className="pair h-full">
                <Viewport
                  {...viewport}
                  design={snapshot}
                  markers={false}
                  select={undefined}
                  fit
                />
                <Viewport {...viewport} fit />
              </div>
            ) : (
              <Viewport {...viewport} compare={isSlider} />
            )}
            {!compare ? (
              <>
                <div className="surface">
                  <Button onClick={() => togglePanel("surface")}>
                    <Layers3 />
                    {s.name}
                    <ChevronDown className="chev" />
                  </Button>
                  {panel === "surface" && (
                    <section className="menu">
                      {room.surfaces.map((a) => (
                        <Button key={a.id} onClick={() => pick(a.id)}>
                          {a.name}
                          {active === a.id && <Check />}
                        </Button>
                      ))}
                      <Button
                        onClick={() => {
                          mark(!markers);
                          pop("");
                        }}
                      >
                        {markers ? <EyeOff /> : <Eye />}
                        {markers ? "Hide" : "Show"} markers
                      </Button>
                      <Button
                        disabled={!on("editor")}
                        onClick={() => {
                          show("Edit surfaces");
                          pop("");
                        }}
                      >
                        <ScanLine />
                        Edit surfaces
                      </Button>
                    </section>
                  )}
                </div>
                <Button
                  size="icon"
                  className="maximize"
                  title="Full screen"
                  onClick={() =>
                    document.fullscreenElement
                      ? document.exitFullscreen()
                      : document.documentElement.requestFullscreen?.()
                  }
                >
                  {full ? <Minimize /> : <Maximize />}
                </Button>
              </>
            ) : (
              <div className="comparison">
                <Button
                  onClick={() => {
                    if (isSlider) snap(design);
                    mode(side ? "slider" : "side");
                  }}
                >
                  <Columns2 />
                  {side ? "Slider" : "Side by side"}
                </Button>
                <Button onClick={() => mode("")}>Done</Button>
              </div>
            )}
            {side && <p className="caption">Saved · Live selection</p>}
            {!compare && (
              <div className="controls">
                <Button
                  size="icon"
                  title="Zoom out"
                  disabled={zoom <= 1}
                  onClick={() => magnify(zoom - 0.25)}
                >
                  <Minus />
                </Button>
                <button className="percent" onClick={() => magnify(1)}>
                  {zoom * 100}%
                </button>
                <Button
                  title="Zoom in"
                  size="icon"
                  disabled={zoom >= 3}
                  onClick={() => magnify(zoom + 0.25)}
                >
                  <Plus />
                </Button>
                <i />
                <Button
                  title="Rotate 90°"
                  disabled={!p || !on("rotation")}
                  onClick={() => update({ angle: (f.angle + 90) % 360 })}
                >
                  <RotateCw />
                  <span>Rotate</span>
                </Button>
                <Button
                  title="Layout"
                  disabled={!p || !on("pattern")}
                  aria-pressed={panel === "layout"}
                  onClick={() => togglePanel("layout")}
                >
                  <Grid2X2 />
                  <span>Layout</span>
                </Button>
                <Button
                  title="Settings"
                  disabled={!p}
                  aria-pressed={panel === "settings"}
                  onClick={() => togglePanel("settings")}
                >
                  <SlidersHorizontal />
                  <span>Settings</span>
                </Button>
              </div>
            )}
            {p && f && (panel === "layout" || panel === "settings") && (
              <Settings
                layout={panel === "layout"}
                close={() => pop("")}
                f={f}
                update={update}
                all={
                  p.application.includes("Wall")
                    ? () => {
                        change({
                          ...design,
                          ...Object.fromEntries(
                            room.surfaces
                              .filter((t) => t.name.includes("Wall"))
                              .map((t) => [t.id, f]),
                          ),
                        });
                        pop("");
                      }
                    : undefined
                }
              />
            )}
          </div>
          <footer>
            {p ? (
              <>
                <img src={p.thumbnail} alt="" />
                <div className="identity">
                  <strong>{p.name}</strong>
                  <small>{p.sku}</small>
                </div>
                <i />
                <div>
                  <small>Material</small>
                  {p.material}
                </div>
                <div>
                  <small>Size</small>
                  {f.width} × {f.height} mm
                </div>
                <div>
                  <small>Finish</small>
                  {p.finish}
                </div>
                <div className="spacer" />
                <Button
                  variant="outline"
                  title="Product details"
                  onClick={() => show("Product details")}
                >
                  <Info />
                  <span>Product details</span>
                  <ChevronRight className="chev" />
                </Button>
              </>
            ) : (
              <>
                <Layers3 />
                {s.name} · Original surface
                <div className="spacer" />
                <Button
                  variant="outline"
                  onClick={() => {
                    setOnly(false);
                    expand(true);
                    document
                      .querySelector<HTMLInputElement>(".search input")
                      ?.focus();
                  }}
                >
                  Browse materials
                </Button>
              </>
            )}
          </footer>
        </section>
      </div>
      {modal && (
        <Dialog
          title={modal}
          onClose={close}
          wide={["Change room", "Edit surfaces"].includes(modal)}
        >
          {modal === "Upload room" && (
            <Uploader
              limit={config.uploadMB}
              done={(r, warning) => {
                draft(r);
                warn(warning);
                show("Edit surfaces");
              }}
            />
          )}
          {modal === "Edit surfaces" && (
            <Editor
              initial={edit ?? room}
              warning={warning}
              products={products}
              done={(r) => {
                if (edit) choose(r);
                else {
                  load(
                    r,
                    undefined,
                    Object.fromEntries(
                      Object.entries(design).filter(([id, f]) =>
                        r.surfaces.some(
                          (a) =>
                            a.id === id &&
                            products.some(
                              (p) => p.sku === f.sku && compatible(p, a),
                            ),
                        ),
                      ),
                    ),
                  );
                  close();
                }
              }}
            />
          )}
          {modal === "Enquire" && p && (
            <form
              className="form"
              onSubmit={async (e) => {
                e.preventDefault();
                const fields = Object.fromEntries(
                  new FormData(e.currentTarget),
                );
                wait("Sending…");
                try {
                  const r = await fetch(clientEndpoint("enquiry"), {
                    method: "POST",
                    body: JSON.stringify({ ...fields, sku: p.sku }),
                  });
                  msg(r.ok ? "Enquiry received." : "Could not save enquiry.");
                } catch {
                  msg("Connection lost");
                } finally {
                  wait("");
                }
              }}
            >
              <strong>
                {p.name} · {p.sku}
              </strong>
              <input name="name" placeholder="Your name" required />
              <input type="email" name="email" placeholder="Email" required />
              <textarea
                name="message"
                required
                minLength={2}
                placeholder="How can we help?"
              />
              <Button
                type="submit"
                variant="default"
                disabled={!!busy || notice === "Enquiry received."}
              >
                Send enquiry
              </Button>
            </form>
          )}
          {modal === "Change room" && (
            <>
              <div className="row">
                <label className="search grow">
                  <Search />
                  <input
                    type="search"
                    placeholder="Search rooms"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                {canUpload && (
                  <Button onClick={() => show("Upload room")}>
                    <Upload /> Upload room
                  </Button>
                )}
              </div>
              <div className="chips wrap">
                {["All", ...new Set(rooms.map((r) => r.category))].map((c) => (
                  <button
                    className={c === category ? "current" : ""}
                    key={c}
                    onClick={() => filter(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              {!rooms.some(
                (r) =>
                  (category === "All" || category === r.category) &&
                  (r.name + " " + r.category)
                    .toLowerCase()
                    .includes(query.toLowerCase()),
              ) && <p>No rooms match. Try another category or search.</p>}
              <div className="rooms">
                {rooms
                  .filter(
                    (r) =>
                      (category === "All" || category === r.category) &&
                      (r.name + " " + r.category)
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                  )
                  .map((r) => (
                    <button key={r.id} onClick={() => choose(r)}>
                      <img loading="lazy" src={r.thumbnail || r.image} alt="" />
                      {r.name}
                      <small>{r.category}</small>
                    </button>
                  ))}
              </div>
            </>
          )}
          {modal === "Product details" && p && (
            <div className="form">
              <img className="detail" src={p.textures[0]} alt="" />
              <h2>{p.name}</h2>
              <p>{p.description}</p>
              {Object.entries({
                SKU: p.sku,
                Brand: p.brand,
                Collection: p.collection,
                Material: p.material,
                Finish: p.finish,
                Dimensions:
                  [p.width, p.height, p.thickness].join(" × ") + " mm",
                Application: p.application.join(", "),
                Price: p.price,
              }).map(
                ([k, v]) =>
                  v != null && (
                    <div className="row" key={k}>
                      <small>{k}</small>
                      {v}
                    </div>
                  ),
              )}
              {p.url && (
                <a href={p.url} target="_blank" rel="noreferrer">
                  View product
                </a>
              )}
              <Button
                disabled={!on("enquiry")}
                variant="default"
                onClick={() => show("Enquire")}
              >
                Enquire about this product
              </Button>
            </div>
          )}
          {modal === "Download" && (
            <div className="form">
              <label>
                Image size
                <select value={+hd} onChange={(e) => format(!!+e.target.value)}>
                  <option value="0">Original dimensions</option>
                  {on("hd") && (
                    <option value="1">1920 × 1080 · fit with margins</option>
                  )}
                </select>
              </label>
              <label className="row">
                Include {config.brand} branding
                <input
                  type="checkbox"
                  disabled={!!config.watermark}
                  checked={!!config.watermark || branding}
                  onChange={(e) => brand(e.target.checked)}
                />
              </label>
              <div className="pair">
                {["jpeg", "png"].map((ext) => (
                  <Button
                    disabled={!!busy}
                    key={ext}
                    variant="default"
                    onClick={() => download(ext)}
                  >
                    <Download />
                    {ext.toUpperCase()}
                  </Button>
                ))}
              </div>
              <Button
                onClick={() =>
                  save(
                    "data:application/json;charset=utf-8," +
                      encodeURIComponent(
                        JSON.stringify(
                          room.surfaces.map((a) => ({
                            surface: a.name,
                            settings: design[a.id],
                            product: products.find(
                              (p) => p.sku === design[a.id]?.sku,
                            ),
                          })),
                          null,
                          2,
                        ),
                      ),
                    "materials.json",
                  )
                }
              >
                Save product information
              </Button>
            </div>
          )}
          {modal === "Share design" && (
            <div className="form">
              <p>
                Anyone with the link can view this room and its materials,
                including your uploaded photo. Links expire after{" "}
                {config.retention} days.
              </p>
              {link ? (
                <>
                  <input readOnly value={link} />
                  <Button
                    variant="default"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(link);
                        msg("Copied link");
                      } catch {
                        msg("Select the link above to copy it.");
                      }
                    }}
                  >
                    Copy link
                  </Button>
                  <a
                    style={{ display: on("whatsapp") ? undefined : "none" }}
                    href={"https://wa.me/?text=" + encodeURIComponent(link)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Share on WhatsApp
                  </a>
                </>
              ) : (
                <Button variant="default" disabled={!!busy} onClick={share}>
                  Create share link
                </Button>
              )}
            </div>
          )}
          {busy || notice ? <p role="status">{busy || notice}</p> : null}
        </Dialog>
      )}
    </main>
  );
}
