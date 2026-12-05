"use client";

import * as React from "react";
import { Eraser, PenLine } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Draw-to-sign pad.
 *
 * Pointer events rather than separate mouse and touch handlers: one code path
 * covers a finger on a phone, a stylus, a mouse and a laptop trackpad, and
 * `setPointerCapture` keeps the stroke attached when the pointer leaves the
 * canvas mid-signature instead of ending the line at the edge.
 *
 * The canvas is sized to its own displayed dimensions multiplied by the
 * device pixel ratio, so the mark is not a blurry upscale on a phone.
 *
 * Output is a PNG data URL written into a hidden input, so the surrounding
 * form posts it like any other field.
 */
export function SignaturePad({
  name,
  label = "Signature",
  required = false,
  error,
  hint,
  onSignedChange,
  onSignatureChange,
}: {
  name: string;
  label?: string;
  required?: boolean;
  error?: string | string[];
  hint?: string;
  onSignedChange?: (signed: boolean) => void;
  onSignatureChange?: (dataUrl: string) => void;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const drawing = React.useRef(false);
  const [hasMark, setHasMark] = React.useState(false);

  const message = Array.isArray(error) ? error[0] : error;

  // Re-scale on mount and on resize. Redrawing is not attempted — a resize
  // would distort the mark, so the pad clears and asks for it again rather
  // than silently keeping a stretched signature.
  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const scale = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(rect.width * ratio);
      canvas.height = Math.round(rect.height * ratio);

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(ratio, ratio);
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#0f172a";
    };

    scale();

    const observer = new ResizeObserver(() => {
      scale();
      clear();
    });
    observer.observe(canvas);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pointAt(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;

    const { x, y } = pointAt(event);
    ctx.beginPath();
    ctx.moveTo(x, y);
    // A tap with no drag should still leave a dot.
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;

    const { x, y } = pointAt(event);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function end() {
    if (!drawing.current) return;
    drawing.current = false;
    commit();
  }

  function commit() {
    const canvas = canvasRef.current;
    if (!canvas || !inputRef.current) return;

    const dataUrl = canvas.toDataURL("image/png");
    inputRef.current.value = dataUrl;
    setHasMark(true);
    onSignedChange?.(true);
    onSignatureChange?.(dataUrl);
  }

  function clear() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (inputRef.current) inputRef.current.value = "";
    setHasMark(false);
    onSignedChange?.(false);
    onSignatureChange?.("");
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium">
          {label}
          {required && (
            <span className="ml-0.5 text-destructive" aria-hidden="true">
              *
            </span>
          )}
        </span>
        {hasMark && (
          <Button type="button" variant="ghost" size="sm" onClick={clear}>
            <Eraser className="size-3.5" />
            Clear and sign again
          </Button>
        )}
      </div>

      <div
        className={cn(
          "relative overflow-hidden rounded-ds-control border-2 border-dashed bg-white",
          message ? "border-destructive" : "border-ds-line-strong",
        )}
      >
        <canvas
          ref={canvasRef}
          // touch-none stops the browser scrolling the page while a finger is
          // drawing; without it a signature on a phone just pans the form.
          className="block h-40 w-full cursor-crosshair touch-none"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          aria-label={label}
          role="img"
        />

        {!hasMark && (
          <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 text-sm text-slate-400">
            <PenLine className="size-5" aria-hidden="true" />
            Sign here — use your finger, a stylus, the mouse or the trackpad
          </span>
        )}

        {/* Signature line, drawn under the writing area like a paper form. */}
        <span
          className="pointer-events-none absolute inset-x-6 bottom-6 border-b border-slate-300"
          aria-hidden="true"
        />
      </div>

      <input ref={inputRef} type="hidden" name={name} />

      {hint && !message && <p className="text-xs text-muted-foreground">{hint}</p>}
      {message && (
        <p className="text-xs font-medium text-destructive" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
