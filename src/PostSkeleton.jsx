import React from "react";

export default function PostSkeleton() {
  return (
    <div className="post-card" aria-hidden="true">
      <div className="post-header">
        <div style={{ display: "flex", alignItems: "center", gap: "11px" }}>
          <div
            className="skeleton"
            style={{ width: 40, height: 40, borderRadius: 13, flexShrink: 0 }}
          />
          <div>
            <div
              className="skeleton"
              style={{ width: 112, height: 14, marginBottom: 6 }}
            />
            <div className="skeleton" style={{ width: 70, height: 10 }} />
          </div>
        </div>
        <div
          className="skeleton"
          style={{ width: 56, height: 22, borderRadius: 999 }}
        />
      </div>
      <div
        className="skeleton"
        style={{ width: "86%", height: 14, marginBottom: 8 }}
      />
      <div
        className="skeleton"
        style={{ width: "62%", height: 14, marginBottom: 14 }}
      />
      <div
        className="skeleton"
        style={{ width: "100%", height: 185, borderRadius: 14 }}
      />
    </div>
  );
}
