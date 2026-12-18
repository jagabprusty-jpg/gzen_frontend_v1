import React, { useId } from "react";
import { createPortal } from "react-dom";

const BURST_PARTICLES = [
  { id: 1, x: 8, y: 82, dx: 24, dy: -520, scale: 0.9, rot: -18, delay: 0, kind: "heart", color: "#FD713F" },
  { id: 2, x: 16, y: 88, dx: -16, dy: -610, scale: 1.15, rot: 14, delay: 45, kind: "heart", color: "#E21982" },
  { id: 3, x: 24, y: 78, dx: 30, dy: -490, scale: 0.75, rot: 25, delay: 20, kind: "spark", color: "#A743FD" },
  { id: 4, x: 31, y: 90, dx: -22, dy: -640, scale: 1.05, rot: -12, delay: 70, kind: "heart", color: "#8F34FB" },
  { id: 5, x: 38, y: 84, dx: 18, dy: -560, scale: 0.85, rot: 20, delay: 10, kind: "diamond", color: "#FF9C7A" },
  { id: 6, x: 45, y: 92, dx: -28, dy: -680, scale: 1.25, rot: -22, delay: 55, kind: "heart", color: "#FD713F" },
  { id: 7, x: 52, y: 86, dx: 22, dy: -620, scale: 1.1, rot: 15, delay: 0, kind: "heart", color: "#E21982" },
  { id: 8, x: 59, y: 90, dx: -14, dy: -540, scale: 0.8, rot: -26, delay: 80, kind: "spark", color: "#C490FF" },
  { id: 9, x: 66, y: 82, dx: 26, dy: -600, scale: 1.0, rot: 12, delay: 30, kind: "heart", color: "#9A3BFB" },
  { id: 10, x: 74, y: 88, dx: -20, dy: -550, scale: 0.9, rot: -15, delay: 65, kind: "diamond", color: "#FD713F" },
  { id: 11, x: 82, y: 84, dx: 18, dy: -630, scale: 1.15, rot: 22, delay: 15, kind: "heart", color: "#E21982" },
  { id: 12, x: 90, y: 90, dx: -24, dy: -510, scale: 0.85, rot: -19, delay: 50, kind: "heart", color: "#A743FD" },
  { id: 13, x: 14, y: 58, dx: 36, dy: -390, scale: 0.7, rot: 30, delay: 90, kind: "spark", color: "#FF9C7A" },
  { id: 14, x: 35, y: 64, dx: -32, dy: -420, scale: 0.95, rot: -10, delay: 40, kind: "heart", color: "#FD713F" },
  { id: 15, x: 62, y: 62, dx: 34, dy: -430, scale: 0.9, rot: 16, delay: 60, kind: "heart", color: "#8F34FB" },
  { id: 16, x: 86, y: 60, dx: -30, dy: -400, scale: 0.75, rot: -24, delay: 85, kind: "diamond", color: "#E21982" },
];

export default function LikeBurstOverlay({ burstKey }) {
  const uid = useId().replace(/:/g, "");
  const heroGradId = `zgenHeroHeartGrad-${uid}`;

  if (!burstKey || typeof document === "undefined") return null;

  return createPortal(
    <div key={burstKey} className="zgen-like-screen-overlay" aria-hidden="true">
      <div className="zgen-like-screen-flash" />
      <div className="zgen-like-center-stage">
        <div className="zgen-like-shockwave" />
        <div className="zgen-like-shockwave zgen-like-shockwave-delay" />
        <svg
          className="zgen-like-hero-heart"
          width="88"
          height="88"
          viewBox="0 0 24 24"
          fill={`url(#${heroGradId})`}
        >
          <defs>
            <linearGradient id={heroGradId} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6811FD" />
              <stop offset="45%" stopColor="#E21982" />
              <stop offset="100%" stopColor="#FD713F" />
            </linearGradient>
          </defs>
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
      </div>

      {BURST_PARTICLES.map((p) => (
        <span
          key={p.id}
          className="zgen-like-particle"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            color: p.color,
            animationDelay: `${p.delay}ms`,
            "--dx": `${p.dx}px`,
            "--dy": `${p.dy}px`,
            "--rot": `${p.rot}deg`,
            "--p-scale": p.scale,
          }}
        >
          {p.kind === "heart" ? (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          ) : p.kind === "diamond" ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="12 2 22 12 12 22 2 12" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 1L14.8 9.2L23 12L14.8 14.8L12 23L9.2 14.8L1 12L9.2 9.2L12 1Z" />
            </svg>
          )}
        </span>
      ))}
    </div>,
    document.body
  );
}
