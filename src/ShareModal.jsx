import React, { useCallback, useEffect, useRef, useState } from "react";

function buildShareSummary(post) {
  const cleanCaption = post.caption?.trim();
  if (cleanCaption) {
    return cleanCaption.length > 140
      ? `${cleanCaption.slice(0, 137)}...`
      : cleanCaption;
  }

  const typeLabels = {
    image: "Shared an image",
    gif: "Shared a GIF",
    document: post.original_filename
      ? `Shared a document (${post.original_filename})`
      : "Shared a document",
    text: "Shared a post",
  };
  return typeLabels[post.media_type] || "Shared a post";
}

export default function ShareModal({ isOpen, post, onClose }) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  const handleClose = useCallback(() => {
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setCopied(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, handleClose]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (!isOpen || !post) return null;

  const shareUrl = `${window.location.origin}/?post=${post.id}`;
  const summary = buildShareSummary(post);
  const whatsappText = `Check out @${post.author.username}'s post on zgen: "${summary}" ${shareUrl}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const tempInput = document.createElement("textarea");
        tempInput.value = shareUrl;
        tempInput.setAttribute("readonly", "");
        tempInput.style.position = "absolute";
        tempInput.style.left = "-9999px";
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand("copy");
        document.body.removeChild(tempInput);
      }
      setCopied(true);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2200);
    } catch (err) {
      console.error("Failed to copy share link:", err);
    }
  };

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h3 id="share-modal-title" className="modal-title">
              Share Post
            </h3>
            <p className="modal-subtitle">
              Send this zgen post directly or copy its link.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="modal-close-btn"
            aria-label="Close share dialog"
          >
            ✕
          </button>
        </div>

        <div className="share-preview">
          <div className="share-preview-author">@{post.author.username}</div>
          <div className="share-preview-text">{summary}</div>
        </div>

        <div className="share-social-grid">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="share-social-link share-btn-whatsapp"
          >
            <span aria-hidden="true">💬</span>
            <span>WhatsApp</span>
          </a>

          <a
            href={facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="share-social-link share-btn-facebook"
          >
            <span aria-hidden="true">📘</span>
            <span>Facebook</span>
          </a>
        </div>

        <div className="share-copy-box">
          <input
            type="text"
            readOnly
            value={shareUrl}
            aria-label="Shareable post URL"
            onFocus={(e) => e.target.select()}
            className="share-url-input"
          />
          <button
            type="button"
            onClick={handleCopyLink}
            className={`share-copy-btn ${copied ? "share-copy-btn-copied" : ""}`}
          >
            {copied ? "✓ Copied!" : "Copy Link"}
          </button>
        </div>
      </div>
    </div>
  );
}
