import React, { useEffect, useRef, useState } from "react";
import { API_BASE, postsAPI } from "./api";
import { useAuth } from "./AuthContext";
import { commentsCache } from "./cache";
import ConfirmModal from "./ConfirmModal";
import { formatCompactCount } from "./formatters";
import LikeBurstOverlay from "./LikeBurstOverlay";
import LinkifiedText from "./LinkifiedText";
import ShareModal from "./ShareModal";

function formatTimeAgo(isoString) {
  const diffSeconds = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
  if (diffSeconds < 60) return "Just now";
  const mins = Math.floor(diffSeconds / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function PostCard({
  post,
  onPostUpdated,
  onPostDeleted,
  onSelectProfile,
}) {
  const { user, requireAuth } = useAuth();
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState(() => commentsCache.get(post.id) || []);
  const [loadedComments, setLoadedComments] = useState(
    () => commentsCache.get(post.id) !== undefined
  );
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [commentsCount, setCommentsCount] = useState(post.comments_count);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [likeBurstKey, setLikeBurstKey] = useState(0);

  const likingRef = useRef(false);
  const burstTimerRef = useRef(null);
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 });
  const touchStartPosRef = useRef({ x: 0, y: 0 });
  const lastDoubleLikeAtRef = useRef(0);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current) {
        clearTimeout(burstTimerRef.current);
      }
    };
  }, []);

  const hasMediaUrl = Boolean(post.media_url && String(post.media_url).trim());
  const isTextOnly = post.media_type === "text" || !hasMediaUrl;
  const fullMediaUrl = hasMediaUrl
    ? String(post.media_url).startsWith("http")
      ? post.media_url
      : `${API_BASE}${post.media_url}`
    : null;

  const isVisualMedia =
    !isTextOnly &&
    (post.media_type === "image" || post.media_type === "gif") &&
    Boolean(fullMediaUrl);
  const isDocumentMedia =
    !isTextOnly && post.media_type === "document" && Boolean(fullMediaUrl);

  const triggerBurst = () => {
    setLikeBurstKey((k) => k + 1);
    if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
    burstTimerRef.current = setTimeout(() => {
      setLikeBurstKey(0);
      burstTimerRef.current = null;
    }, 1050);
  };

  const handleLike = () => {
    requireAuth(async () => {
      if (likingRef.current) return;
      likingRef.current = true;

      const prevLiked = Boolean(post.liked_by_me);
      const prevCount = Number(post.likes_count || 0);
      const optimisticLiked = !prevLiked;
      const optimisticCount = Math.max(0, prevCount + (optimisticLiked ? 1 : -1));

      // Instant optimistic UI update + full-screen zgen burst when liking
      onPostUpdated({
        ...post,
        liked_by_me: optimisticLiked,
        likes_count: optimisticCount,
      });

      if (optimisticLiked) {
        triggerBurst();
      }

      try {
        const res = await postsAPI.toggleLike(post.id);
        onPostUpdated({
          ...post,
          liked_by_me: res.data.liked,
          likes_count: res.data.likes_count,
        });
      } catch (err) {
        // Roll back if request fails
        onPostUpdated({
          ...post,
          liked_by_me: prevLiked,
          likes_count: prevCount,
        });
        console.error(err);
      } finally {
        likingRef.current = false;
      }
    });
  };

  const triggerDoubleLike = (target) => {
    if (target?.closest?.("button, a, input, textarea")) return;
    const now = Date.now();
    if (now - lastDoubleLikeAtRef.current < 450) return;
    lastDoubleLikeAtRef.current = now;

    requireAuth(() => {
      if (post.liked_by_me) {
        triggerBurst();
        return;
      }
      handleLike();
    });
  };

  const handleCardDoubleClick = (e) => {
    triggerDoubleLike(e.target);
  };

  const handleCardTouchStart = (e) => {
    const touch = e.touches?.[0];
    if (!touch) return;
    touchStartPosRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleCardTouchEnd = (e) => {
    const touch = e.changedTouches?.[0];
    if (!touch) return;
    const movedX = Math.abs(touch.clientX - touchStartPosRef.current.x);
    const movedY = Math.abs(touch.clientY - touchStartPosRef.current.y);
    if (movedX > 12 || movedY > 12) return;

    const now = Date.now();
    const prevTap = lastTapRef.current;
    const dist = Math.hypot(touch.clientX - prevTap.x, touch.clientY - prevTap.y);
    if (now - prevTap.time < 320 && dist < 48) {
      lastTapRef.current = { time: 0, x: 0, y: 0 };
      triggerDoubleLike(e.target);
    } else {
      lastTapRef.current = { time: now, x: touch.clientX, y: touch.clientY };
    }
  };

  const handleToggleComments = async () => {
    const nextState = !showComments;
    setShowComments(nextState);
    if (nextState && !loadedComments) {
      setLoadingComments(true);
      try {
        const res = await postsAPI.detail(post.id);
        const fetched = res.data.comments || [];
        commentsCache.set(post.id, fetched);
        setComments(fetched);
        setLoadedComments(true);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingComments(false);
      }
    }
  };

  const handleAddComment = (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    requireAuth(async () => {
      setPostingComment(true);
      try {
        const res = await postsAPI.addComment(post.id, commentText.trim());
        const updated = [...comments, res.data];
        commentsCache.set(post.id, updated);
        setComments(updated);
        setLoadedComments(true);
        setCommentsCount(updated.length);
        setCommentText("");
        onPostUpdated({ ...post, comments_count: updated.length });
      } catch (err) {
        console.error(err);
      } finally {
        setPostingComment(false);
      }
    });
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await postsAPI.delete(post.id);
      setDeleteConfirmOpen(false);
      onPostDeleted(post.id);
    } catch (err) {
      console.error(err);
    } finally {
      setDeleting(false);
    }
  };

  const badgeColors = {
    text: {
      bg: "rgba(183, 176, 210, 0.14)",
      color: "#d7d1f0",
      border: "1px solid rgba(183, 176, 210, 0.24)",
      label: "TEXT",
    },
    image: {
      bg: "rgba(143, 52, 251, 0.18)",
      color: "#d7beff",
      border: "1px solid rgba(167, 67, 253, 0.35)",
      label: "IMAGE",
    },
    gif: {
      bg: "rgba(226, 25, 130, 0.18)",
      color: "#ff99cb",
      border: "1px solid rgba(226, 25, 130, 0.36)",
      label: "GIF",
    },
    document: {
      bg: "rgba(253, 113, 63, 0.18)",
      color: "#ffb196",
      border: "1px solid rgba(253, 113, 63, 0.36)",
      label: "DOC",
    },
  };
  const badgeKey = isTextOnly ? "text" : post.media_type;
  const badge = badgeColors[badgeKey] || badgeColors.text;

  return (
    <>
      <article
        className="post-card"
        onDoubleClick={handleCardDoubleClick}
        onTouchStart={handleCardTouchStart}
        onTouchEnd={handleCardTouchEnd}
      >
        <div className="post-header">
          <button
            type="button"
            onClick={() => onSelectProfile(post.author.username)}
            className="post-author-btn"
          >
            <span className="post-avatar">
              {post.author.username.slice(0, 1).toUpperCase()}
            </span>
            <div className="post-author-meta">
              <div className="post-username">@{post.author.username}</div>
              <div className="post-timestamp">{formatTimeAgo(post.created_at)}</div>
            </div>
          </button>

          <div className="post-header-right">
            <span
              className="post-badge"
              style={{
                background: badge.bg,
                color: badge.color,
                border: badge.border,
              }}
            >
              {badge.label}
            </span>

            {user && user.id === post.author.id && (
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(true)}
                className="post-delete-btn"
                title="Delete post"
              >
                Delete
              </button>
            )}
          </div>
        </div>

        {post.caption && (
          <p className="post-caption">
            <LinkifiedText text={post.caption} />
          </p>
        )}

        {isVisualMedia && (
          <div className="post-media-wrap">
            <img
              src={fullMediaUrl}
              alt={post.caption || post.original_filename || "Post media"}
              className="post-media-img"
              loading="lazy"
            />
          </div>
        )}

        {isDocumentMedia && (
          <div className="post-doc-box">
            <div className="post-doc-left">
              <div className="post-doc-icon" aria-hidden="true">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
              </div>
              <div className="post-doc-meta">
                <div className="post-doc-name">
                  {post.original_filename || "Document Attachment"}
                </div>
                <div className="post-doc-sub">Click to open or download</div>
              </div>
            </div>
            <a
              href={fullMediaUrl}
              target="_blank"
              rel="noreferrer"
              download={post.original_filename || true}
              className="post-doc-link"
            >
              Download
            </a>
          </div>
        )}

        <div className="post-actions-row">
          <button
            type="button"
            onClick={handleLike}
            className={`post-action-btn ${post.liked_by_me ? "post-action-btn-liked" : ""}`}
            aria-label={post.liked_by_me ? "Unlike post" : "Like post"}
            title={`${post.likes_count.toLocaleString()} likes`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill={post.liked_by_me ? "currentColor" : "none"}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            <span>{formatCompactCount(post.likes_count)}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleComments}
            className="post-action-btn"
            aria-expanded={showComments}
            title={`${commentsCount.toLocaleString()} comments`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span>{formatCompactCount(commentsCount)}</span>
          </button>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="post-action-btn post-share-btn"
            aria-label="Share post"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
            <span>Share</span>
          </button>
        </div>

        {showComments && (
          <div className="post-comments-section">
            <div className="post-comment-list">
              {loadingComments ? (
                <div className="post-empty-comments">Loading comments...</div>
              ) : comments.length === 0 ? (
                <div className="post-empty-comments">
                  No comments yet. Start the conversation!
                </div>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="post-comment-item">
                    <button
                      type="button"
                      onClick={() => onSelectProfile(c.author.username)}
                      className="post-comment-author"
                    >
                      @{c.author.username}
                    </button>
                    <span className="post-comment-text">
                      <LinkifiedText text={c.content} />
                    </span>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddComment} className="post-comment-form">
              <input
                type="text"
                placeholder={user ? "Write a comment..." : "Sign in to comment..."}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="post-comment-input"
              />
              <button
                type="submit"
                disabled={postingComment}
                className="post-comment-btn"
              >
                {postingComment ? <span className="spinner" /> : "Post"}
              </button>
            </form>
          </div>
        )}
      </article>

      <LikeBurstOverlay burstKey={likeBurstKey} />

      <ShareModal
        isOpen={shareOpen}
        post={post}
        onClose={() => setShareOpen(false)}
      />

      <ConfirmModal
        isOpen={deleteConfirmOpen}
        title="Delete this post?"
        message="This action cannot be undone. The post, its file, and all comments will be permanently removed from zgen."
        confirmText="Delete Post"
        cancelText="Keep Post"
        danger={true}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteConfirmOpen(false)}
      />
    </>
  );
}
