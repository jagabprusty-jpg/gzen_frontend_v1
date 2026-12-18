import React, { useId } from "react";

export default function ZgenLogo({
  size = 34,
  showWordmark = true,
  className = "",
}) {
  const uid = useId().replace(/:/g, "");
  const gradId = `zgen-grad-${uid}`;
  const glowId = `zgen-glow-${uid}`;

  return (
    <span className={`zgen-logo ${className}`.trim()}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="zgen-logo-mark"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="12"
            y1="12"
            x2="52"
            y2="52"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#6811FD" />
            <stop offset="38%" stopColor="#9A3BFB" />
            <stop offset="72%" stopColor="#E21982" />
            <stop offset="100%" stopColor="#FD713F" />
          </linearGradient>
          <linearGradient
            id={glowId}
            x1="0"
            y1="0"
            x2="64"
            y2="64"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#8F34FB" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#FD713F" stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <rect
          x="1"
          y="1"
          width="62"
          height="62"
          rx="16"
          fill="#100C1F"
          stroke={`url(#${glowId})`}
          strokeWidth="1.75"
        />
        <path
          d="M16 15.5H46.5C48.3 15.5 49.2 17.7 47.9 19L26.4 40.2H48L44.2 48.5H17.5C15.7 48.5 14.8 46.3 16.1 45L37.6 23.8H20.4L16 15.5Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M16 15.5H46.5C47.7 15.5 48.5 16.4 48.5 17.5L37.6 23.8H20.4L16 15.5Z"
          fill="#FFFFFF"
          fillOpacity="0.12"
        />
      </svg>
      {showWordmark && <span className="zgen-wordmark">zgen</span>}
    </span>
  );
}
