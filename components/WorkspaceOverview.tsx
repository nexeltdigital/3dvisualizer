import {
  Boxes,
  BookOpen,
  Tags,
  SwatchBook,
  Images,
  Building2,
  LayoutDashboard,
  Shapes,
  GalleryVerticalEnd,
  Mail,
  Link2,
  Save,
  Settings2,
  SlidersHorizontal,
  ArrowUpRight,
  ArrowRight,
  ChevronRight,
  Scan,
  type LucideIcon,
} from "lucide-react";
import type { Room, Product } from "@/lib/types";

const menu: Record<string, [LucideIcon, string?]> = {
  Overview: [LayoutDashboard, "Workspace"],
  Products: [Boxes, "Catalog"],
  "Product categories": [Tags],
  Collections: [SwatchBook],
  Brands: [Building2],
  "Room scenes": [Images, "Design studio"],
  "Room categories": [Shapes],
  "Media library": [GalleryVerticalEnd],
  "Saved visualizations": [Save, "Customers"],
  "Customer enquiries": [Mail],
  "Website integration": [Link2, "Preferences"],
  Settings: [Settings2],
  "Company profile": [Building2, "Company controls"],
  "Room library": [BookOpen],
};
export function MenuLabel({ name }: { name: string }) {
  const [Icon] = menu[name] || [SlidersHorizontal];
  return (
    <>
      <Icon />
      {name}
    </>
  );
}
export function menuGroup(name: string) {
  return menu[name]?.[1];
}

export function WorkspaceOverview({
  products,
  rooms,
  img,
  go,
  edit,
  leads,
  media,
}: {
  products: Product[];
  rooms: Room[];
  img: (src: string) => string;
  go: (page: string, sku?: string) => void;
  edit: (r: Room) => void;
  leads?: number;
  media: number;
}) {
  const stats = [
    ["Catalog products", products.length, Boxes, "Products"],
    ["Room scenes", rooms.length, Images, "Room scenes"],
    [
      "Editable surfaces",
      rooms.reduce((total, r) => total + r.surfaces.length, 0),
      Scan,
      "Room scenes",
    ],
    leads === undefined
      ? (["Media files", media, GalleryVerticalEnd, "Media library"] as const)
      : (["Enquiries", leads, Mail, "Customer enquiries"] as const),
  ] as const;
  return (
    <div className="overviewGrid">
      <div className="catalogStats">
        {stats.map(([label, count, Icon, page]) => (
          <button
            key={label}
            aria-label={"Browse " + label}
            onClick={() => go(page)}
          >
            <i>
              <Icon />
            </i>
            <span>
              {label}
              <strong>{count}</strong>
            </span>
            <ArrowUpRight />
          </button>
        ))}
      </div>
      <section className="sceneShowcase">
        <div>
          <h2>Room scenes</h2>
          <button onClick={() => go("Room scenes")}>
            View all rooms <ArrowRight />
          </button>
        </div>
        {rooms.length ? (
          <div className="sceneCards">
            {rooms.slice(0, 3).map((r) => (
              <button key={r.id} onClick={() => edit(r)}>
                <img src={img(r.thumbnail || r.image)} alt="" />
                <span className={r.published ? "online" : ""}>
                  {r.published ? "Published" : "Draft"}
                </span>
                <div>
                  <strong>{r.name}</strong>
                  <small>
                    {r.category} · {r.surfaces.length}{" "}
                    {r.surfaces.length === 1 ? "surface" : "surfaces"}
                  </small>
                </div>
                <ArrowUpRight />
              </button>
            ))}
          </div>
        ) : (
          <p>Add a photograph in Room scenes to start designing.</p>
        )}
      </section>
      <section className="sampleShelf">
        <div>
          <h2>Material catalog</h2>
          <button onClick={() => go("Products")}>
            View all products <ArrowRight />
          </button>
        </div>
        {products.length ? (
          <div className="materialRows">
            {products.slice(0, 6).map((p) => (
              <button key={p.sku} onClick={() => go("Products", p.sku)}>
                <img src={img(p.thumbnail)} alt="" />
                <span>
                  <strong>{p.name}</strong>
                  <small>
                    {p.sku} · {p.material}
                  </small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </div>
        ) : (
          <p>Your first product will appear here.</p>
        )}
      </section>
    </div>
  );
}
