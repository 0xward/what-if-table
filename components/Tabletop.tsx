"use client";

import { useCallback, useEffect, useRef } from "react";
import type { SimulationResult, TableObject } from "@/lib/types";

interface TabletopProps {
  objects: TableObject[];
  result: SimulationResult;
  cameraOn: boolean;
  onMove: (id: string, x: number, y: number) => void;
  onCameraError: (message: string) => void;
}

function RoleGlyph({ role }: { role: TableObject["role"] }) {
  if (role === "river") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M2 8c3-2.4 6-2.4 9 0s6 2.4 9 0" />
        <path d="M2 13c3-2.4 6-2.4 9 0s6 2.4 9 0" />
        <path d="M2 18c3-2.4 6-2.4 9 0s6 2.4 9 0" />
      </svg>
    );
  }
  if (role === "dam") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 3v18M12 3v18M17 3v18M4 8h16M4 16h16" />
      </svg>
    );
  }
  if (role === "school") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 21V9l8-5 8 5v12" />
        <path d="M2 21h20M12 4V2M12 2h4l-1.4 1.6L16 5.2h-4" />
        <path d="M9.5 21v-5h5v5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 11 12 4l8 7" />
      <path d="M6 9.5V20h12V9.5" />
      <path d="M10 20v-5h4v5" />
    </svg>
  );
}

export default function Tabletop({
  objects,
  result,
  cameraOn,
  onMove,
  onCameraError,
}: TabletopProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const dragIdRef = useRef<string | null>(null);
  const resultRef = useRef(result);
  resultRef.current = result;

  useEffect(() => {
    if (!cameraOn) return;
    let stream: MediaStream | null = null;
    let cancelled = false;

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((mediaStream) => {
        if (cancelled) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = mediaStream;
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          void videoRef.current.play();
        }
      })
      .catch(() => {
        onCameraError(
          "Camera access was denied or is unavailable. The sample table still works.",
        );
      });

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [cameraOn, onCameraError]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    if (!canvas || !frame) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    let animation = 0;
    const draw = (time: number) => {
      const { width, height } = frame.getBoundingClientRect();
      const scale = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(width * scale)) {
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
      }
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, width, height);

      const current = resultRef.current;
      const cellWidth = width / current.cols;
      const cellHeight = height / current.rows;
      for (let row = 0; row < current.rows; row += 1) {
        for (let col = 0; col < current.cols; col += 1) {
          const depth = current.depth[row * current.cols + col];
          if (depth <= 0) continue;
          const shimmer = 0.05 * Math.sin(time / 480 + col * 0.35 + row * 0.22);
          const alpha = Math.min(0.82, 0.34 + depth * 0.9 + shimmer);
          context.fillStyle = `rgba(23, 105, 170, ${alpha.toFixed(3)})`;
          context.fillRect(
            col * cellWidth - 0.5,
            row * cellHeight - 0.5,
            cellWidth + 1,
            cellHeight + 1,
          );
        }
      }
      animation = requestAnimationFrame(draw);
    };
    animation = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animation);
  }, []);

  const moveFromPointer = useCallback(
    (event: React.PointerEvent) => {
      const id = dragIdRef.current;
      const frame = frameRef.current;
      if (!id || !frame) return;
      const rect = frame.getBoundingClientRect();
      const x = Math.min(0.97, Math.max(0.03, (event.clientX - rect.left) / rect.width));
      const y = Math.min(0.95, Math.max(0.05, (event.clientY - rect.top) / rect.height));
      onMove(id, x, y);
    },
    [onMove],
  );

  const impactById = new Map(result.impacts.map((impact) => [impact.objectId, impact]));

  return (
    <div
      ref={frameRef}
      className={`tabletop${cameraOn ? " tabletop-camera" : ""}`}
      onPointerMove={moveFromPointer}
      onPointerUp={() => {
        dragIdRef.current = null;
      }}
      onPointerLeave={() => {
        dragIdRef.current = null;
      }}
    >
      {cameraOn && <video ref={videoRef} className="tabletop-video" muted playsInline />}
      <canvas ref={canvasRef} className="tabletop-water" />
      {objects.map((object) => {
        const impact = impactById.get(object.id);
        const flooded =
          Boolean(impact?.flooded) &&
          (object.role === "home" || object.role === "school");
        return (
          <button
            key={object.id}
            type="button"
            className={`token token-${object.role}${flooded ? " token-flooded" : ""}`}
            style={{ left: `${object.x * 100}%`, top: `${object.y * 100}%` }}
            onPointerDown={(event) => {
              event.preventDefault();
              dragIdRef.current = object.id;
              (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
            }}
            aria-label={`${object.label}, ${object.standIn}${flooded ? ", flooded" : ""}. Drag to move.`}
          >
            <span className="token-glyph">
              <RoleGlyph role={object.role} />
            </span>
            <span className="token-label">
              {object.label}
              <small>{object.standIn}</small>
            </span>
            {flooded && <span className="token-badge">flooded</span>}
          </button>
        );
      })}
      <p className="tabletop-hint">
        {cameraOn
          ? "Camera preview. Object recognition arrives in the next phase; drag the role tokens over your real objects."
          : "Drag the objects. The flood recomputes as you move them."}
      </p>
    </div>
  );
}
