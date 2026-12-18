import React, { useEffect, useRef, useState } from "react";
import { postsAPI } from "./api";
import { useAuth } from "./AuthContext";

const BLOCKED_VIDEO_EXTS = [".mp4", ".mov", ".avi", ".mkv", ".webm", ".m4v", ".flv", ".wmv"];

export default function UploadModal({ isOpen, onClose, onPostCreated }) {
  const { user, setAuthModalOpen } = useAuth();
  const [file, setFile] = useState(null);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    setError("");
    const selected = e.target.files?.[0];
    if (!selected) {
      setFile(null);
      return;
    }

    const lowerName = selected.name.toLowerCase();
    const isVideo =
      selected.type.startsWith("video/") ||
      BLOCKED_VIDEO_EXTS.some((ext) => lowerName.endsWith(ext));

    if (isVideo) {
      setFile(null);
      e.target.value = "";
      setError(
        "Videos are not supported. Choose an image, GIF, or document (PDF, DOC, DOCX, TXT)."
      );
      return;
    }

    setFile(selected);
  };

  const handleRemoveFile = () => {
    setFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      onClose();
      setAuthModalOpen(true);
      return;
    }

    const cleanCaption = caption.trim();
    if (!cleanCaption && !file) {
      setError("Write a post caption, attach a file, or do both.");
      return;
    }

    setError("");
    setUploading(true);
    try {
      const formData = new FormData();
      if (cleanCaption) {
        formData.append("caption", cleanCaption);
      }
      if (file) {
        formData.append("file", file);
      }
      const res = await postsAPI.create(formData);
      onPostCreated(res.data);
      setFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setCaption("");
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not publish post.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h3 id="upload-modal-title" className="modal-title">
              Create Post
            </h3>
            <p className="modal-subtitle">
              Post text only, attach an image/GIF/document (up to 10 MB), or
              share both. Videos are not allowed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="modal-close-btn"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {error && <div className="modal-error">{error}</div>}

        <form onSubmit={handleSubmit} className="modal-form">
          <textarea
            placeholder="What's on your mind? (optional if attaching a file)"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            rows={4}
            className="modal-textarea"
          />

          <div className="upload-file-row">
            <label className="upload-file-trigger">
              <span aria-hidden="true">📎</span>
              <span>{file ? "Change Attachment" : "Attach Image, GIF, or Document"}</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,.pdf,.doc,.docx,.txt"
                onChange={handleFileChange}
                className="upload-file-input-hidden"
              />
            </label>

            {file && (
              <button
                type="button"
                onClick={handleRemoveFile}
                className="upload-clear-file-btn"
              >
                Remove
              </button>
            )}
          </div>

          {file && (
            <div className="upload-file-info">
              Attached: <strong>{file.name}</strong> (
              {(file.size / 1024).toFixed(1)} KB)
            </div>
          )}

          <button type="submit" disabled={uploading} className="modal-submit-btn">
            {uploading ? <span className="spinner" /> : "Publish to zgen"}
          </button>
        </form>
      </div>
    </div>
  );
}
