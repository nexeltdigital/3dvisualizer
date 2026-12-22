import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Save,
  Camera,
  Download,
  Share2,
  Columns2,
  Send,
  Bookmark,
  Trash2,
  Copy,
  Link2,
  Shuffle,
  X,
} from "lucide-react";
import type { Engine } from "@/lib/atelier/engine";
import {
  daylight,
  views,
  type Project,
  type Look,
  type StudioProps,
  type Surface3,
} from "@/lib/atelier/model";
import { LiveCompare } from "./LiveCompare";
import { download, report, pdf } from "@/lib/atelier/exports";
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog className="amodal" ref={ref} onCancel={close}>
      <div className="arow">
        <h2>{title}</h2>
        <button title="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
type Local = { item: Project; photo: string; id: string };
export function Projects({
  host,
  catalogTools,
  studio,
  getEngine,
  parts,
  look,
  replace,
  light,
  setLight,
  surprise,
  event,
  selection,
  select,
}: {
  host: HTMLElement;
  catalogTools: HTMLElement | null;
  studio: StudioProps;
  getEngine: () => Engine | null;
  parts: Surface3[];
  look: Look;
  replace: (l: Look) => void;
  light: Project["light"];
  setLight: (l: Project["light"]) => void;
  surprise: () => void;
  event: (k: string) => void;
  selection: string[];
  select: (s: string[]) => void;
}) {
  const { scene, products, initial, slug, disabled, brand, watermark } = studio,
    on = (k: string) => !disabled.includes(k);
  const [state, store] = useState<Project>(
    initial || {
      title: "My " + scene,
      version: 1,
      revision: studio.spec.revision,
      scene,
      selection: [],
      looks: [{}, {}],
      names: ["Look A", "Look B"],
      active: 0,
      pose: views.Entry,
      light: daylight,
    },
  );
  const [modal, show] = useState(""),
    [message, note] = useState(""),
    [photos, setPhotos] = useState<string[]>([]),
    [busy, wait] = useState(false),
    [slider, slide] = useState(50),
    [split, divide] = useState(false);
  const [library, save] = useState<Local[]>([]),
    [width, res] = useState(Math.min(studio.limit, 1280)),
    [link, share] = useState(""),
    [remove, key] = useState("");
  const storage =
    "forma.3d." + slug + "." + scene + ".v" + studio.spec.revision;
  // Live A/B is a scratch pair. Keeping one updates only the current
  // project slot and leaves other saved or named designs untouched.
  function savedPair(item?: Project) {
    if (
      item?.divider === undefined ||
      !on("compare") ||
      !on("compare3d") ||
      item.looks.length < 2 ||
      item.active > 1
    )
      return null;
    return {
      editing: item.active as 0 | 1,
      other: item.looks[1 - item.active],
      start: item.divider,
    };
  }
  const [session, setSession] = useState<{
    editing: 0 | 1;
    other: Look;
    start?: number;
  } | null>(() => savedPair(initial));
  const [restoreId, reloadCompare] = useState(0);
  const active = state.active,
    storedLooks = state.looks.map((l, i) => (i === active ? look : l)),
    pair = session
      ? session.editing === 1
        ? [session.other, look]
        : [look, session.other]
      : null,
    looks = pair ? [...pair, ...storedLooks.slice(2)] : storedLooks,
    title = state.title.trim() || "Untitled",
    path = "/v/" + slug + "/3d/" + scene;
  function project(): Project {
    return {
      ...state,
      divider: session ? getEngine()?.divider() : undefined,
      ...(session
        ? {
            active: session.editing,
            names: ["Look A", "Look B", ...state.names.slice(2)],
          }
        : {}),
      title,
      looks,
      selection,
      pose: getEngine()?.pose() || views.Entry,
      light,
    };
  }
  function open(name: string) {
    note("");
    show(name);
    setPhotos([]);
    divide(false);
  }
  function restore(item: Project) {
    reloadCompare((id) => id + 1);
    setSession(savedPair(item));
    store(item);
    replace(item.looks[item.active]);
    setLight(item.light);
    select(item.selection);
    getEngine()?.view(item.pose, false);
    open("");
  }
  useEffect(() => {
    try {
      save(JSON.parse(localStorage.getItem(storage) || "[]"));
    } catch {}
  }, [storage]);
  function persist(next: Local[]) {
    localStorage.setItem(storage, JSON.stringify(next));
    save(next);
  }
  async function post(action: string, extra: object = {}) {
    const response = await fetch("/api/atelier/" + slug, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, project: project(), ...extra }),
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || "Unable to save");
    return data;
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    wait(true);
    note("");
    try {
      await fn();
    } catch (e) {
      note(e instanceof Error ? e.message : "Please try again.");
    } finally {
      wait(false);
    }
  }
  async function captures(group: Look[], w = width, format = "png") {
    const engine = getEngine()!;
    const images: string[] = [];
    try {
      const splitImage = !!session && group.length === 1 && !!pair;
      if (splitImage)
        await engine.compare(session.other, session.editing === 1);
      for (const l of group) {
        await engine.look(l);
        images.push(
          engine.capture(w, format, watermark ? brand : "", splitImage),
        );
      }
    } finally {
      await engine.look(look);
    }
    return images;
  }
  function preview(name: string) {
    open(name);
    event(name === "Compare" ? "Compare" : "Render");
    run(async () => {
      setPhotos(
        await captures(
          name === "Compare" ? looks : [look],
          name === "Compare" ? 840 : width,
        ),
      );
      if (name !== "Compare") event("Rendered");
    });
  }
  function update(next: Look[], at: number, names = state.names) {
    store({ ...state, looks: next, active: at, names });
    replace(next[at]);
    setPhotos([]);
    note("");
  }
  function startCompare() {
    event("Compare");
    setSession({ editing: 1, other: look });
    replace({ ...look });
  }
  function keep(i: 0 | 1) {
    if (!pair) return;
    if (session?.editing !== i) replace(pair[i]);
    setSession(null);
  }
  function manageLooks() {
    if (!pair || !session) return;
    setSession(null);
    store({
      ...state,
      looks,
      active: session.editing,
      names: ["Look A", "Look B", ...state.names.slice(2)],
    });
    setTo(1 - session.editing);
    preview("Compare");
  }
  const [to, setTo] = useState(1);
  const right = to !== active && to < looks.length ? to : active === 0 ? 1 : 0;
  return (
    <>
      <button onClick={() => open("Rooms")} title="Rooms">
        <BoxIcon /> <span>Rooms</span>
      </button>
      <button onClick={() => open("Projects")} title="Save project">
        <Save />
        <span>Save</span>
      </button>
      {on("compare") && on("compare3d") && (
        <button
          title="Compare looks"
          aria-pressed={!!session}
          onClick={() => (session ? keep(session.editing) : startCompare())}
        >
          <Columns2 />
          <span>Compare</span>
        </button>
      )}
      {session && pair && host && getEngine() && (
        <LiveCompare
          key={restoreId}
          start={session.start}
          host={host}
          catalog={catalogTools}
          engine={getEngine()!}
          editing={session.editing}
          other={session.other}
          edit={(i) => {
            if (i === session.editing) return;
            setSession({ ...session, editing: i, other: look });
            replace(session.other);
          }}
          copy={() => {
            if (session.editing === 1) replace({ ...session.other });
            else setSession({ ...session, other: { ...look } });
          }}
          swap={() => {
            setSession({ ...session, other: look });
            replace(session.other);
          }}
          keep={keep}
          manage={manageLooks}
          problem={() => {
            keep(session.editing);
            open("Compare");
            note(
              "Unable to load a comparison texture. Choose another material.",
            );
          }}
        />
      )}
      {on("static3d") && studio.limit > 0 && (
        <button title="Static render" onClick={() => preview("Static render")}>
          <Camera />
        </button>
      )}
      {on("share") && (
        <button title="Share design" onClick={() => open("Share")}>
          <Share2 />
          <span>Share</span>
        </button>
      )}
      {on("download") && studio.limit > 0 && (
        <button
          title="Export"
          onClick={() => open("Export")}
          className="asolid"
        >
          <Download />
          <span>Export</span>
        </button>
      )}
      {modal && (
        <Modal
          title={modal}
          close={() => {
            if (!busy) open("");
          }}
        >
          {modal === "Rooms" && (
            <>
              {studio.directory.map((r) => (
                <a
                  className="alink"
                  key={r.slug}
                  href={
                    (studio.embedded ? "/embed/" : "/v/") +
                    slug +
                    "/3d/" +
                    r.slug
                  }
                >
                  <BoxIcon />
                  {r.title}
                  <small>{r.category}</small>
                </a>
              ))}
              <button
                onClick={() => {
                  surprise();
                  open("");
                }}
              >
                <Shuffle />
                Surprise me
              </button>
              <button
                onClick={() => {
                  replace({});
                  setLight(studio.spec.lighting);
                  getEngine()?.view(studio.spec.camera);
                  open("");
                }}
              >
                Reset room
              </button>
              {on("showroom3d") && !studio.embedded && (
                <a href={"/v/" + slug + "/showroom"}>Virtual showroom</a>
              )}
              {on("compare") && on("compare3d") && (
                <button
                  onClick={() => (session ? manageLooks() : preview("Compare"))}
                >
                  <Columns2 />
                  Manage saved looks
                </button>
              )}
              <a href={studioPath(slug)}>Back to 2D</a>
            </>
          )}
          {modal === "Compare" && (
            <>
              <div className="abuttons">
                {looks.map((_, i) => (
                  <button
                    disabled={busy}
                    key={i}
                    aria-pressed={active === i}
                    onClick={() => {
                      update(looks, i);
                      open("");
                    }}
                  >
                    Edit {state.names[i]}
                  </button>
                ))}
              </div>
              {photos.length > 0 ? (
                <div className={split ? "asplit" : "acompare"}>
                  {photos.slice(0, split ? 2 : 4).map((photo, i) => (
                    <figure
                      key={i}
                      style={
                        split && i === 1
                          ? { clipPath: "inset(0 0 0 " + slider + "%)" }
                          : {}
                      }
                    >
                      <img alt={state.names[i]} src={photo} />
                      <figcaption>{state.names[i]}</figcaption>
                    </figure>
                  ))}
                </div>
              ) : (
                !busy && (
                  <button onClick={() => preview("Compare")}>
                    Refresh comparison
                  </button>
                )
              )}
              {split && (
                <input
                  type="range"
                  aria-label="Comparison slider"
                  value={slider}
                  onChange={(e) => slide(+e.target.value)}
                />
              )}
              <div className="abuttons">
                {on("four3d") && looks.length < 4 && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      update([...looks, { ...look }], active, [
                        ...state.names,
                        "Look " + "ABCD"[looks.length],
                      ])
                    }
                  >
                    Duplicate look
                  </button>
                )}
                {looks.length > 2 && (
                  <>
                    <select
                      aria-label="Other look"
                      value={right}
                      onChange={(e) => setTo(+e.target.value)}
                    >
                      {state.names.map(
                        (name, i) =>
                          i !== active && (
                            <option key={i} value={i}>
                              {name}
                            </option>
                          ),
                      )}
                    </select>
                    <button
                      onClick={() =>
                        update(
                          looks.filter((_, i) => i !== active),
                          0,
                          state.names.filter((_, i) => i !== active),
                        )
                      }
                    >
                      Delete active look
                    </button>
                  </>
                )}
                <button
                  onClick={() => {
                    const name = prompt(
                      "Look name",
                      state.names[active],
                    )?.trim();
                    if (name)
                      store({
                        ...state,
                        names: state.names.map((n, i) =>
                          i === active ? name.slice(0, 40) : n,
                        ),
                      });
                  }}
                >
                  Rename look
                </button>
                <button onClick={() => divide(!split)}>
                  {split ? "Side by side" : "A/B slider"}
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    const next = [...looks];
                    next[right] = look;
                    update(next, active);
                    note("Copied");
                  }}
                >
                  <Copy />
                  Copy {state.names[active]} to {state.names[right]}
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    const next = [...looks];
                    next[active] = looks[right];
                    next[right] = look;
                    update(next, active);
                    note("Swapped");
                  }}
                >
                  Swap looks
                </button>
                <button onClick={() => open("")}>
                  Keep {state.names[active]}
                </button>
              </div>
            </>
          )}
          {modal === "Projects" && (
            <>
              <label>
                Project name
                <input
                  maxLength={90}
                  value={state.title}
                  onChange={(e) => store({ ...state, title: e.target.value })}
                />
              </label>
              <button
                className="asolid"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    persist(
                      [
                        {
                          item: project(),
                          photo: (await captures([look], 300, "jpeg"))[0],
                          id: crypto.randomUUID(),
                        },
                        ...library,
                      ].slice(0, 18),
                    );
                    event("Saved");
                    note("Saved on this device");
                  })
                }
              >
                <Save />
                Save a copy
              </button>
              <small>
                Up to 18 recent designs in this browser for this room. Anyone
                using this browser profile can open them.
              </small>
              {library.map((x) => (
                <div key={x.id} className="arow">
                  <button onClick={() => restore(x.item)}>
                    <img alt="" width={80} src={x.photo} />
                    {x.item.title}
                  </button>
                  <button
                    title="Remove saved copy"
                    onClick={() =>
                      persist(library.filter((d) => d.id !== x.id))
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
              <h2>Selected products</h2>
              {selection.map((s) => (
                <button
                  key={s}
                  onClick={() => select(selection.filter((x) => x !== s))}
                >
                  {s} · {products.find((p) => p.sku === s)?.name} <X />
                </button>
              ))}
              {on("enquiry") && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = Object.fromEntries(
                      new FormData(e.currentTarget),
                    );
                    run(async () => {
                      const sku =
                        selection[0] ||
                        Object.values(look).find((v) => v.sku)?.sku ||
                        parts.find(
                          (v) => v.sku && products.some((p) => p.sku === v.sku),
                        )?.sku;
                      if (!sku) throw Error("Choose a product first");
                      if (
                        !selection.length &&
                        !Object.values(look).some((v) => v.sku)
                      )
                        select([sku]);
                      await post("enquiry", {
                        consent: form.consent === "on",
                        contact: {
                          sku,
                          ...form,
                          message: form.request + " · " + form.message,
                        },
                      });
                      note("Enquiry submitted");
                    });
                  }}
                >
                  <h2>Contact {brand}</h2>
                  <select name="request">
                    {[
                      "Request quotation",
                      "Request sample",
                      "Contact dealer",
                      "Contact manufacturer",
                      "Request callback",
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                  <input name="name" placeholder="Your name" required />
                  <input
                    name="email"
                    type="email"
                    placeholder="Email address"
                    required
                  />
                  <input
                    name="message"
                    placeholder="Message or callback number"
                    required
                    maxLength={1600}
                  />
                  <label>
                    <input type="checkbox" name="consent" required /> Send my
                    details and design to {brand}.
                  </label>
                  <button disabled={busy}>
                    <Send />
                    Submit enquiry
                  </button>
                </form>
              )}
            </>
          )}
          {modal === "Share" && (
            <>
              <p>
                Anyone with the link can open this snapshot until it expires.
                Keep this tab open to revoke it.
              </p>
              <button
                disabled={busy || !!link}
                className="asolid"
                onClick={() =>
                  run(async () => {
                    const data = await post("share");
                    key(data.remove);
                    share(location.origin + path + "?project=" + data.token);
                    note(
                      "Expires " + new Date(data.expires).toLocaleDateString(),
                    );
                  })
                }
              >
                <Link2 />
                Create link
              </button>
              {link && (
                <>
                  <input readOnly aria-label="Project link" value={link} />
                  <div className="abuttons">
                    <button
                      onClick={() =>
                        run(async () => {
                          await navigator.clipboard.writeText(link);
                          note("Copied");
                        })
                      }
                    >
                      Copy link
                    </button>
                    <a href={"mailto:?body=" + encodeURIComponent(link)}>
                      Email
                    </a>
                    {on("whatsapp") && (
                      <a
                        href={"https://wa.me/?text=" + encodeURIComponent(link)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        WhatsApp
                      </a>
                    )}
                    {typeof navigator.share === "function" && (
                      <button onClick={() => navigator.share({ url: link })}>
                        Share via device
                      </button>
                    )}
                    <button
                      onClick={() =>
                        run(async () => {
                          await post("revoke", {
                            token: link.split("=")[1],
                            remove,
                          });
                          share("");
                          note("Link revoked");
                        })
                      }
                    >
                      Revoke link
                    </button>
                  </div>
                </>
              )}
            </>
          )}
          {modal === "Static render" && photos[0] && (
            <>
              <img src={photos[0]} alt="Current design" />
              <small>Browser render · current view</small>
              {on("download") && studio.limit > 0 && (
                <a
                  href={photos[0]}
                  onClick={() => event("Downloaded")}
                  download={title + ".png"}
                >
                  Save PNG
                </a>
              )}
            </>
          )}
          {modal === "Export" && (
            <>
              <label>
                Render width
                <select value={width} onChange={(e) => res(+e.target.value)}>
                  {[
                    Math.min(1280, studio.limit),
                    ...(on("hd") ? [1920, 2048, 3840] : []),
                  ]
                    .filter((n) => n > 0 && n <= studio.limit)
                    .map((w) => (
                      <option key={w} value={w}>
                        {w} px
                      </option>
                    ))}
                </select>
              </label>
              <div className="abuttons">
                {["PNG", "JPEG", "WebP", "PDF", "TXT", "JSON", "CSV"].map(
                  (t) => (
                    <button
                      key={t}
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const k = t.toLowerCase(),
                            item = project();
                          const result =
                            k === "pdf"
                              ? await pdf(
                                  item,
                                  brand,
                                  await captures(
                                    looks,
                                    Math.min(studio.limit, 1280),
                                    "jpeg",
                                  ),
                                  parts,
                                  products,
                                )
                              : ["txt", "json", "csv"].includes(k)
                                ? report(item, parts, products, k)
                                : (await captures([look], width, k))[0];
                          download(title + "." + k, result);
                          event("Downloaded");
                          note("Export generated");
                        })
                      }
                    >
                      {t}
                    </button>
                  ),
                )}
              </div>
              <small>
                {session
                  ? "Images include the current split."
                  : "Images use the current camera."}{" "}
                The PDF includes every look and the material schedule.
              </small>
            </>
          )}
          {busy && <p role="status">Preparing…</p>}
          {message && <p role="status">{message}</p>}
        </Modal>
      )}
    </>
  );
}
import { Box as BoxIcon } from "lucide-react";
import { rooms3 } from "@/lib/atelier/model";
import { studioPath } from "@/lib/permissions";
