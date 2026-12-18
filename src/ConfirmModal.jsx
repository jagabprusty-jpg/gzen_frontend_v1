import React, { useEffect } from "react";

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !loading) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, loading, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop modal-backdrop-confirm"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        className="modal-card modal-card-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`confirm-icon-wrap ${danger ? "confirm-icon-danger" : ""}`}
          aria-hidden="true"
        >
          {danger ? "⚠️" : "❓"}
        </div>
        <h3 id="confirm-modal-title" className="confirm-title">
          {title}
        </h3>
        <p className="confirm-message">{message}</p>

        <div className="confirm-actions">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="confirm-cancel-btn"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`confirm-submit-btn ${danger ? "confirm-submit-danger" : ""}`}
          >
            {loading ? <span className="spinner" /> : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
