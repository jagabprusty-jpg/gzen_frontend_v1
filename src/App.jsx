import React, { useCallback, useEffect, useRef, useState } from "react";
import { filterPostsByMediaType, postsAPI, usersAPI } from "./api";
import { AuthProvider, useAuth } from "./AuthContext";
import AuthModal from "./AuthModal";
import {
  clearAllAppCaches,
  commentsCache,
  feedCache,
  followListCache,
  profileCache,
} from "./cache";
import ConfirmModal from "./ConfirmModal";
import FollowListModal from "./FollowListModal";
import LinkifiedText from "./LinkifiedText";
import Navbar from "./Navbar";
import PostCard from "./PostCard";
import PostSkeleton from "./PostSkeleton";
import UploadModal from "./UploadModal";
import ZgenLogo from "./ZgenLogo";

const FEED_FILTERS = [
  { label: "All", value: "" },
  { label: "Text", value: "text" },
  { label: "Images", value: "image" },
  { label: "GIFs", value: "gif" },
  { label: "Documents", value: "document" },
];

const PROFILE_FILTERS = [
  { label: "All Posts", value: "" },
  { label: "Text", value: "text" },
  { label: "Images", value: "image" },
  { label: "GIFs", value: "gif" },
  { label: "Documents", value: "document" },
];

const FEED_PAGE_SIZE = 20;
const PROFILE_PAGE_SIZE = 20;

function getInitialSharedPostId() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("post");
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function isTextPost(post) {
  return post.media_type === "text" || !post.media_url;
}

function buildProfilePageFromPosts(allPosts, mediaType, offset = 0) {
  const filtered = filterPostsByMediaType(allPosts || [], mediaType);
  const items = filtered.slice(offset, offset + PROFILE_PAGE_SIZE);
  return {
    items,
    hasMore:
      items.length === PROFILE_PAGE_SIZE &&
      offset + items.length < filtered.length,
  };
}

