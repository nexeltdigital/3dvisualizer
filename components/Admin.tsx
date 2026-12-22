"use client";
import {
  endpoint,
  masterEndpoint,
  imagePath,
  studioPath,
  allows,
  type Access,
  type Permission,
} from "@/lib/permissions";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";
import { Editor, Uploader, upload } from "./Editor";
import {
  type Catalog,
  type Product,
  type Room,
  materials,
  roomTypes,
} from "@/lib/types";
import { Fragment } from "react";
import { MenuLabel, menuGroup, WorkspaceOverview } from "./WorkspaceOverview";
import {
  Menu,
  ChevronDown,
  ExternalLink,
  LogOut,
  Plus,
  Copy,
  Pencil,
  Trash2,
} from "lucide-react";
import { exportRows } from "./Insights";
import { Controls, Center, centerPages } from "./Center";
import type { CenterData } from "@/lib/controls";
type Props = {
  center?: CenterData;
  disabled: string[];
  initial?: string;
  slug: string;
  access: Access;
  data: Catalog;
  admin: boolean;
  tables: Record<string, string[]>;
  media: string[];
  enquiries: {
    id: string;
    name: string;
    email: string;
    sku: string | null;
    message: string;
  }[];
  shares: { id: string; expiresAt: Date }[];
};
type Draft = Partial<Product>;
const fields = [
  "name",
  "sku",
  "brand",
  "category",
  "collection",
  "width",
  "height",
  "thickness",
  "finish",
  "color",
  "price",
  "normal",
  "roughness",
  "url",
  "thumbnail",
] as const;
function ProductForm({
  initial,
  tables,
  save,
  media,
}: {
  initial: Draft;
  tables: Props["tables"];
  save: (p: Draft) => void;
  media: string[];
}) {
  const [p, set] = useState(initial),
    [status, msg] = useState("");
  async function texture(files: FileList | null) {
    if (!files?.length) return;
    msg("Uploading…");
    try {
      const urls = [];
      for (const file of Array.from(files))
        urls.push((await upload(file, true)).src);
      set({ ...p, textures: urls, thumbnail: urls[0] });
      msg("");
    } catch (e) {
      msg((e as Error).message);
    }
  }
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        save(p);
      }}
    >
      <div className="pair">
        {fields.map((key) => {
          const numeric = ["width", "height", "thickness", "price"].includes(
            key,
          );
          const list = (
            {
              brand: "Brands",
              category: "Product categories",
              collection: "Collections",
            } as Record<string, string>
          )[key];
          return (
            <label key={key} className="capitalize">
              {key}
              <input
                required={
                  !["price", "normal", "roughness", "url"].includes(key)
                }
                list={list || "paths"}
                readOnly={key === "sku" && !!initial.sku}
                type={numeric ? "number" : "text"}
                step="any"
                value={p[key] ?? ""}
                onChange={(e) =>
                  set({
                    ...p,
                    [key]: !e.target.value
                      ? undefined
                      : numeric
                        ? +e.target.value
                        : e.target.value,
                  })
                }
              />
              {list && (
                <datalist id={list}>
                  {tables[list].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </datalist>
              )}
            </label>
          );
        })}
        <label>
          Material
          <select
            value={p.material}
            onChange={(e) => set({ ...p, material: e.target.value })}
          >
            {materials.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-3">
        {[
          "Floor",
          "Wall",
          "Ceiling",
          "Kitchen Backsplash",
          "Countertop",
          "Cabinet",
          "Wardrobe",
        ].map((v) => (
          <label key={v}>
            <input
              type="checkbox"
              checked={p.application?.includes(v) ?? false}
              onChange={(e) =>
                set({
                  ...p,
                  application: e.target.checked
                    ? [...(p.application ?? []), v]
                    : p.application?.filter((t) => t !== v),
                })
              }
            />{" "}
            {v}
          </label>
        ))}
      </div>
      <label>
        Description
        <textarea
          required
          value={p.description ?? ""}
          onChange={(e) => set({ ...p, description: e.target.value })}
        />
      </label>
      <label>
        Upload replacement textures
        <input
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => texture(e.target.files)}
        />
      </label>
      <label>
        Texture paths separated by |
        <input
          required
          list="paths"
          value={p.textures?.join("|") ?? ""}
          onChange={(e) => set({ ...p, textures: e.target.value.split("|") })}
        />
      </label>
      <datalist id="paths">
        {media.map((m) => (
          <option key={m}>{m}</option>
        ))}
      </datalist>
      <label>
        Published{" "}
        <input
          type="checkbox"
          checked={!!p.published}
          onChange={(e) => set({ ...p, published: e.target.checked })}
        />
      </label>
      <p>{status}</p>
      <Button
        type="submit"
        disabled={status === "Uploading…"}
        variant="default"
      >
        Save product
      </Button>
    </form>
  );
}
export default function Admin({
  center,
  initial,
  disabled,
  slug,
  access,
  data,
  admin,
  tables,
  media,
  enquiries,
  shares,
}: Props) {
  const { products, rooms, config } = data;
  const img = (url: string) => (access.master ? imagePath(url, slug) : url);
  const router = useRouter();
  const [page, go] = useState(
      initial &&
        [
          "Products",
          "Room scenes",
          "Media library",
          "Customer enquiries",
          "Settings",
          "Website integration",
          ...centerPages,
        ].includes(initial)
        ? initial
        : "Overview",
    ),
    [q, search] = useState(""),
    [filter, limit] = useState(""),
    [edit, set] = useState<Draft>(),
    [room, scene] = useState<Room>(),
    [adding, add] = useState(false),
    [status, msg] = useState(""),
    [selected, rename] = useState(""),
    [busy, wait] = useState(false);
  const [menuOpen, toggleMenu] = useState(false);
  const [interactive, enable] = useState(false);
  useEffect(() => enable(true), []);
  const [bulkSkus, mark] = useState<string[]>([]);
  const [origin, host] = useState("");
  const may = (...keys: Permission[]) => allows(access, ...keys);
  const pages = [
    "Overview",
    ...(center ? centerPages : []),
    "Products",
    "Product categories",
    "Collections",
    "Brands",
    "Room scenes",
    "Room categories",
    "Media library",
    ...(may("leads") ? ["Saved visualizations", "Customer enquiries"] : []),
    ...(may("branding")
      ? [
          ...(disabled.includes("embed") ? [] : ["Website integration"]),
          "Settings",
        ]
      : []),
  ];
  function close() {
    set(undefined);
    scene(undefined);
    add(false);
    msg("");
  }
  async function post(path: string, body: unknown) {
    if (busy) return;
    wait(true);
    msg("Saving…");
    try {
      const res = await fetch(
        access.master ? masterEndpoint(slug, path) : endpoint(slug, path),
        {
          method: "POST",
          body: JSON.stringify(body),
        },
      );
      if (!res.ok) throw Error((await res.json()).error);
      close();
      rename("");
      mark([]);
      msg("Saved");
      router.refresh();
    } catch (e) {
      msg((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function remove(kind: string, id: string) {
    if (confirm("Delete this " + kind + "?")) post("delete", { id, kind });
  }
  function del(kind: string, id: string) {
    return (
      admin &&
      !(kind === "product" && !may("products")) &&
      !(kind === "room" && !may("rooms")) && (
        <Button size="icon" title="Delete" onClick={() => remove(kind, id)}>
          <Trash2 />
        </Button>
      )
    );
  }
  async function bulk(files: FileList | null) {
    if (!files) return;
    try {
      for (const file of Array.from(files)) {
        msg("Uploading " + file.name);
        await upload(file, true);
      }
      msg("Uploads complete");
      router.refresh();
    } catch (e) {
      msg((e as Error).message);
    }
  }
  const base = typeof window === "undefined" ? "" : location.origin;
  const source = origin || base;
  return (
    <main className="admin">
      <button
        className="mobileSections"
        aria-expanded={menuOpen}
        aria-controls="workspace-pages"
        onClick={() => toggleMenu(!menuOpen)}
      >
        <Menu /> Workspace menu <ChevronDown />
      </button>
      <nav id="workspace-pages" data-expanded={menuOpen}>
        {pages.map((k) => (
          <Fragment key={k}>
            {menuGroup(k) && <small>{menuGroup(k)}</small>}
            <Button
              disabled={!interactive}
              aria-pressed={page === k}
              onClick={() => {
                mark([]);
                toggleMenu(false);
                go(k);
                msg("");
                search("");
                limit("");
                rename("");
              }}
            >
              <MenuLabel name={k} />
            </Button>
          </Fragment>
        ))}
        {may("rooms", "edit") &&
          !disabled.includes("studio3d") &&
          !disabled.includes("editor3d") && (
            <a
              href={
                access.master
                  ? "/super-admin/3d-scenes?company=" + slug
                  : "/app/" + slug + "/3d-scenes"
              }
            >
              <ExternalLink />
              3D scenes
            </a>
          )}
        <a href={studioPath(slug)}>
          <ExternalLink />
          Open studio
        </a>
        <Button
          onClick={() =>
            signOut({
              redirectTo: access.master
                ? "/super-admin/login"
                : "/company/login",
            })
          }
        >
          <LogOut />
          Sign out
        </Button>
      </nav>
      <article>
        <div className="row">
          <h1>{page === "Overview" ? "Workspace overview" : page}</h1>
          {page === "Overview" && (
            <a className="launchStudio" href={studioPath(slug)}>
              Open visualizer <ExternalLink />
            </a>
          )}
          {page === "Products" && may("products", "create") && (
            <Button
              variant="default"
              onClick={() =>
                set({
                  material: materials[0],
                  application: ["Floor"],
                  published: false,
                })
              }
            >
              <Plus />
              Add product
            </Button>
          )}
          {page === "Room scenes" &&
            !disabled.includes("upload") &&
            may("rooms", "create") && (
              <Button variant="default" onClick={() => add(true)}>
                <Plus />
                Add scene
              </Button>
            )}
        </div>
        {status && <p role="status">{status}</p>}
        {center && centerPages.includes(page) && (
          <Center
            key={page}
            page={page}
            slug={slug}
            info={center}
            catalog={data}
          />
        )}
        {page === "Overview" && (
          <WorkspaceOverview
            rooms={rooms}
            products={products}
            img={img}
            go={(target, sku) => {
              go(target);
              search(sku || "");
              limit("");
            }}
            edit={(r) => (may("rooms", "edit") ? scene(r) : go("Room scenes"))}
            media={media.length}
            leads={may("leads") ? enquiries.length : undefined}
          />
        )}
        {["Products", "Room scenes"].includes(page) && (
          <div className="row">
            <input
              className="field"
              placeholder="Search"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <select
              className="field"
              value={filter}
              onChange={(e) => limit(e.target.value)}
            >
              <option value="">All statuses</option>
              <option>Published</option>
              <option>Draft</option>
            </select>
          </div>
        )}
        {page === "Products" && (
          <>
            <div className="row">
              {may("products", "publish", "edit") &&
                bulkSkus.length > 0 &&
                [true, false].map((published) => (
                  <Button
                    key={String(published)}
                    onClick={() => {
                      if (
                        confirm(
                          "Change publication for " +
                            bulkSkus.length +
                            " products in " +
                            slug +
                            "?",
                        )
                      )
                        post("bulk", { skus: bulkSkus, published });
                    }}
                  >
                    {published ? "Publish" : "Unpublish"} ({bulkSkus.length})
                  </Button>
                ))}
              {may("products", "import") && (
                <label>
                  Import CSV{" "}
                  <input
                    type="file"
                    accept=".csv"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) post("import", { csv: await file.text() });
                    }}
                  />
                </label>
              )}
              <a href="/products.csv" download>
                Template
              </a>
            </div>
            {products
              .filter(
                (p) =>
                  (!filter || p.published === (filter === "Published")) &&
                  [p.sku, p.name, p.brand, p.collection, p.material]
                    .join(" ")
                    .toLowerCase()
                    .includes(q.toLowerCase()),
              )
              .map((p) => (
                <div className="record" key={p.sku}>
                  {may("products", "publish", "edit") && (
                    <input
                      type="checkbox"
                      aria-label={"Select " + p.sku}
                      checked={bulkSkus.includes(p.sku)}
                      onChange={(e) =>
                        mark(
                          e.target.checked
                            ? [...bulkSkus, p.sku]
                            : bulkSkus.filter((k) => k !== p.sku),
                        )
                      }
                    />
                  )}
                  <img src={img(p.thumbnail)} alt="" />
                  <div className="grow">
                    {p.name}
                    <small>
                      {p.sku} · {p.published ? "Published" : "Draft"}
                    </small>
                  </div>
                  {p.published && (
                    <a
                      href={
                        studioPath(slug) +
                        "?product=" +
                        encodeURIComponent(p.sku)
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      Preview
                    </a>
                  )}
                  {may("products", "edit") && (
                    <Button
                      title="Edit product"
                      size="icon"
                      onClick={() => set(p)}
                    >
                      <Pencil />
                    </Button>
                  )}
                  {may("products", "create") && (
                    <Button
                      size="icon"
                      title="Duplicate"
                      onClick={() =>
                        set({
                          ...p,
                          sku: "",
                          slug: undefined,
                          name: p.name + " copy",
                          published: false,
                        })
                      }
                    >
                      <Copy />
                    </Button>
                  )}
                  {del("product", p.sku)}
                </div>
              ))}
          </>
        )}
        {page === "Room scenes" &&
          rooms
            .filter(
              (r) =>
                (!filter || r.published === (filter === "Published")) &&
                r.name.toLowerCase().includes(q.toLowerCase()),
            )
            .map((r) => (
              <div className="record" key={r.id}>
                <img src={img(r.thumbnail ?? r.image)} alt="" />
                <div className="grow">
                  {r.name}
                  <small>
                    {r.surfaces.length} surfaces ·{" "}
                    {r.published ? "Published" : "Draft"}
                  </small>
                </div>
                {may("rooms", "edit") && (
                  <Button onClick={() => scene(r)}>Edit surfaces</Button>
                )}
                {may("rooms", "create") && (
                  <Button
                    title="Duplicate room"
                    onClick={() =>
                      scene({
                        ...r,
                        id: "copy-" + crypto.randomUUID(),
                        slug: undefined,
                        published: false,
                        name: r.name.slice(0, 94) + " copy",
                      })
                    }
                  >
                    <Copy />
                  </Button>
                )}
                {del("room", r.id)}
              </div>
            ))}
        {tables[page] && (
          <>
            {may(
              page === "Room categories" ? "rooms" : "products",
              "create",
            ) && (
              <form
                className="row"
                key={page + selected}
                onSubmit={(e) => {
                  e.preventDefault();
                  post("taxonomy", {
                    table: page,
                    old: selected,
                    name: new FormData(e.currentTarget).get("name"),
                  });
                }}
              >
                <input
                  required
                  className="field"
                  name="name"
                  placeholder="Name"
                  defaultValue={selected}
                />
                <Button type="submit" variant="default">
                  {selected ? "Rename" : "Add"}
                </Button>
                {selected && <Button onClick={() => rename("")}>Cancel</Button>}
              </form>
            )}
            {tables[page].map((t) => (
              <div key={t} className="record">
                {t}
                {may(
                  page === "Room categories" ? "rooms" : "products",
                  "edit",
                ) && <Button onClick={() => rename(t)}>Edit</Button>}
              </div>
            ))}
          </>
        )}
        {page === "Media library" && (
          <>
            {may("media", "create") && (
              <label>
                Upload images{" "}
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => bulk(e.target.files)}
                />
              </label>
            )}
            {media.map((m) => (
              <div className="record" key={m}>
                <img src={img(m)} alt="" />
                <input readOnly className="field" value={m} />
                <Button onClick={() => navigator.clipboard.writeText(m)}>
                  Copy path
                </Button>
              </div>
            ))}
          </>
        )}
        {page === "Saved visualizations" && (
          <>
            {!shares.length && <p>No active links.</p>}
            {shares.map((v) => (
              <div className="record" key={v.id}>
                <a href={studioPath(slug) + "?share=" + v.id}>Open design</a>
                Expires {v.expiresAt.toISOString().slice(0, 10)}
                {del("share", v.id)}
              </div>
            ))}
          </>
        )}
        {page === "Customer enquiries" && (
          <>
            {!enquiries.length && <p>No enquiries yet.</p>}
            {center && enquiries.length > 0 && (
              <Button
                onClick={() =>
                  exportRows(
                    "Enquiries " + slug,
                    enquiries.map((x) => ({
                      id: x.id,
                      name: x.name,
                      email: x.email,
                      sku: x.sku,
                      message: x.message,
                      ...center.leads[x.id],
                    })),
                  )
                }
              >
                Export enquiries
              </Button>
            )}
            {enquiries.map((v) => (
              <div className="record" key={v.id}>
                <div>
                  {v.name} · {v.email} · {v.sku}
                  <p>{v.message}</p>
                  {center && (
                    <details>
                      <summary>
                        Lead · {center.leads[v.id]?.stage || "New"}
                      </summary>
                      <Controls
                        slug={slug}
                        action="lead"
                        make={(fd) => ({ id: v.id, ...Object.fromEntries(fd) })}
                        label="Update lead"
                      >
                        <label>
                          Status
                          <select
                            name="stage"
                            defaultValue={center.leads[v.id]?.stage}
                          >
                            {[
                              "New",
                              "Contacted",
                              "Qualified",
                              "Won",
                              "Closed",
                            ].map((x) => (
                              <option key={x}>{x}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Assigned member
                          <select
                            name="assignee"
                            defaultValue={center.leads[v.id]?.assignee}
                          >
                            <option value="">Unassigned</option>
                            {center.agents.map((x) => (
                              <option key={x}>{x}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Notes
                          <textarea
                            name="notes"
                            maxLength={3000}
                            defaultValue={center.leads[v.id]?.notes}
                          />
                        </label>
                      </Controls>
                    </details>
                  )}
                </div>
                {del("enquiry", v.id)}
              </div>
            ))}
          </>
        )}
        {page === "Website integration" && (
          <div className="form">
            <p>
              Allow the parent origin in Settings. Copy the markup into your
              site or Elementor HTML block.
            </p>
            <label>
              Studio URL
              <input value={source} onChange={(e) => host(e.target.value)} />
            </label>
            <textarea
              readOnly
              value={
                '<iframe allowfullscreen width="100%" height="800" src="' +
                source +
                "/embed" +
                studioPath(slug) +
                '"></iframe>'
              }
            />
            <textarea
              readOnly
              value={
                '<script src="' +
                source +
                '/widget.js" data-company="' +
                slug +
                '"></script>'
              }
            />
          </div>
        )}
        {page === "Settings" && (
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              post("config", {
                ...config,
                brand: fd.get("brand"),
                primary: fd.get("primary") || undefined,
                logo: fd.get("logo") || undefined,
                defaultRoom: fd.get("defaultRoom") || undefined,
                defaultProduct: fd.get("defaultProduct") || undefined,
                watermark: fd.has("watermark"),
                watermarkText: fd.get("watermarkText") || undefined,
                origins: String(fd.get("origins")).split(/\s+/).filter(Boolean),
                uploadMB: Number(fd.get("uploadMB")),
                retention: Number(fd.get("retention")),
              });
            }}
          >
            <label>
              Brand
              <input name="brand" defaultValue={config.brand} />
            </label>
            <label>
              Logo path
              <input
                name="logo"
                placeholder="Published media path"
                defaultValue={config.logo}
              />
            </label>
            <label>
              Primary color
              <input
                name="primary"
                type="color"
                defaultValue={config.primary || "#265bdf"}
              />
            </label>
            <label>
              Default room
              <select name="defaultRoom" defaultValue={config.defaultRoom}>
                <option value="">Automatic</option>
                {rooms
                  .filter((x) => x.published)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Default product
              <select
                name="defaultProduct"
                defaultValue={config.defaultProduct}
              >
                <option value="">Automatic</option>
                {products
                  .filter((x) => x.published)
                  .map((p) => (
                    <option key={p.sku} value={p.sku}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="row">
              <input
                type="checkbox"
                name="watermark"
                defaultChecked={config.watermark}
              />
              Require export watermark
            </label>
            <label>
              Watermark text
              <input name="watermarkText" defaultValue={config.watermarkText} />
            </label>
            <label>
              Allowed parent origins (one per line)
              <textarea
                name="origins"
                defaultValue={config.origins.join("\n")}
              />
            </label>
            <label>
              Upload limit in MB (1–24)
              <input
                type="number"
                name="uploadMB"
                defaultValue={config.uploadMB}
              />
            </label>
            <label>
              Share lifetime in days
              <input
                type="number"
                name="retention"
                defaultValue={config.retention}
              />
            </label>
            <Button type="submit" variant="default">
              Save settings
            </Button>
          </form>
        )}
      </article>
      {(edit || room || adding) && (
        <Dialog
          wide
          title={edit ? "Product" : adding ? "Room photograph" : "Scene editor"}
          onClose={close}
        >
          {status && <p role="status">{status}</p>}
          {edit && (
            <ProductForm
              initial={edit}
              tables={tables}
              media={media}
              save={(p) => {
                if (!edit.sku && products.some((a) => a.sku === p.sku))
                  return msg("SKU already exists");
                post("product", p);
              }}
            />
          )}
          {adding && (
            <Uploader
              limit={config.uploadMB}
              done={(r) => {
                add(false);
                scene({ ...r, published: false });
              }}
            />
          )}
          {room && (
            <Editor
              admin
              initial={room}
              products={products}
              types={Array.from(
                new Set([...roomTypes, ...tables["Room categories"]]),
              )}
              done={(r) => post("room", r)}
            />
          )}
        </Dialog>
      )}
    </main>
  );
}
