"use client";
import { useState, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  ArrowRight,
  Layers3,
  Search,
  Heart,
  LogOut,
} from "lucide-react";
import { signOut } from "next-auth/react";
import { DEFAULT, studioPath } from "@/lib/permissions";
import { compatible, type Catalog } from "@/lib/types";
import "@/app/gallery.css";

export default function DesignGallery({
  slug,
  email,
  catalog,
  likes,
}: {
  slug: string;
  email: string;
  catalog: Catalog;
  likes: boolean;
}) {
  const { rooms, products, config } = catalog;
  const [tab, select] = useState("Explore"),
    [query, search] = useState(""),
    [index, move] = useState(0),
    [favorites, fav] = useState<string[]>([]),
    [notice, report] = useState("");
  const storage = slug === DEFAULT ? "forma-likes" : "forma-likes-" + slug;
  useEffect(() => {
    if (!likes) return;
    function refresh() {
      try {
        const stored = JSON.parse(localStorage.getItem(storage) || "[]");
        if (Array.isArray(stored))
          fav(stored.filter((x) => typeof x === "string"));
      } catch {}
    }
    refresh();
    window.addEventListener("pageshow", refresh);
    return () => window.removeEventListener("pageshow", refresh);
  }, [storage, likes]);
  function toggle(sku: string) {
    const next = favorites.includes(sku)
      ? favorites.filter((x) => x !== sku)
      : [...favorites, sku];
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      fav(next);
      report("");
    } catch {
      report("Allow browser storage to save favorites.");
    }
  }
  const base = studioPath(slug),
    hero = rooms[index],
    explore = tab === "Explore",
    roomView = tab === "Rooms" || explore,
    term = query.trim().toLowerCase();
  const scenes = rooms.filter((r) =>
    (r.name + " " + r.category).toLowerCase().includes(term),
  );
  const tiles = products.filter(
    (p) =>
      (tab !== "Favorites" || favorites.includes(p.sku)) &&
      [p.name, p.material, p.sku, p.category]
        .join(" ")
        .toLowerCase()
        .includes(term),
  );
  function switchTo(t: string) {
    search("");
    select(t);
    window.scrollTo(0, 0);
  }
  const openRoom = (id: string) => base + "?room=" + encodeURIComponent(id);
  return (
    <main className="gallery">
      <header>
        <a href={"/user/" + slug} className="galleryLogo">
          {config.logo ? (
            <img alt={config.brand} src={config.logo} />
          ) : (
            <>
              <Layers3 />
              {config.brand}
            </>
          )}
        </a>
        <nav>
          {[
            "Explore",
            "Rooms",
            "Materials",
            ...(likes ? ["Favorites"] : []),
          ].map((t) => (
            <button
              key={t}
              aria-pressed={t === tab}
              onClick={() => switchTo(t)}
            >
              {t === "Favorites" && <Heart />}
              {t}
            </button>
          ))}
        </nav>
        <a href={base} className="galleryAction">
          Open studio <ArrowUpRight />
        </a>
        <details>
          <summary aria-label="Account">{email[0].toUpperCase()}</summary>
          <div>
            <strong>{email}</strong>
            <button onClick={() => signOut({ redirectTo: "/login" })}>
              <LogOut />
              Sign out
            </button>
          </div>
        </details>
      </header>
      <div className="galleryContent">
        {explore && hero && (
          <section
            className="galleryHero"
            style={{
              backgroundImage:
                'linear-gradient(90deg, #110b05a6, transparent 80%),url("' +
                hero.image +
                '")',
            }}
          >
            <div aria-live="polite">
              <span>Featured room &nbsp; / &nbsp; {hero.category}</span>
              <h1>{hero.name}</h1>
              <a href={openRoom(hero.id)}>
                Design this room <ArrowRight />
              </a>
            </div>
            {rooms.length > 1 && (
              <div className="gallerySlides">
                <span>
                  {String(index + 1).padStart(2, "0")} / {rooms.length}
                </span>
                <button
                  aria-label="Previous room"
                  onClick={() =>
                    move((index + rooms.length - 1) % rooms.length)
                  }
                >
                  <ChevronLeft />
                </button>
                <button
                  aria-label="Next room"
                  onClick={() => move((index + 1) % rooms.length)}
                >
                  <ChevronRight />
                </button>
              </div>
            )}
          </section>
        )}
        <div className="galleryHeading">
          <h2>{explore ? "Explore rooms" : tab}</h2>
          {explore ? (
            <button onClick={() => switchTo("Rooms")}>
              All rooms <ArrowRight />
            </button>
          ) : (
            <label>
              <Search />
              <input
                type="search"
                aria-label="Search"
                placeholder={
                  roomView ? "Search rooms" : "Search materials or SKU"
                }
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
          )}
        </div>
        {tab === "Favorites" && (
          <small>Favorites are saved in this browser.</small>
        )}
        {notice && <p role="alert">{notice}</p>}
        {roomView ? (
          <div className="galleryCards">
            {(explore
              ? scenes.filter((r) => r !== hero).slice(0, 4)
              : scenes
            ).map((r) => (
              <a key={r.id} href={openRoom(r.id)}>
                <img loading="lazy" src={r.thumbnail || r.image} alt="" />
                <strong>
                  {r.name}
                  <ArrowUpRight />
                </strong>
                <small>{r.category}</small>
              </a>
            ))}
            {!scenes.length && <p>No matching rooms.</p>}
          </div>
        ) : null}
        {explore && (
          <div className="galleryHeading">
            <h2>Material library</h2>
            <button onClick={() => switchTo("Materials")}>
              All materials <ArrowRight />
            </button>
          </div>
        )}
        {tab !== "Rooms" && (
          <div className="galleryCards galleryTiles">
            {(explore ? tiles.slice(0, 6) : tiles).map((p) => {
              const room = rooms.find((r) =>
                r.surfaces.some((s) => compatible(p, s)),
              );
              const saved = favorites.includes(p.sku);
              return (
                <div key={p.sku}>
                  <a
                    href={
                      room
                        ? openRoom(room.id) +
                          "&product=" +
                          encodeURIComponent(p.sku)
                        : undefined
                    }
                  >
                    <img loading="lazy" src={p.thumbnail} alt="" />
                    <strong>{p.name}</strong>
                    <small>{room ? p.material : "No compatible room"}</small>
                  </a>
                  {likes && (
                    <button
                      onClick={() => toggle(p.sku)}
                      aria-pressed={saved}
                      aria-label={"Favorite " + p.name}
                    >
                      <Heart fill={saved ? "currentColor" : "none"} />
                    </button>
                  )}
                </div>
              );
            })}
            {!tiles.length && (
              <p>
                {tab === "Favorites" && !term
                  ? "Select the heart on a material to save it here."
                  : "No matching materials."}
              </p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
