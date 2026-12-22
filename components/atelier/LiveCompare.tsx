"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeftRight,
  ChevronsLeftRight,
  Copy,
  LayoutGrid,
  Check,
} from "lucide-react";
import type { Engine } from "@/lib/atelier/engine";
import type { Look } from "@/lib/atelier/model";

export function LiveCompare({
  host,
  start,
  catalog,
  engine,
  other,
  editing,
  edit,
  copy,
  swap,
  keep,
  manage,
  problem,
}: {
  host: HTMLElement;
  start?: number;
  catalog: HTMLElement | null;
  engine: Engine;
  other: Look;
  editing: 0 | 1;
  edit: (i: 0 | 1) => void;
  copy: () => void;
  swap: () => void;
  keep: (i: 0 | 1) => void;
  manage: () => void;
  problem: () => void;
}) {
  const [split, move] = useState(start ?? 50);
  const [hint, notify] = useState(
    start ? "" : "Look A is ready. Choose a finish for Look B.",
  );
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => notify(""), 3600);
    return () => clearTimeout(timer);
  }, [hint]);
  useEffect(() => {
    engine.split(start ?? 50);
    return () => engine.endComparison();
  }, [engine, start]);
  useEffect(() => {
    let current = true;
    engine.compare(other, editing === 1).catch(() => {
      if (current) problem();
    });
    return () => {
      current = false;
    };
  }, [engine, other, editing]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]"))
        keep(editing);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [editing, keep]);
  function position(value: number) {
    const percent = Math.max(2, Math.min(98, Math.round(value)));
    engine.split(percent);
    move(percent);
    notify("");
  }
  function drag(clientX: number) {
    const rect = rail.current!.getBoundingClientRect();
    position((100 * (clientX - rect.left)) / rect.width);
  }
  const tabs = (small: boolean) => (
    <div
      className={small ? "aswitch liveCatalog" : "liveTabs"}
      role="group"
      aria-label="Editing look"
    >
      {([0, 1] as const).map((i) => (
        <button
          key={i}
          aria-label={(small ? "Catalogue · " : "") + "Edit Look " + "AB"[i]}
          aria-pressed={editing === i}
          onClick={() => {
            edit(i);
            notify("");
          }}
        >
          Look {"AB"[i]}
          {!small && editing === i && <span>Editing</span>}
        </button>
      ))}
    </div>
  );
  return (
    <>
      {catalog && createPortal(tabs(true), catalog)}
      {createPortal(
        <div ref={rail} className="liveRail" data-editing={"AB"[editing]}>
          <div
            className="liveDivider"
            style={{ left: split + "%" }}
            role="slider"
            tabIndex={0}
            aria-label="Comparison divider"
            aria-valuemin={2}
            aria-valuemax={98}
            aria-valuenow={split}
            aria-valuetext={
              "Look A " + split + "%, Look B " + (100 - split) + "%"
            }
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag(e.clientX);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                drag(e.clientX);
            }}
            onDoubleClick={() => position(50)}
            onKeyDown={(e) => {
              const next: Record<string, number> = {
                ArrowLeft: split - 2,
                ArrowRight: split + 2,
                Home: 2,
                End: 98,
                Enter: 50,
              };
              if (Object.hasOwn(next, e.key)) {
                e.preventDefault();
                e.stopPropagation();
                position(next[e.key]);
              }
            }}
          >
            <span>
              <ChevronsLeftRight />
            </span>
          </div>
          {tabs(false)}
          {hint && (
            <div className="liveHint" role="status">
              {hint}
            </div>
          )}
          <div
            className="liveControls"
            role="group"
            aria-label="Compare actions"
          >
            <button
              onClick={() => {
                copy();
                notify("Look A copied to Look B");
              }}
            >
              <Copy />
              Copy A to B
            </button>
            <button
              onClick={() => {
                swap();
                notify("Looks swapped");
              }}
            >
              <ArrowLeftRight />
              Swap
            </button>
            <button className="liveKeep" onClick={() => keep(0)}>
              <Check />
              Keep A
            </button>
            <button className="liveKeep" onClick={() => keep(1)}>
              <Check />
              Keep B
            </button>
            <button
              title="Manage looks"
              aria-label="Manage looks"
              onClick={manage}
            >
              <LayoutGrid />
            </button>
          </div>
        </div>,
        host,
      )}
    </>
  );
}
