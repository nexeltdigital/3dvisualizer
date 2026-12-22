import { create } from "zustand";
import {
  type Design,
  type Room,
  type Product,
  finishFor,
  compatible,
} from "./types";
type State = {
  room?: Room;
  active: string;
  design: Design;
  past: Design[];
  future: Design[];
  load: (r: Room, p?: Product, d?: Design) => void;
  select: (id: string) => void;
  change: (d: Design) => void;
  undo: () => void;
  redo: () => void;
};
export const useStudio = create<State>((set) => ({
  active: "",
  design: {},
  past: [],
  future: [],
  load: (room, p, d) => {
    const first =
      (p && room.surfaces.find((s) => compatible(p, s))) || room.surfaces[0];
    set({
      room,
      active: first?.id ?? "",
      design:
        d ??
        (first && p && compatible(p, first)
          ? { [first.id]: { ...finishFor(p), ...first.defaults, sku: p.sku } }
          : {}),
      past: [],
      future: [],
    });
  },
  select: (active) => set({ active }),
  change: (design) =>
    set((s) => ({
      design,
      past: [...s.past.slice(-59), s.design],
      future: [],
    })),
  undo: () =>
    set((s) =>
      s.past.length
        ? {
            past: s.past.slice(0, -1),
            design: s.past.at(-1)!,
            future: [s.design, ...s.future],
          }
        : {},
    ),
  redo: () =>
    set((s) =>
      s.future.length
        ? {
            future: s.future.slice(1),
            design: s.future[0],
            past: [...s.past, s.design],
          }
        : {},
    ),
}));