function ChannelApp() {
  const {
    user,
    loading: authLoading,
    updateUser,
    requireAuth,
  } = useAuth();

  const [posts, setPosts] = useState([]);
  const [filter, setFilter] = useState("");
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [feedHasMore, setFeedHasMore] = useState(false);
  const [feedLoadingMore, setFeedLoadingMore] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);

  // Shared post (?post=<id>) deep-link state
  const [sharedPostId, setSharedPostId] = useState(getInitialSharedPostId);
  const [sharedPost, setSharedPost] = useState(null);
  const [loadingSharedPost, setLoadingSharedPost] = useState(() =>
    Boolean(getInitialSharedPostId())
  );
  const [sharedPostError, setSharedPostError] = useState("");

  // Profile & paginated profile posts state
  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileFilter, setProfileFilter] = useState("");
  const [profilePosts, setProfilePosts] = useState([]);
  const [loadingProfilePosts, setLoadingProfilePosts] = useState(false);
  const [profileHasMore, setProfileHasMore] = useState(false);
  const [profileLoadingMore, setProfileLoadingMore] = useState(false);
  const [unfollowConfirmOpen, setUnfollowConfirmOpen] = useState(false);
  const [togglingFollow, setTogglingFollow] = useState(false);
  const [followModalTab, setFollowModalTab] = useState(null);

  // Edit bio state (own profile only)
  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState("");
  const [savingBio, setSavingBio] = useState(false);
  const [bioError, setBioError] = useState("");

  const feedRequestIdRef = useRef(0);
  const feedLoadingMoreRef = useRef(false);
  const feedSentinelRef = useRef(null);
  const feedScrollYRef = useRef(0);

  const profileRequestIdRef = useRef(0);
  const loadingMoreRef = useRef(false);
  const profileSentinelRef = useRef(null);

  // Tracks auth user ID across login/logout without refreshing on simple page switches
  const lastAuthUserIdRef = useRef(undefined);
  const initialSharedLoadedRef = useRef(false);

  // Scroll-to-top button visibility
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const fetchPostsPage = useCallback(
    async (mediaType, { limit = FEED_PAGE_SIZE, offset = 0 } = {}) => {
      const res = await postsAPI.list({
        mediaType,
        limit,
        offset,
      });
      const rawItems = Array.isArray(res.data) ? res.data : [];
      return {
        items: filterPostsByMediaType(rawItems, mediaType),
        hasMore: rawItems.length === limit,
      };
    },
    []
  );

  const loadFeed = useCallback(
    async (mediaType = filter, { forceRefresh = false } = {}) => {
      if (!forceRefresh) {
        const cached = feedCache.get(mediaType);
        if (cached) {
          feedLoadingMoreRef.current = false;
          setFeedLoadingMore(false);
          setPosts(cached.items);
          setFeedHasMore(cached.hasMore);
          setLoadingPosts(false);
          return;
        }
      }

      const reqId = ++feedRequestIdRef.current;
      feedLoadingMoreRef.current = false;
      setFeedLoadingMore(false);
      setLoadingPosts(true);
      try {
        const page = await fetchPostsPage(mediaType, {
          limit: FEED_PAGE_SIZE,
          offset: 0,
        });
        if (reqId !== feedRequestIdRef.current) return;
        feedCache.set(mediaType, {
          items: page.items,
          hasMore: page.hasMore,
        });
        setPosts(page.items);
        setFeedHasMore(page.hasMore);
      } catch (err) {
        console.error("Failed to load feed:", err);
      } finally {
        if (reqId === feedRequestIdRef.current) {
          setLoadingPosts(false);
        }
      }
    },
    [fetchPostsPage, filter]
  );

  // Initial feed load once auth finishes, and reload ONLY if auth user actually changes (login/logout)
  useEffect(() => {
    if (authLoading) return;
    const currentUserId = user?.id ?? null;

    if (lastAuthUserIdRef.current === undefined) {
      lastAuthUserIdRef.current = currentUserId;
      const timer = setTimeout(() => {
        loadFeed(filter);
      }, 0);
      return () => clearTimeout(timer);
    }

    if (lastAuthUserIdRef.current !== currentUserId) {
      lastAuthUserIdRef.current = currentUserId;
      clearAllAppCaches();
      const timer = setTimeout(() => {
        loadFeed(filter, { forceRefresh: true });
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [authLoading, filter, loadFeed, user?.id]);

  // Load ?post=<id> spotlight once
  useEffect(() => {
    if (!sharedPostId || initialSharedLoadedRef.current) return;
    initialSharedLoadedRef.current = true;
    let active = true;
    postsAPI
      .detail(sharedPostId)
      .then((res) => {
        if (active) {
          setSharedPost(res.data);
          if (Array.isArray(res.data?.comments)) {
            commentsCache.set(res.data.id, res.data.comments);
          }
          setSharedPostError("");
        }
      })
      .catch(() => {
        if (active) {
          setSharedPost(null);
          setSharedPostError(
            "The shared post could not be found or may have been deleted."
          );
        }
      })
      .finally(() => {
        if (active) setLoadingSharedPost(false);
      });
    return () => {
      active = false;
    };
  }, [sharedPostId]);

  const handleLoadMoreFeedPosts = useCallback(async () => {
    if (
      profile ||
      feedLoadingMoreRef.current ||
      !feedHasMore ||
      loadingPosts
    ) {
      return;
    }

    const reqId = feedRequestIdRef.current;
    feedLoadingMoreRef.current = true;
    setFeedLoadingMore(true);

    try {
      const page = await fetchPostsPage(filter, {
        limit: FEED_PAGE_SIZE,
        offset: posts.length,
      });
      if (reqId !== feedRequestIdRef.current) return;

      setPosts((prev) => {
        const seenIds = new Set(prev.map((p) => p.id));
        const nextItems = page.items.filter((p) => !seenIds.has(p.id));
        const merged = [...prev, ...nextItems];
        feedCache.set(filter, {
          items: merged,
          hasMore: page.hasMore && nextItems.length > 0,
        });
        return merged;
      });
      setFeedHasMore(page.hasMore);
    } catch (err) {
      console.error("Failed to load more feed posts:", err);
    } finally {
      if (reqId === feedRequestIdRef.current) {
        feedLoadingMoreRef.current = false;
        setFeedLoadingMore(false);
      }
    }
  }, [
    feedHasMore,
    fetchPostsPage,
    filter,
    loadingPosts,
    posts.length,
    profile,
  ]);

  useEffect(() => {
    if (profile || !feedHasMore || loadingPosts) {
      return;
    }

    const sentinel = feedSentinelRef.current;
    let observer = null;
    if (sentinel && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            handleLoadMoreFeedPosts();
          }
        },
        { rootMargin: "240px 0px" }
      );
      observer.observe(sentinel);
    }

    const onScrollNearBottom = () => {
      const scrollBottom = window.innerHeight + window.scrollY;
      const docHeight = document.documentElement.scrollHeight;
      if (scrollBottom >= docHeight - 260) {
        handleLoadMoreFeedPosts();
      }
    };

    window.addEventListener("scroll", onScrollNearBottom, { passive: true });
    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener("scroll", onScrollNearBottom);
    };
  }, [feedHasMore, handleLoadMoreFeedPosts, loadingPosts, profile]);

  const handleClearSharedPost = () => {
    setSharedPostId(null);
    setSharedPost(null);
    setSharedPostError("");
    setLoadingSharedPost(false);
    const params = new URLSearchParams(window.location.search);
    if (params.has("post")) {
      params.delete("post");
      const nextSearch = params.toString();
      const nextUrl = nextSearch
        ? `${window.location.pathname}?${nextSearch}`
        : window.location.pathname;
      window.history.replaceState({}, "", nextUrl);
    }
  };

  const handleFilterChange = (nextFilter) => {
    if (nextFilter === filter) return;
    setFilter(nextFilter);
    loadFeed(nextFilter);
  };

  const handleReturnToFeed = ({ restoreScroll = false } = {}) => {
    profileRequestIdRef.current += 1;
    loadingMoreRef.current = false;
    setProfile(null);
    setProfilePosts([]);
    setProfileHasMore(false);
    setProfileLoadingMore(false);
    setFollowModalTab(null);
    setEditingBio(false);
    setBioError("");

    const cached = feedCache.get(filter);
    if (cached) {
      setPosts(cached.items);
      setFeedHasMore(cached.hasMore);
      setLoadingPosts(false);
    } else {
      loadFeed(filter);
    }

    if (restoreScroll) {
      requestAnimationFrame(() => {
        window.scrollTo({ top: feedScrollYRef.current, behavior: "auto" });
      });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSelectProfile = async (username, { forceRefresh = false } = {}) => {
    if (!profile) {
      feedScrollYRef.current = window.scrollY;
    }

    const cleanUsername = username.trim().toLowerCase();
    const reqId = ++profileRequestIdRef.current;
    loadingMoreRef.current = false;
    setFollowModalTab(null);
    setEditingBio(false);
    setBioError("");
    setProfileLoadingMore(false);
    setLoadingProfilePosts(false);
    setProfileFilter("");
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (!forceRefresh) {
      const cached = profileCache.get(cleanUsername);
      if (cached) {
        const defaultPage =
          cached.postsByFilter[""] ||
          buildProfilePageFromPosts(cached.profile.posts, "", 0);
        setProfile(cached.profile);
        setProfilePosts(defaultPage.items);
        setProfileHasMore(defaultPage.hasMore);
        setLoadingProfile(false);
        return;
      }
    }

    setLoadingProfile(true);
    setProfilePosts([]);
    setProfileHasMore(false);
    try {
      const data = await usersAPI.posts(cleanUsername, {
        limit: PROFILE_PAGE_SIZE,
        offset: 0,
        mediaType: "",
      });
      if (reqId !== profileRequestIdRef.current) return;

      profileCache.set(cleanUsername, {
        profile: data.profile,
        postsByFilter: {
          "": { items: data.items, hasMore: data.hasMore },
        },
      });
      setProfile(data.profile);
      setProfilePosts(data.items);
      setProfileHasMore(data.hasMore);
    } catch (err) {
      console.error("Failed to load profile:", err);
    } finally {
      if (reqId === profileRequestIdRef.current) {
        setLoadingProfile(false);
      }
    }
  };

  const handleProfileFilterChange = (nextFilter) => {
    if (!profile || nextFilter === profileFilter) return;
    loadingMoreRef.current = false;
    setProfileFilter(nextFilter);
    setProfileLoadingMore(false);
    setLoadingProfilePosts(false);

    const cacheKey = profile.username.toLowerCase();
    const cached = profileCache.get(cacheKey);
    const cachedFilterPage = cached?.postsByFilter?.[nextFilter];

    if (cachedFilterPage) {
      setProfilePosts(cachedFilterPage.items);
      setProfileHasMore(cachedFilterPage.hasMore);
      return;
    }

    const nextPage = buildProfilePageFromPosts(profile.posts || [], nextFilter, 0);
    if (cached) {
      cached.postsByFilter[nextFilter] = nextPage;
    }
    setProfilePosts(nextPage.items);
    setProfileHasMore(nextPage.hasMore);
  };

  const handleLoadMoreProfilePosts = useCallback(() => {
    if (
      !profile ||
      loadingMoreRef.current ||
      !profileHasMore ||
      loadingProfile ||
      loadingProfilePosts
    ) {
      return;
    }

    loadingMoreRef.current = true;
    setProfileLoadingMore(true);

    const nextPage = buildProfilePageFromPosts(
      profile.posts || [],
      profileFilter,
      profilePosts.length
    );

    setProfilePosts((prev) => {
      const seenIds = new Set(prev.map((p) => p.id));
      const nextItems = nextPage.items.filter((p) => !seenIds.has(p.id));
      const merged = [...prev, ...nextItems];

      const cacheKey = profile.username.toLowerCase();
      const cached = profileCache.get(cacheKey);
      if (cached) {
        cached.postsByFilter[profileFilter] = {
          items: merged,
          hasMore: nextPage.hasMore,
        };
      }
      return merged;
    });
    setProfileHasMore(nextPage.hasMore);
    loadingMoreRef.current = false;
    setProfileLoadingMore(false);
  }, [
    loadingProfile,
    loadingProfilePosts,
    profile,
    profileFilter,
    profileHasMore,
    profilePosts.length,
  ]);

  useEffect(() => {
    if (!profile || !profileHasMore || loadingProfile || loadingProfilePosts) {
      return;
    }

    const sentinel = profileSentinelRef.current;
    let observer = null;
    if (sentinel && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            handleLoadMoreProfilePosts();
          }
        },
        { rootMargin: "240px 0px" }
      );
      observer.observe(sentinel);
    }

    const onScrollNearBottom = () => {
      const scrollBottom = window.innerHeight + window.scrollY;
      const docHeight = document.documentElement.scrollHeight;
      if (scrollBottom >= docHeight - 260) {
        handleLoadMoreProfilePosts();
      }
    };

    window.addEventListener("scroll", onScrollNearBottom, { passive: true });
    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener("scroll", onScrollNearBottom);
    };
  }, [
    handleLoadMoreProfilePosts,
    loadingProfile,
    loadingProfilePosts,
    profile,
    profileHasMore,
  ]);

  const executeToggleFollow = async () => {
    if (!profile) return;
    setTogglingFollow(true);
    try {
      const res = await usersAPI.toggleFollow(profile.id);
      const updatedFollowersCount = res.data.followers_count;
      const nowFollowing = res.data.following;

      setProfile((prev) => {
        if (!prev) return prev;
        const nextProfile = {
          ...prev,
          is_following: nowFollowing,
          followers_count: updatedFollowersCount,
        };
        const cached = profileCache.get(prev.username.toLowerCase());
        if (cached) {
          cached.profile = nextProfile;
        }
        return nextProfile;
      });

      followListCache.deleteByPrefix(`${profile.username.toLowerCase()}:`);
      if (user) {
        const myCached = profileCache.get(user.username.toLowerCase());
        if (myCached) {
          myCached.profile = {
            ...myCached.profile,
            following_count: Math.max(
              0,
              myCached.profile.following_count + (nowFollowing ? 1 : -1)
            ),
          };
        }
        followListCache.deleteByPrefix(`${user.username.toLowerCase()}:`);
      }

      setUnfollowConfirmOpen(false);
    } catch (err) {
      console.error(err);
    } finally {
      setTogglingFollow(false);
    }
  };

  const handleFollowButtonClick = () => {
    if (!profile) return;
    requireAuth(() => {
      if (profile.is_following) {
        setUnfollowConfirmOpen(true);
      } else {
        executeToggleFollow();
      }
    });
  };

  const handleFollowModalToggle = ({
    targetUserId,
    following,
    targetFollowersCount,
  }) => {
    setProfile((prev) => {
      if (!prev) return prev;
      let next = prev;
      if (prev.id === targetUserId) {
        next = {
          ...next,
          is_following: following,
          followers_count: targetFollowersCount,
        };
      }
      if (user && prev.id === user.id && targetUserId !== user.id) {
        next = {
          ...next,
          following_count: Math.max(
            0,
            prev.following_count + (following ? 1 : -1)
          ),
        };
      }
      const cached = profileCache.get(prev.username.toLowerCase());
      if (cached) {
        cached.profile = next;
      }
      return next;
    });

    if (user) {
      const myCached = profileCache.get(user.username.toLowerCase());
      if (myCached && (!profile || profile.id !== user.id)) {
        myCached.profile = {
          ...myCached.profile,
          following_count: Math.max(
            0,
            myCached.profile.following_count + (following ? 1 : -1)
          ),
        };
      }
      followListCache.deleteByPrefix(`${user.username.toLowerCase()}:`);
    }
  };

  const handleStartEditBio = () => {
    if (!profile) return;
    setBioDraft(profile.bio || "");
    setBioError("");
    setEditingBio(true);
  };

  const handleCancelEditBio = () => {
    setEditingBio(false);
    setBioError("");
  };

  const handleSaveBio = async (e) => {
    e.preventDefault();
    if (!profile || savingBio) return;
    setBioError("");
    setSavingBio(true);
    try {
      const res = await usersAPI.updateBio(bioDraft);
      const savedBio = res.data.bio ?? null;
      updateUser({ bio: savedBio });
      setProfile((prev) => {
        if (!prev) return prev;
        const nextProfile = { ...prev, bio: savedBio };
        const cached = profileCache.get(prev.username.toLowerCase());
        if (cached) {
          cached.profile = nextProfile;
        }
        return nextProfile;
      });
      setEditingBio(false);
    } catch (err) {
      setBioError(err.response?.data?.detail || "Could not update bio.");
    } finally {
      setSavingBio(false);
    }
  };

  const handlePostCreated = (newPost) => {
    const matchesFeedFilter =
      !filter ||
      (filter === "text" ? isTextPost(newPost) : newPost.media_type === filter);

    if (matchesFeedFilter) {
      setPosts((prev) => [newPost, ...prev]);
    }

    for (const [key, cached] of feedCache.entries()) {
      const matchesKey =
        !key ||
        (key === "text" ? isTextPost(newPost) : newPost.media_type === key);
      if (matchesKey) {
        feedCache.set(key, {
          ...cached,
          items: [newPost, ...cached.items.filter((p) => p.id !== newPost.id)],
        });
      }
    }

    const authorKey = newPost.author.username.toLowerCase();
    const authorCached = profileCache.get(authorKey);
    if (authorCached) {
      authorCached.profile = {
        ...authorCached.profile,
        posts: [newPost, ...(authorCached.profile.posts || [])],
        posts_count: authorCached.profile.posts_count + 1,
      };
      for (const [pKey, pData] of Object.entries(authorCached.postsByFilter)) {
        const matchesKey =
          !pKey ||
          (pKey === "text" ? isTextPost(newPost) : newPost.media_type === pKey);
        if (matchesKey) {
          authorCached.postsByFilter[pKey] = {
            ...pData,
            items: [newPost, ...pData.items.filter((p) => p.id !== newPost.id)],
          };
        }
      }
    }

    if (profile && profile.id === newPost.author.id) {
      setProfile((prev) => ({
        ...prev,
        posts: [newPost, ...(prev.posts || [])],
        posts_count: prev.posts_count + 1,
      }));
      const matchesProfileFilter =
        !profileFilter ||
        (profileFilter === "text"
          ? isTextPost(newPost)
          : newPost.media_type === profileFilter);
      if (matchesProfileFilter) {
        setProfilePosts((prev) => [newPost, ...prev]);
      }
    }
  };

  const handlePostUpdated = (updatedPost) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === updatedPost.id ? updatedPost : p))
    );
    for (const [key, cached] of feedCache.entries()) {
      feedCache.set(key, {
        ...cached,
        items: cached.items.map((p) =>
          p.id === updatedPost.id ? updatedPost : p
        ),
      });
    }

    if (sharedPost && sharedPost.id === updatedPost.id) {
      setSharedPost((prev) => ({ ...prev, ...updatedPost }));
    }

    for (const [, pCached] of profileCache.entries()) {
      pCached.profile = {
        ...pCached.profile,
        posts: (pCached.profile.posts || []).map((p) =>
          p.id === updatedPost.id ? updatedPost : p
        ),
      };
      for (const [pKey, pData] of Object.entries(pCached.postsByFilter)) {
        pCached.postsByFilter[pKey] = {
          ...pData,
          items: pData.items.map((p) =>
            p.id === updatedPost.id ? updatedPost : p
          ),
        };
      }
    }

    if (profile) {
      setProfile((prev) => ({
        ...prev,
        posts: (prev.posts || []).map((p) =>
          p.id === updatedPost.id ? updatedPost : p
        ),
      }));
      setProfilePosts((prev) =>
        prev.map((p) => (p.id === updatedPost.id ? updatedPost : p))
      );
    }
  };

  const handlePostDeleted = (postId) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    commentsCache.delete(postId);

    for (const [key, cached] of feedCache.entries()) {
      feedCache.set(key, {
        ...cached,
        items: cached.items.filter((p) => p.id !== postId),
      });
    }

    if (sharedPost && sharedPost.id === postId) {
      handleClearSharedPost();
    }

    for (const [, pCached] of profileCache.entries()) {
      const hadPost = (pCached.profile.posts || []).some((p) => p.id === postId);
      if (hadPost) {
        pCached.profile = {
          ...pCached.profile,
          posts: pCached.profile.posts.filter((p) => p.id !== postId),
          posts_count: Math.max(0, pCached.profile.posts_count - 1),
        };
        for (const [pKey, pData] of Object.entries(pCached.postsByFilter)) {
          pCached.postsByFilter[pKey] = {
            ...pData,
            items: pData.items.filter((p) => p.id !== postId),
          };
        }
      }
    }

    if (profile) {
      setProfile((prev) => ({
        ...prev,
        posts: (prev.posts || []).filter((p) => p.id !== postId),
        posts_count: Math.max(0, prev.posts_count - 1),
      }));
      setProfilePosts((prev) => prev.filter((p) => p.id !== postId));
    }
  };

  const visibleFeedPosts = sharedPost
    ? posts.filter((p) => p.id !== sharedPost.id)
    : posts;

  const isOwnProfile = Boolean(user && profile && user.id === profile.id);

  return (
    <div className="page-shell">
      <Navbar
        onOpenUpload={() => setUploadOpen(true)}
        onGoFeed={() => handleReturnToFeed({ restoreScroll: false })}
        onSelectProfile={(username) => handleSelectProfile(username)}
      />

      <main className="main-container">
        {loadingProfile ? (
          <div>
            <div
              className="skeleton"
              style={{ height: 180, borderRadius: 16, marginBottom: 18 }}
            />
            <PostSkeleton />
          </div>
        ) : profile ? (
          <div>
            <div className="profile-top-bar">
              <button
                type="button"
                onClick={() => handleReturnToFeed({ restoreScroll: true })}
                className="back-btn"
              >
                ← Back to Global Feed
              </button>

              <button
                type="button"
                onClick={() =>
                  handleSelectProfile(profile.username, { forceRefresh: true })
                }
                className="refresh-pill-btn"
                title="Refresh profile"
              >
                ↻ Refresh
              </button>
            </div>

            <section className="profile-card">
              <div className="profile-cover" />
              <div className="profile-body">
                <div className="profile-header-row">
                  <div className="profile-avatar">
                    {profile.username.slice(0, 1).toUpperCase()}
                  </div>

                  {isOwnProfile ? (
                    !editingBio && (
                      <button
                        type="button"
                        onClick={handleStartEditBio}
                        className="profile-edit-bio-btn"
                      >
                        ✎ Edit Bio
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={handleFollowButtonClick}
                      disabled={togglingFollow}
                      className={`profile-follow-btn ${
                        profile.is_following ? "profile-follow-btn-active" : ""
                      }`}
                    >
                      {togglingFollow ? (
                        <span
                          className={
                            profile.is_following ? "spinner-dark" : "spinner"
                          }
                        />
                      ) : profile.is_following ? (
                        "Following ✓"
                      ) : (
                        "+ Follow"
                      )}
                    </button>
                  )}
                </div>

                <h2 className="profile-username">@{profile.username}</h2>

                {editingBio && isOwnProfile ? (
                  <form onSubmit={handleSaveBio} className="profile-bio-form">
                    <textarea
                      value={bioDraft}
                      onChange={(e) => setBioDraft(e.target.value)}
                      maxLength={255}
                      rows={3}
                      placeholder="Write a short bio about yourself..."
                      aria-label="Edit your bio"
                      className="modal-textarea profile-bio-textarea"
                    />
                    {bioError && <div className="modal-error">{bioError}</div>}
                    <div className="profile-bio-actions">
                      <span className="profile-bio-count">
                        {bioDraft.length}/255
                      </span>
                      <div className="profile-bio-btns">
                        <button
                          type="button"
                          onClick={handleCancelEditBio}
                          disabled={savingBio}
                          className="profile-bio-cancel-btn"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingBio}
                          className="profile-bio-save-btn"
                        >
                          {savingBio ? <span className="spinner" /> : "Save Bio"}
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <p className="profile-bio">
                    {profile.bio ? (
                      <LinkifiedText text={profile.bio} />
                    ) : (
                      "This creator hasn't added a bio yet."
                    )}
                  </p>
                )}

                <div className="profile-joined">
                  Joined{" "}
                  {new Date(profile.created_at).toLocaleDateString(undefined, {
                    month: "short",
                    year: "numeric",
                  })}
                </div>

                <div className="stats-grid">
                  <div className="stat-box">
                    <div className="stat-num">{profile.posts_count}</div>
                    <div className="stat-label">Posts</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFollowModalTab("followers")}
                    className="stat-box stat-box-btn"
                    title={`View @${profile.username}'s followers`}
                  >
                    <div className="stat-num">
                      {profile.followers_count.toLocaleString()}
                    </div>
                    <div className="stat-label">Followers ↗</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFollowModalTab("following")}
                    className="stat-box stat-box-btn"
                    title={`View accounts @${profile.username} follows`}
                  >
                    <div className="stat-num">
                      {profile.following_count.toLocaleString()}
                    </div>
                    <div className="stat-label">Following ↗</div>
                  </button>
                </div>
              </div>
            </section>

            <div className="filter-bar" role="tablist" aria-label="Filter profile posts">
              {PROFILE_FILTERS.map((tab) => (
                <button
                  key={tab.value || "all"}
                  type="button"
                  role="tab"
                  aria-selected={profileFilter === tab.value}
                  onClick={() => handleProfileFilterChange(tab.value)}
                  className={`filter-btn ${
                    profileFilter === tab.value ? "filter-btn-active" : ""
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {loadingProfilePosts ? (
              <>
                <PostSkeleton />
                <PostSkeleton />
              </>
            ) : profilePosts.length === 0 ? (
              <div className="empty-card">
                No {profileFilter || ""} posts from @{profile.username} yet.
              </div>
            ) : (
              <>
                {profilePosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onPostUpdated={handlePostUpdated}
                    onPostDeleted={handlePostDeleted}
                    onSelectProfile={handleSelectProfile}
                  />
                ))}

                <div
                  ref={profileSentinelRef}
                  aria-hidden="true"
                  style={{ height: 1 }}
                />

                <div className="profile-load-more-wrap">
                  {profileHasMore ? (
                    <button
                      type="button"
                      onClick={handleLoadMoreProfilePosts}
                      disabled={profileLoadingMore}
                      className="profile-load-more-btn"
                    >
                      {profileLoadingMore ? (
                        <>
                          <span className="spinner-dark" />
                          <span>Loading more posts...</span>
                        </>
                      ) : (
                        "Load More"
                      )}
                    </button>
                  ) : (
                    <div className="profile-end-message">All posts loaded</div>
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          <div>
            {loadingSharedPost && <PostSkeleton />}

            {!loadingSharedPost && sharedPostError && (
              <div className="shared-error-banner">
                <span>{sharedPostError}</span>
                <button
                  type="button"
                  onClick={handleClearSharedPost}
                  className="shared-clear-btn"
                >
                  Dismiss
                </button>
              </div>
            )}

            {!loadingSharedPost && sharedPost && (
              <section className="shared-spotlight" aria-label="Shared post">
                <div className="shared-spotlight-header">
                  <span className="shared-spotlight-label">
                    🔗 Highlighted Shared Post
                  </span>
                  <button
                    type="button"
                    onClick={handleClearSharedPost}
                    className="shared-clear-btn"
                  >
                    Show All Posts
                  </button>
                </div>
                <PostCard
                  post={sharedPost}
                  onPostUpdated={handlePostUpdated}
                  onPostDeleted={handlePostDeleted}
                  onSelectProfile={handleSelectProfile}
                />
              </section>
            )}

            <div className="stream-hero">
              <div className="stream-hero-copy">
                <h1 className="stream-hero-title">
                  <span className="stream-live-dot" aria-hidden="true" />
                  <span>zgen stream</span>
                </h1>
                <p className="stream-hero-sub">
                  Visual drops, ideas, GIFs, and files from the community.
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadFeed(filter, { forceRefresh: true })}
                disabled={loadingPosts}
                className="refresh-pill-btn"
                title="Refresh feed"
              >
                ↻ Refresh
              </button>
            </div>

            <div className="feed-toolbar">
              <div className="filter-bar" role="tablist" aria-label="Filter feed">
                {FEED_FILTERS.map((tab) => (
                  <button
                    key={tab.value || "all"}
                    type="button"
                    role="tab"
                    aria-selected={filter === tab.value}
                    onClick={() => handleFilterChange(tab.value)}
                    className={`filter-btn ${
                      filter === tab.value ? "filter-btn-active" : ""
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingPosts ? (
              <>
                <PostSkeleton />
                <PostSkeleton />
              </>
            ) : visibleFeedPosts.length === 0 && !sharedPost ? (
              <div className="empty-card">
                <h3 style={{ margin: "0 0 6px" }}>Nothing here yet</h3>
                <p style={{ margin: 0, fontSize: 14 }}>
                  Sign in and click <strong>+ Create</strong> to share text, an
                  image, GIF, or document on zgen.
                </p>
              </div>
            ) : (
              <>
                {visibleFeedPosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onPostUpdated={handlePostUpdated}
                    onPostDeleted={handlePostDeleted}
                    onSelectProfile={handleSelectProfile}
                  />
                ))}

                <div
                  ref={feedSentinelRef}
                  aria-hidden="true"
                  style={{ height: 1 }}
                />

                <div className="profile-load-more-wrap">
                  {feedHasMore ? (
                    <button
                      type="button"
                      onClick={handleLoadMoreFeedPosts}
                      disabled={feedLoadingMore}
                      className="profile-load-more-btn"
                    >
                      {feedLoadingMore ? (
                        <>
                          <span className="spinner-dark" />
                          <span>Loading more posts...</span>
                        </>
                      ) : (
                        "Load More"
                      )}
                    </button>
                  ) : (
                    <div className="profile-end-message">All posts loaded</div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </main>

      <footer className="zgen-footer">
        <div className="zgen-footer-inner">
          <ZgenLogo size={22} showWordmark />
          <span className="zgen-footer-meta">
            Next-gen social stream · Built for creators
          </span>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="zgen-footer-top-link"
          >
            Back to top ↑
          </button>
        </div>
      </footer>

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="scroll-top-btn"
          title="Back to top"
        >
          ↑ Top
        </button>
      )}

      <AuthModal />
      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onPostCreated={handlePostCreated}
      />
      <ConfirmModal
        isOpen={unfollowConfirmOpen}
        title={`Unfollow @${profile?.username}?`}
        message="You can always follow them again later from their profile."
        confirmText="Unfollow"
        cancelText="Keep Following"
        danger={true}
        loading={togglingFollow}
        onConfirm={executeToggleFollow}
        onCancel={() => setUnfollowConfirmOpen(false)}
      />
      {profile && followModalTab && (
        <FollowListModal
          key={`${profile.username}-${followModalTab}`}
          isOpen={Boolean(followModalTab)}
          username={profile.username}
          initialTab={followModalTab}
          followersCount={profile.followers_count}
          followingCount={profile.following_count}
          onClose={() => setFollowModalTab(null)}
          onSelectProfile={handleSelectProfile}
          onFollowToggled={handleFollowModalToggle}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ChannelApp />
    </AuthProvider>
  );
}
