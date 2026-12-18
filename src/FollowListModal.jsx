import React, { useCallback, useEffect, useRef, useState } from "react";
import { usersAPI } from "./api";
import { useAuth } from "./AuthContext";
import { followListCache } from "./cache";

const PAGE_SIZE = 30;

export default function FollowListModal({
  isOpen,
  username,
  initialTab = "followers",
  followersCount = 0,
  followingCount = 0,
  onClose,
  onSelectProfile,
  onFollowToggled,
}) {
  const { user, requireAuth } = useAuth();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [togglingId, setTogglingId] = useState(null);

  const requestIdRef = useRef(0);
  const loadingMoreRef = useRef(false);

  // Sync tab whenever modal opens with a chosen initialTab
  const prevOpenRef = useRef(false);
  useEffect(() => {
    if (isOpen && !prevOpenRef.current) {
      prevOpenRef.current = true;
    } else if (!isOpen && prevOpenRef.current) {
      prevOpenRef.current = false;
    }
  }, [isOpen]);

  // Debounce search query inside modal
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Escape key handler
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const fetchList = useCallback(
    async ({ tab, offset, query, append }) => {
      if (!username) return;
      const cacheKey = `${username.toLowerCase()}:${tab}:${offset}:${query.toLowerCase()}`;
      const cached = followListCache.get(cacheKey);
      if (cached) {
        setTotal(cached.total);
        setHasMore(cached.hasMore);
        if (append) {
          setUsers((prev) => {
            const seen = new Set(prev.map((item) => item.id));
            return [
              ...prev,
              ...cached.users.filter((item) => !seen.has(item.id)),
            ];
          });
        } else {
          setUsers(cached.users);
        }
        setLoading(false);
        setLoadingMore(false);
        loadingMoreRef.current = false;
        return;
      }

      const reqId = ++requestIdRef.current;
      if (append) {
        loadingMoreRef.current = true;
        setLoadingMore(true);
      } else {
        loadingMoreRef.current = false;
        setLoadingMore(false);
        setLoading(true);
        setError("");
      }

      try {
        const apiFn =
          tab === "followers" ? usersAPI.followers : usersAPI.following;
        const res = await apiFn(username, {
          limit: PAGE_SIZE,
          offset,
          q: query,
        });
        if (reqId !== requestIdRef.current) return;

        const data = res.data || {};
        const nextUsers = Array.isArray(data.users) ? data.users : [];
        const nextTotal = Number(data.total || 0);
        const nextHasMore = Boolean(data.has_more);

        followListCache.set(cacheKey, {
          total: nextTotal,
          hasMore: nextHasMore,
          users: nextUsers,
        });

        setTotal(nextTotal);
        setHasMore(nextHasMore);
        if (append) {
          setUsers((prev) => {
            const seen = new Set(prev.map((item) => item.id));
            return [...prev, ...nextUsers.filter((item) => !seen.has(item.id))];
          });
        } else {
          setUsers(nextUsers);
        }
      } catch (err) {
        if (reqId === requestIdRef.current) {
          setError(err.response?.data?.detail || "Could not load users.");
        }
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
          loadingMoreRef.current = false;
        }
      }
    },
    [username]
  );

  // Trigger fetch when modal opens or tab / debouncedQuery / username changes
  useEffect(() => {
    if (!isOpen || !username) return;
    const timer = setTimeout(() => {
      fetchList({
        tab: activeTab,
        offset: 0,
        query: debouncedQuery,
        append: false,
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [activeTab, debouncedQuery, fetchList, isOpen, username]);

  // Reset local tab/search when parent switches initialTab on open
  const handleSwitchTab = (nextTab) => {
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    setSearchQuery("");
    setDebouncedQuery("");
    setUsers([]);
    setHasMore(false);
  };

  const handleLoadMore = () => {
    if (loading || loadingMoreRef.current || !hasMore) return;
    fetchList({
      tab: activeTab,
      offset: users.length,
      query: debouncedQuery,
      append: true,
    });
  };

  const handleListScroll = (e) => {
    if (!hasMore || loading || loadingMoreRef.current) return;
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 80) {
      handleLoadMore();
    }
  };

  const handleToggleFollowRow = (targetUser) => {
    requireAuth(async () => {
      setTogglingId(targetUser.id);
      try {
        const res = await usersAPI.toggleFollow(targetUser.id);
        const nowFollowing = Boolean(res.data.following);
        setUsers((prev) =>
          prev.map((u) =>
            u.id === targetUser.id ? { ...u, is_following: nowFollowing } : u
          )
        );
        for (const [k, cachedPage] of followListCache.entries()) {
          followListCache.set(k, {
            ...cachedPage,
            users: cachedPage.users.map((u) =>
              u.id === targetUser.id ? { ...u, is_following: nowFollowing } : u
            ),
          });
        }
        if (onFollowToggled) {
          onFollowToggled({
            targetUserId: targetUser.id,
            following: nowFollowing,
            targetFollowersCount: res.data.followers_count,
          });
        }
      } catch (err) {
        console.error("Failed to toggle follow:", err);
      } finally {
        setTogglingId(null);
      }
    });
  };

  const handleSelectUser = (selectedUsername) => {
    onClose();
    onSelectProfile(selectedUsername);
  };

  if (!isOpen || !username) return null;

  const displayFollowersCount =
    activeTab === "followers" && !debouncedQuery && !loading
      ? total
      : followersCount;
  const displayFollowingCount =
    activeTab === "following" && !debouncedQuery && !loading
      ? total
      : followingCount;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card follow-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="follow-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h3 id="follow-modal-title" className="modal-title">
              @{username}
            </h3>
            <p className="modal-subtitle">
              {activeTab === "followers"
                ? "People following this creator"
                : "Accounts this user follows"}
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

        <div className="modal-tab-group" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "followers"}
            onClick={() => handleSwitchTab("followers")}
            className={`modal-tab-btn ${
              activeTab === "followers" ? "modal-tab-btn-active" : ""
            }`}
          >
            Followers ({displayFollowersCount.toLocaleString()})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "following"}
            onClick={() => handleSwitchTab("following")}
            className={`modal-tab-btn ${
              activeTab === "following" ? "modal-tab-btn-active" : ""
            }`}
          >
            Following ({displayFollowingCount.toLocaleString()})
          </button>
        </div>

        <div className="follow-search-wrap">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${activeTab} by @username...`}
            aria-label={`Search ${activeTab}`}
            className="modal-input follow-search-input"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="follow-search-clear"
              aria-label="Clear filter"
            >
              ✕
            </button>
          )}
        </div>

        {error && <div className="modal-error">{error}</div>}

        <div className="follow-list-scroll" onScroll={handleListScroll}>
          {loading ? (
            <div className="follow-skeleton-list">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div key={idx} className="follow-skeleton-row">
                  <div
                    className="skeleton"
                    style={{ width: 38, height: 38, borderRadius: 12 }}
                  />
                  <div style={{ flex: 1 }}>
                    <div
                      className="skeleton"
                      style={{ width: "45%", height: 13, marginBottom: 6 }}
                    />
                    <div
                      className="skeleton"
                      style={{ width: "75%", height: 10 }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : users.length === 0 ? (
            <div className="follow-empty">
              {debouncedQuery
                ? `No users matching "@${debouncedQuery}"`
                : activeTab === "followers"
                ? "No followers yet."
                : "Not following anyone yet."}
            </div>
          ) : (
            <>
              {users.map((u) => {
                const isSelf = user && user.id === u.id;
                const isToggling = togglingId === u.id;
                return (
                  <div key={u.id} className="follow-user-row">
                    <button
                      type="button"
                      onClick={() => handleSelectUser(u.username)}
                      className="follow-user-info-btn"
                    >
                      <span className="follow-user-avatar">
                        {u.username.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="follow-user-text">
                        <span className="follow-user-name">@{u.username}</span>
                        {u.bio && (
                          <span className="follow-user-bio">{u.bio}</span>
                        )}
                      </span>
                    </button>

                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => handleToggleFollowRow(u)}
                        disabled={isToggling}
                        className={`follow-row-btn ${
                          u.is_following ? "follow-row-btn-active" : ""
                        }`}
                      >
                        {isToggling ? (
                          <span
                            className={
                              u.is_following ? "spinner-dark" : "spinner"
                            }
                          />
                        ) : u.is_following ? (
                          "Following"
                        ) : (
                          "Follow"
                        )}
                      </button>
                    )}
                  </div>
                );
              })}

              {hasMore && (
                <div className="follow-load-more-wrap">
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    className="profile-load-more-btn"
                  >
                    {loadingMore ? (
                      <>
                        <span className="spinner-dark" />
                        <span>Loading more...</span>
                      </>
                    ) : (
                      "Load More"
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
