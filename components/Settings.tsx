import { patterns, sizes, type Finish } from "@/lib/types";
import { X } from "lucide-react";
import { Button } from "./ui/button";
export function Settings({
  f,
  update,
  close,
  layout,
  all,
}: {
  f: Finish;
  update: (p: Partial<Finish>) => void;
  close: () => void;
  layout: boolean;
  all?: () => void;
}) {
  const size = f.width + " × " + f.height;
  return (
    <section className="popover form">
      <div className="row">
        <h2>{layout ? "Tile layout" : "Material settings"}</h2>
        <Button size="icon" onClick={close}>
          <X />
        </Button>
      </div>
      {layout ? (
        <>
          <div className="patterns">
            {patterns.map((p, i) => (
              <button
                key={p}
                aria-pressed={f.pattern === p}
                onClick={() => update({ pattern: p })}
              >
                <svg viewBox="0 0 60 32">
                  <defs>
                    <pattern
                      id={"p" + i}
                      width="24"
                      height="16"
                      patternUnits="userSpaceOnUse"
                      patternTransform={
                        "rotate(" + [0, 0, 0, 90, 45, 45, 0, 0, 0][i] + ")"
                      }
                    >
                      <path
                        stroke="currentColor"
                        strokeWidth="1"
                        fill="none"
                        d={
                          [
                            "M0 0H24V16H0Z",
                            "M0 0H24V8H0ZM12 8V16",
                            "M0 0H24V8H0ZM8 8V16",
                            "M0 0H24V16H0Z",
                            "M0 0H24V16H0Z",
                            "M0 0H16V8H0ZM16 0H24V16H8V8",
                            "M0 0L12 8L24 0 M0 8L12 16L24 8 M12 0V16",
                            "M0 0H24V8H0ZM6 8V16M17 8V16",
                            "M0 0H24V16H0Z",
                          ][i]
                        }
                      />
                      {i === 8 && (
                        <path
                          fill="currentColor"
                          d="M0 0H12V8H0ZM12 8H24V16H12Z"
                        />
                      )}
                    </pattern>
                  </defs>
                  <rect width="60" height="32" fill={"url(#p" + i + ")"} />
                </svg>
                {p}
              </button>
            ))}
          </div>
          <label>
            Alignment
            <select
              value={f.align}
              onChange={(e) => update({ align: e.target.value })}
            >
              {["Start", "Center", "End"].map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          {(["angle", "x", "y"] as const).map((k, i) => (
            <label key={k}>
              {["Rotation", "Horizontal offset", "Vertical offset"][i]} · {f[k]}
              {i ? " mm" : "°"}
              <input
                type="range"
                min={i ? -1200 : 0}
                max={i ? 1200 : 360}
                value={f[k]}
                onChange={(e) => update({ [k]: +e.target.value })}
              />
            </label>
          ))}
        </>
      ) : (
        <>
          <label>
            Tile size (mm)
            <select
              value={
                sizes.some((a) => a.join(" × ") === size) ? size : "custom"
              }
              onChange={(e) => {
                const [width, height] = e.target.value.split(" × ").map(Number);
                update(width ? { width, height } : { width: 450, height: 450 });
              }}
            >
              {sizes.map((a) => (
                <option key={a[0] + ":" + a[1]}>{a.join(" × ")}</option>
              ))}
              <option value="custom">Custom</option>
            </select>
          </label>
          <div className="pair">
            {(["width", "height"] as const).map((k) => (
              <label key={k}>
                {k === "width" ? "Width" : "Height"}
                <input
                  type="number"
                  min="1"
                  max="10000"
                  value={f[k]}
                  onChange={(e) =>
                    update({
                      [k]: Math.min(10000, Math.max(1, +e.target.value)),
                    })
                  }
                />
              </label>
            ))}
          </div>
          <label>
            Scale · {Math.round(f.scale * 100)}%
            <input
              type="range"
              min=".25"
              max="3"
              step=".05"
              value={f.scale}
              onChange={(e) => update({ scale: +e.target.value })}
            />
          </label>
          <label>
            Grout width · {f.grout} mm
            <input
              type="range"
              min="0"
              max="20"
              step=".5"
              value={f.grout}
              onChange={(e) => update({ grout: +e.target.value })}
            />
          </label>
          <label className="row">
            Grout color
            <input
              type="color"
              value={f.color}
              onChange={(e) => update({ color: e.target.value })}
            />
          </label>
          <label className="row">
            Random variation
            <input
              type="checkbox"
              checked={f.variation}
              onChange={(e) => update({ variation: e.target.checked })}
            />
          </label>
          {all && (
            <Button variant="outline" onClick={all}>
              Apply to all walls
            </Button>
          )}
        </>
      )}
    </section>
  );
}
