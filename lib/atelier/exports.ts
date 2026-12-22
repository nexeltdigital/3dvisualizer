import type { Product } from "../types";
import type { Project, Surface3 } from "./model";
export function download(file: string, value: string | Blob) {
  const a = document.createElement("a");
  a.href = typeof value === "string" ? value : URL.createObjectURL(value);
  a.download = file;
  a.click();
  if (value instanceof Blob)
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function rows(state: Project, parts: Surface3[], products: Product[]) {
  return state.looks.flatMap((look, index) =>
    parts.flatMap((s) => {
      const c = look[s.id] || { sku: s.sku },
        p = products.find((p) => p.sku === c.sku);
      if (!p) return [];
      return [
        [
          state.names[index],
          s.title,
          p.sku,
          p.name,
          c.finish || p.finish,
          p.width + " × " + p.height + " mm",
          s.area.toFixed(2) + " m²",
        ],
      ];
    }),
  );
}
export function report(
  state: Project,
  parts: Surface3[],
  products: Product[],
  kind: string,
) {
  if (kind === "json")
    return new Blob([JSON.stringify(state, null, 2)], {
      type: "application/json",
    });
  const csv = kind === "csv";
  const lines = [
    ["Look", "Surface", "SKU", "Product", "Finish", "Size", "Area"],
    ...rows(state, parts, products),
  ].map((row) =>
    row
      .map((v) =>
        csv
          ? '"' +
            (/^[=+@\-\t\r]/.test(v) ? "'" : "") +
            v.replaceAll('"', '""') +
            '"'
          : v,
      )
      .join(csv ? "," : " · "),
  );
  return new Blob(
    [
      csv ? "\ufeff" : state.title + " · " + state.scene + "\n",
      lines.join("\r\n"),
    ],
    { type: csv ? "text/csv" : "text/plain;charset=utf-8" },
  );
}
// Raster pages preserve Unicode labels while keeping the PDF writer independent of font files.
export async function pdf(
  state: Project,
  brand: string,
  images: string[],
  parts: Surface3[],
  products: Product[],
) {
  const pages: Uint8Array[] = [];
  for (const [i, src] of images.entries()) {
    const img = new Image();
    img.src = src;
    await img.decode();
    const lines = rows(
      { ...state, looks: [state.looks[i]], names: [state.names[i]] },
      parts,
      products,
    );
    const page = document.createElement("canvas");
    page.width = 1240;
    page.height = 1754;
    const ctx = page.getContext("2d")!;
    do {
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, page.width, page.height);
      ctx.fillStyle = "#14223c";
      ctx.font = "bold 36px sans-serif";
      ctx.fillText(brand + "    /    " + state.title, 60, 77, 1110);
      ctx.font = "26px sans-serif";
      ctx.fillText(
        state.scene +
          "    ·    " +
          state.names[i] +
          "    ·    " +
          state.light.name,
        60,
        130,
        1080,
      );
      const scale = Math.min(1120 / img.width, 720 / img.height);
      ctx.drawImage(
        img,
        (1240 - img.width * scale) / 2,
        155,
        img.width * scale,
        img.height * scale,
      );
      ctx.font = "bold 23px sans-serif";
      ctx.fillText(
        "Surface    /    SKU    /    Material    /    Finish    /    Dimensions    /    Area",
        60,
        930,
      );
      ctx.font = "21px sans-serif";
      lines
        .splice(0, 18)
        .forEach((row, j) =>
          ctx.fillText(row.slice(1).join("    ·    "), 60, 978 + j * 38, 1110),
        );
      ctx.fillText(
        "Visual estimates only    ·    " + (pages.length + 1),
        60,
        1706,
      );
      pages.push(
        Uint8Array.from(
          atob(page.toDataURL("image/jpeg", 0.92).split(",")[1]),
          (c) => c.charCodeAt(0),
        ),
      );
    } while (lines.length);
  }
  const blocks: BlobPart[] = [],
    offsets: number[] = [];
  let size = 0;
  function emit(text: string | Uint8Array) {
    const bytes =
      typeof text === "string" ? new TextEncoder().encode(text) : text;
    blocks.push(new Uint8Array(bytes));
    size += bytes.length;
  }
  function obj(n: number, body: string, bytes?: Uint8Array) {
    offsets[n] = size;
    emit(n + " 0 obj\n" + body);
    if (bytes) {
      emit("\nstream\n");
      emit(bytes);
      emit("\nendstream");
    }
    emit("\nendobj\n");
  }
  emit("%PDF-1.4\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(
    2,
    "<< /Type /Pages /Count " +
      pages.length +
      " /Kids [" +
      pages.map((_, i) => 3 + i * 3 + " 0 R").join(" ") +
      "] >>",
  );
  pages.forEach((jpg, i) => {
    const n = 3 + i * 3;
    obj(
      n,
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im " +
        (n + 1) +
        " 0 R >> >> /Contents " +
        (n + 2) +
        " 0 R >>",
    );
    obj(
      n + 1,
      "<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " +
        jpg.length +
        " >>",
      jpg,
    );
    const bytes = new TextEncoder().encode("q 595 0 0 842 0 0 cm /Im Do Q");
    obj(n + 2, "<< /Length " + bytes.length + " >>", bytes);
  });
  const xref = size;
  emit("xref\n0 " + offsets.length + "\n0000000000 65535 f \n");
  for (const offset of offsets.slice(1))
    emit(String(offset).padStart(10, "0") + " 00000 n \n");
  emit(
    "trailer\n<< /Size " +
      offsets.length +
      " /Root 1 0 R >>\nstartxref\n" +
      xref +
      "\n%%EOF",
  );
  return new Blob(blocks, { type: "application/pdf" });
}
