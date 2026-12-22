"""Stateless ADE20K room analysis. Bind to loopback behind the Next upload handler."""
import os
import base64
import io
import itertools
import threading
from functools import lru_cache
import cv2 as cv
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps
from fastapi import FastAPI, File, HTTPException, UploadFile

app = FastAPI()
gate = threading.BoundedSemaphore(1)
cv.setNumThreads(2)


@lru_cache
def model():
    options = ort.SessionOptions()
    options.intra_op_num_threads = int(os.getenv("AI_THREADS", "3"))
    providers = ["CPUExecutionProvider"]
    if os.getenv("CUDA") == "1":
        providers.insert(0, "CUDAExecutionProvider")
    return ort.InferenceSession(os.getenv("SEGMENTER", ".local/upernet.onnx"),
                                sess_options=options, providers=providers)


def vanishing_point(rgb):
    h, w = rgb.shape[:2]
    edges = cv.Canny(cv.cvtColor(rgb, cv.COLOR_RGB2GRAY), 55, 125)
    lines = cv.HoughLinesP(edges, 1, np.pi / 360, 38, minLineLength=w*.07, maxLineGap=9)
    if lines is None:
        return None
    slopes = []
    for x, y, u, v in lines.reshape(-1, 4)[:160]:
        a = float(v-y)/(float(u-x) or 1.e-5)
        if .075 < abs(a) < 2.4:
            slopes.append((a, y-a*x))
    points = []
    for (a, b), (c, d) in itertools.combinations(slopes, 2):
        if a*c >= 0:
            continue
        x = (d-b)/(a-c)
        y = a*x+b
        if 0 < x < w and 0 < y < h*.72:
            points.append([x/w, y/h])
    if len(points) < 3:
        return None
    return np.median(points, axis=0).round(5).tolist()


def refine(rgb, pixels):
    # Train two foreground/background Gaussian mixtures in a narrow boundary band.
    binary = pixels.astype(np.uint8)
    core = cv.erode(binary, np.ones((9, 9), np.uint8))
    outer = cv.dilate(binary, np.ones((7, 7), np.uint8))
    if core.any() and (outer == 0).any():
        g = np.where(pixels, cv.GC_PR_FGD, cv.GC_PR_BGD).astype(np.uint8)
        g[outer == 0] = cv.GC_BGD
        g[core == 1] = cv.GC_FGD
        cv.grabCut(rgb, g, None, None, None, 2, cv.GC_INIT_WITH_MASK)
        binary = (g & 1)
    count, labels, stats, _ = cv.connectedComponentsWithStats(binary)
    keep = stats[:, 4] > binary.size*.001
    keep[0] = False
    return (keep[labels]*255).astype(np.uint8)


def detect(image):
    image = ImageOps.exif_transpose(image).convert("RGB")
    image.thumbnail((1024, 1024))
    rgb = np.array(image)
    h, w = rgb.shape[:2]
    x = cv.resize(rgb, (512, 512), interpolation=cv.INTER_AREA) / 255.
    x = ((x-[.485, .456, .406])/[.229, .224, .225]).transpose(2, 0, 1)
    net = model()
    logits = net.run(None, {net.get_inputs()[0].name: x[None].astype("float32")})[0][0]
    prob = np.exp(logits-logits.max(axis=0))
    prob /= prob.sum(axis=0)
    classes = cv.resize(prob.argmax(axis=0).astype("uint8"), (w,h), interpolation=cv.INTER_NEAREST)
    vp = vanishing_point(rgb)
    result = []
    for label, name in [(3, "Floor"), (0, "Back Wall"), (5, "Ceiling"), (70, "Countertop"), (10, "Cabinet"), (35, "Wardrobe")]:
        if (classes == label).mean() < .028:
            continue
        mask = refine(rgb, classes == label)
        if (mask > 0).mean() < .018:
            continue
        visible = cv.findNonZero(mask)
        x0, y0, width, height = cv.boundingRect(visible)
        l, r, t, b = x0/w, (x0+width)/w, y0/h, (y0+height)/h
        hull = cv.approxPolyDP(cv.convexHull(visible), 1., True).reshape(-1, 2)
        poly = (hull/[w,h]).round(6).tolist()
        _, _, _, (cx, cy) = cv.minMaxLoc(cv.distanceTransform(mask, cv.DIST_L2, 5))
        confidence = float(cv.resize(prob[label], (w,h))[mask>0].mean())
        quad = [[l,t],[r,t],[r,b],[l,b]]
        if name in ("Floor","Ceiling","Countertop"):
            floor = name != "Ceiling"
            far, near = (t,b) if floor else (b,t)
            # A depth prior is used only for calibration when lines do not constrain the horizon.
            vx, vy = vp or [.5, far + (far-near)*.65]
            ratio = (far-vy)/(near-vy or .001)
            if not .12 < ratio < .88:
                ratio = .45
                confidence *= .65
            edge = [[vx+(u-vx)*ratio,far] for u in (l,r)]
            if floor:
                quad[:2] = edge
            else:
                quad[2:] = edge[::-1]
            if vp is None:
                confidence *= .7
        data = cv.imencode(".png", mask)[1]
        result.append(dict(id=str(label), name=name, polygon=poly, quad=quad,
                           width=3600, height=3000 if name=="Floor" else 2500, angle=0,
                           light=max(.1, float(np.median(cv.cvtColor(rgb,cv.COLOR_RGB2GRAY)[mask>0]))/255),
                           confidence=round(confidence,3), pin=[cx/w,cy/h],
                           mask="data:image/png;base64," + base64.b64encode(data).decode(),
                           **({"vp":vp} if vp and name=="Floor" else {})))
    return result


@app.post("/analyze")
def analyze(file: UploadFile = File(...)):
    if not gate.acquire(blocking=False):
        raise HTTPException(429, "Analysis busy")
    try:
        data = file.file.read(25*1024*1024+1)
        if len(data)>25*1024*1024:
            raise HTTPException(413)
        image = Image.open(io.BytesIO(data), formats=["PNG","JPEG","WEBP"])
        if image.width*image.height>32_000_000:
            raise HTTPException(413)
        return {"surfaces":detect(image)}
    except (OSError, ValueError) as exc:
        raise HTTPException(422, "Could not process image") from exc
    finally:
        gate.release()