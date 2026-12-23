"use client";
import { useState, useRef, useEffect } from "react";
import { SettingsSection } from "./SettingsSection";
import {
  Camera,
  Play,
  Pause,
  Footprints,
  Video,
  BookmarkPlus,
  RotateCcw,
} from "lucide-react";
import type { Engine } from "@/lib/atelier/engine";
import { views, type Pose, type StudioProps } from "@/lib/atelier/model";
import { download } from "@/lib/atelier/exports";
export function Tour({
  studio,
  get,
  canvas,
}: {
  studio: StudioProps;
  get: () => Engine | null;
  canvas: () => HTMLCanvasElement | null;
}) {
  const [walking, walk] = useState(false),
    [speed, setSpeed] = useState(0.16),
    [marks, add] = useState<Pose[]>([]),
    [seconds, duration] = useState(12),
    [running, play] = useState(false),
    [recording, record] = useState(false),
    [message, note] = useState("");
  const tick = useRef(0),
    position = useRef(0),
    rec = useRef<MediaRecorder | null>(null);
  const frames =
    marks.length > 1
      ? marks
      : [
          studio.spec.camera,
          views.Front,
          views.Left,
          views.Right,
          studio.spec.camera,
        ];
  const available =
    typeof MediaRecorder !== "undefined" &&
    MediaRecorder.isTypeSupported("video/webm") &&
    typeof canvas()?.captureStream === "function" &&
    !studio.watermark &&
    !studio.disabled.some((k) => ["download", "animation3d"].includes(k));
  useEffect(() => {
    if (!walking) return;
    const key = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      const k = e.key.toLowerCase();
      if (
        [
          "w",
          "s",
          "a",
          "d",
          "arrowup",
          "arrowdown",
          "arrowleft",
          "arrowright",
        ].includes(k)
      ) {
        e.preventDefault();
        get()?.walk(
          k === "w" || k === "arrowup"
            ? speed
            : k === "s" || k === "arrowdown"
              ? -speed
              : 0,
          k === "a" || k === "arrowleft"
            ? 0.16
            : k === "d" || k === "arrowright"
              ? -0.16
              : 0,
        );
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [walking, speed, get]);
  function stop() {
    cancelAnimationFrame(tick.current);
    play(false);
    if (rec.current?.state === "recording") rec.current.stop();
  }
  useEffect(
    () => () => {
      cancelAnimationFrame(tick.current);
      rec.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  function start() {
    walk(false);
    play(true);
    // A frame timestamp can precede the click or the async recording grant.
    // Start on the first delivered frame so the pose index is never negative.
    let at: number | undefined;
    const step = (now: number) => {
      at ??= now - position.current * seconds * 1000;
      const progress = Math.max(0, Math.min(1, (now - at) / 1000 / seconds)),
        v = progress * (frames.length - 1),
        i = Math.min(frames.length - 2, Math.floor(v)),
        k = (1 - Math.cos((v - i) * Math.PI)) * 0.5;
      position.current = progress;
      const mix = (a: number[], b: number[]) =>
        a.map((x, j) => x + (b[j] - x) * k);
      const a = frames[i],
        b = frames[i + 1];
      get()?.view(
        {
          eye: mix(a.eye, b.eye),
          target: mix(a.target, b.target),
          zoom: (a.zoom ?? 1) * (1 - k) + (b.zoom ?? 1) * k,
        },
        false,
      );
      if (progress < 1) tick.current = requestAnimationFrame(step);
      else {
        position.current = 0;
        stop();
      }
    };
    tick.current = requestAnimationFrame(step);
  }
  async function video() {
    if (recording || !canvas()) return;
    record(true);
    let stream: MediaStream | undefined;
    note("");
    try {
      const res = await fetch("/api/atelier/" + studio.slug, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "video", width: canvas()!.width }),
      });
      if (!res.ok) throw Error((await res.json()).error);
      stream = canvas()!.captureStream(24);
      const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
      rec.current = recorder;
      const data: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) data.push(e.data);
      };
      recorder.onerror = () => {
        stop();
        note(
          "Recording failed. Try another browser or lower the render quality.",
        );
      };
      recorder.onstop = () => {
        recorder.stream.getTracks().forEach((t) => t.stop());
        rec.current = null;
        record(false);
        if (data.length)
          download(
            studio.scene + ".webm",
            new Blob(data, { type: "video/webm" }),
          );
        else note("Encoder produced no frames.");
      };
      recorder.start();
      position.current = 0;
      start();
    } catch (e) {
      stream?.getTracks().forEach((track) => track.stop());
      rec.current = null;
      record(false);
      note((e as Error).message);
    }
  }
  return (
    <SettingsSection icon={Camera} title="Camera tour">
      {studio.spec.cameras.map((c, i) => (
        <button key={i} onClick={() => get()?.view(c.pose)}>
          {c.title}
        </button>
      ))}
      {!studio.disabled.includes("walk3d") && (
        <>
          <button
            aria-pressed={walking}
            onClick={() => {
              stop();
              walk(!walking);
              get()?.walk(0, 0);
            }}
          >
            <Footprints />
            Walkthrough
          </button>
          {walking && (
            <>
              <small>
                W/S move · A/D turn. Movement is bounded to the room.
              </small>
              <input
                type="range"
                aria-label="Step length"
                min={0.06}
                max={0.3}
                step={0.01}
                value={speed}
                onChange={(e) => setSpeed(+e.target.value)}
              />
              <div className="awalk">
                {[
                  [0, 0.2, "↶"],
                  [speed, 0, "↑"],
                  [-speed, 0, "↓"],
                  [0, -0.2, "↷"],
                ].map(([d, r, k]) => (
                  <button key={k} onClick={() => get()?.walk(+d, +r)}>
                    {k}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
      <button
        disabled={running}
        onClick={() => {
          const p = get()?.pose();
          if (p) add([...marks, p]);
        }}
      >
        <BookmarkPlus />
        Add keyframe · {marks.length}
      </button>
      <label>
        Tour duration · {seconds}s
        <input
          type="range"
          min="4"
          max="60"
          disabled={running}
          value={seconds}
          onChange={(e) => duration(+e.target.value)}
        />
      </label>
      <div className="abuttons">
        <button
          disabled={recording && !running}
          onClick={() => (running ? stop() : start())}
        >
          {running ? <Pause /> : <Play />}
          {running ? (recording ? "Finish" : "Pause") : "Play tour"}
        </button>
        <button
          title="Restart tour"
          onClick={() => {
            stop();
            position.current = 0;
            get()?.view(frames[0]);
          }}
        >
          <RotateCcw />
        </button>
      </div>
      {available && (
        <button disabled={running || recording} onClick={video}>
          <Video />
          Record WebM
        </button>
      )}
      {message && <small>{message}</small>}
    </SettingsSection>
  );
}
