import * as T from "three";
import type { Coat } from "./model";
// Model-specific island. Rebuild cut panels and re-project metre UVs on every change.
export function island(root: T.Group) {
  const center = 0.18,
    plinth = root.children.find(
      (m) =>
        !m.userData.tag &&
        Math.abs(m.position.x - center) < 0.0001 &&
        Math.abs(m.position.y - 0.443) < 0.001,
    );
  const originals = new Map(root.children.map((m) => [m, m.position.clone()]));
  let previous = "";
  return function layout(item?: Coat) {
    const width = item?.width ?? 2.8,
      height = item?.height ?? 0.96,
      depth = item?.depth ?? 1.215;
    const key = [width, height, depth].join();
    if (key === previous) return;
    previous = key;
    const back = -0.3525,
      z = back + depth / 2,
      h = height - 0.081;
    const areas: Record<string, number> = {};
    function rebuild(
      m: T.Mesh,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
    ) {
      const g = new T.BoxGeometry(w, h, d);
      g.clearGroups();
      const { position: p, normal: n, uv } = g.attributes;
      for (let i = 0; i < p.count; i++)
        uv.setXY(
          i,
          Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i),
          Math.abs(n.getY(i)) > 0.5 ? -p.getZ(i) : p.getY(i),
        );
      if (m.userData.generated) m.geometry.dispose();
      m.geometry = g;
      m.userData.generated = true;
      m.position.set(x, y, z);
      areas[m.name] = m.name === "island_top" ? w * d : Math.max(w, d) * h;
    }
    for (const [m, pos] of originals) {
      if (!(m instanceof T.Mesh)) continue;
      if (m === plinth)
        rebuild(
          m,
          center,
          h / 2,
          back + (depth - 0.32) / 2,
          width - 0.16,
          h,
          depth - 0.32,
        );
      else if (m.name === "island_top")
        rebuild(m, center, height - 0.0405, z, width, 0.081, depth);
      else if (m.name === "island_left" || m.name === "island_right")
        rebuild(
          m,
          center + (m.name.endsWith("left") ? -1 : 1) * (width / 2 - 0.04),
          h / 2,
          z,
          0.08,
          h,
          depth,
        );
      else if (m.name.startsWith("island_panel_")) {
        const size = (width - 0.16) / 5;
        rebuild(
          m,
          center + (Number(m.name.slice(-1)) - 2) * size,
          0.04 + h / 2,
          back + depth - 0.3,
          size - 0.005,
          h - 0.08,
          0.034,
        );
      } else if (
        !m.userData.tag &&
        pos.z >= -0.21 &&
        pos.z < 0.52 &&
        pos.y >= 0.96 &&
        pos.y <= 1.36
      )
        m.position.y = pos.y + height - 0.96;
      else if (!m.userData.tag && pos.z > 0.9 && pos.z < 1.45 && pos.y < 0.8)
        m.position.z = pos.z + depth - 1.215;
    }
    root.updateMatrixWorld(true);
    return areas;
  };
}
