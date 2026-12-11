"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { useLanguage } from "@/i18n/language";

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A box from two corners, in the picture's own pixels. */
const boxBetween = (a: { x: number; y: number }, b: { x: number; y: number }): Box => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  w: Math.abs(a.x - b.x),
  h: Math.abs(a.y - b.y),
});

/**
 * Before an Aadhaar photo leaves the phone, the person drags across the first 8 digits to cover them in solid black
 * (UIDAI and RBI: a kept copy shows only the last 4). The boxes are painted into the picture itself and it is saved
 * again as a new JPEG, so the covered digits are gone from the file, not hidden on top of it.
 */
export function AadhaarCover({ photo, onSend, onCancel }: { photo: Blob; onSend: (covered: Blob) => void; onCancel: () => void }) {
  const { t } = useLanguage();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [live, setLive] = useState<Box | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let opened: ImageBitmap | null = null;
    let gone = false;
    void createImageBitmap(photo).then((bitmap) => {
      if (gone) return bitmap.close();
      opened = bitmap;
      setImage(bitmap);
    });
    return () => {
      gone = true;
      opened?.close();
    };
  }, [photo]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !image) return;
    c.width = image.width;
    c.height = image.height;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(image, 0, 0);
    ctx.fillStyle = "#000";
    for (const b of live ? [...boxes, live] : boxes) ctx.fillRect(b.x, b.y, b.w, b.h);
  }, [image, boxes, live]);

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * c.width) / r.width, y: ((e.clientY - r.top) * c.height) / r.height };
  }

  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = point(e);
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (start.current) setLive(boxBetween(start.current, point(e)));
  }

  function up(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!start.current) return;
    const box = boxBetween(start.current, point(e));
    start.current = null;
    setLive(null);
    // A tap is not a box: a box is at least a little wide and tall.
    const min = (canvas.current?.width ?? 1000) / 100;
    if (box.w >= min && box.h >= min / 2) setBoxes((all) => [...all, box]);
  }

  function send() {
    const c = canvas.current;
    if (!c || !boxes.length) return;
    c.toBlob((blob) => blob && onSend(blob), "image/jpeg", 0.85);
  }

  return (
    <div className="mt-3 flex flex-col gap-3 rounded-xl border-2 border-brand p-4">
      <h3 className="font-semibold">{t("docsCoverTitle")}</h3>
      <p>{t("docsCoverBody")}</p>
      <p className="font-mono text-sm text-ink-soft">{t("docsCoverExample")}</p>
      <canvas
        ref={canvas}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => ((start.current = null), setLive(null))}
        className="w-full touch-none rounded-lg border border-line bg-line"
        aria-label={t("docsCoverTitle")}
      />
      {!boxes.length && <p className="text-sm text-ink-soft">{t("docsCoverNone")}</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={!boxes.length} onClick={send}>
          {t("docsCoverSend")}
        </Button>
        <Button variant="secondary" disabled={!boxes.length} onClick={() => setBoxes((all) => all.slice(0, -1))}>
          {t("docsCoverUndo")}
        </Button>
        <Button variant="link" onClick={onCancel}>
          {t("docsCoverCancel")}
        </Button>
      </div>
    </div>
  );
}
