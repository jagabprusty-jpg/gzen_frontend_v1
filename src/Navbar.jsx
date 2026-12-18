import React, { useEffect, useRef, useState } from "react";
import { usersAPI } from "./api";
import { useAuth } from "./AuthContext";
import { searchCache } from "./cache";
import ConfirmModal from "./ConfirmModal";
import ZgenLogo from "./ZgenLogo";

export default function Navbar({ onOpenUpload, onGoFeed, onSelectProfile }) {
  const { user, setAuthModalOpen, logout, requireAuth } = useAuth();
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  // Username search state
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searchError, setSearchError] = useState("");

  const searchWrapRef = useRef(null);
  const searchReqIdRef = useRef(0);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setDropdownOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced user search (cached by query)
  useEffect(() => {
    const clean = searchQuery.trim().replace(/^@+/, "");
    if (!clean) return;

    const cacheKey = clean.toLowerCase();
    const cached = searchCache.get(cacheKey);
    if (cached) {
      const timer = setTimeout(() => {
        setResults(cached);
        setSearching(false);
        setSearchError("");
        setActiveIndex(-1);
        setDropdownOpen(true);
      }, 0);
      return () => clearTimeout(timer);
    }

    const reqId = ++searchReqIdRef.current;
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const res = await usersAPI.search(clean, 8);
        if (reqId !== searchReqIdRef.current) return;
        const list = Array.isArray(res.data) ? res.data : [];
        searchCache.set(cacheKey, list);
        setResults(list);
        setActiveIndex(-1);
        setDropdownOpen(true);
      } catch {
        if (reqId === searchReqIdRef.current) {
          setResults([]);
          setSearchError("Could not search users right now.");
          setDropdownOpen(true);
        }
      } finally {
        if (reqId === searchReqIdRef.current) {
          setSearching(false);
        }
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchQuery(val);
    const clean = val.trim().replace(/^@+/, "");
    if (!clean) {
      searchReqIdRef.current += 1;
      setResults([]);
      setSearching(false);
      setSearchError("");
      setDropdownOpen(false);
      setActiveIndex(-1);
    } else {
      setDropdownOpen(true);
    }
  };

  const handleChooseUser = (username) => {
    setDropdownOpen(false);
    setActiveIndex(-1);
    setSearchQuery("");
    setResults([]);
    onSelectProfile(username);
  };

  const handleSearchKeyDown = async (e) => {
    if (e.key === "Escape") {
      setDropdownOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (e.key === "ArrowDown") {
      if (results.length > 0) {
        e.preventDefault();
        setDropdownOpen(true);
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
      return;
    }

    if (e.key === "ArrowUp") {
      if (results.length > 0) {
        e.preventDefault();
        setDropdownOpen(true);
        setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
      }
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      const clean = searchQuery.trim().replace(/^@+/, "").toLowerCase();
      if (!clean) return;

      if (activeIndex >= 0 && results[activeIndex]) {
        handleChooseUser(results[activeIndex].username);
        return;
      }

      const exact = results.find((r) => r.username.toLowerCase() === clean);
      if (exact) {
        handleChooseUser(exact.username);
        return;
      }

      if (results.length === 1 && !searching) {
        handleChooseUser(results[0].username);
        return;
      }

      const reqId = ++searchReqIdRef.current;
      setSearching(true);
      setSearchError("");
      try {
        const res = await usersAPI.search(clean, 8);
        if (reqId !== searchReqIdRef.current) return;
        const list = Array.isArray(res.data) ? res.data : [];
        searchCache.set(clean, list);
        const matchedExact = list.find((r) => r.username.toLowerCase() === clean);
        if (matchedExact) {
          handleChooseUser(matchedExact.username);
        } else if (list.length === 1) {
          handleChooseUser(list[0].username);
        } else {
          setResults(list);
          setDropdownOpen(true);
        }
      } catch {
        if (reqId === searchReqIdRef.current) {
          setSearchError("Could not search users right now.");
          setDropdownOpen(true);
        }
      } finally {
        if (reqId === searchReqIdRef.current) {
          setSearching(false);
        }
      }
    }
  };

  const handleClearSearch = () => {
    searchReqIdRef.current += 1;
    setSearchQuery("");
    setResults([]);
    setSearching(false);
    setSearchError("");
    setDropdownOpen(false);
    setActiveIndex(-1);
  };

  const handleConfirmLogout = () => {
    logout();
    setLogoutConfirmOpen(false);
  };

  const cleanDisplayQuery = searchQuery.trim().replace(/^@+/, "");

  return (
    <>
      <header className="navbar-header">
        <div className="navbar-inner">
          <div className="navbar-top-row">
            <button
              type="button"
              onClick={onGoFeed}
              className="navbar-brand"
              aria-label="zgen home"
            >
              <ZgenLogo size={30} showWordmark />
            </button>

            <div className="navbar-actions">
              <button
                type="button"
                onClick={() => requireAuth(() => onOpenUpload())}
                className="navbar-upload-btn"
                aria-label="Create post"
              >
                <span aria-hidden="true">+</span>
                <span className="navbar-btn-label">Create</span>
              </button>

              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => onSelectProfile(user.username)}
                    className="navbar-profile-pill"
                    title={`View @${user.username}'s profile`}
                    aria-label={`View @${user.username}'s profile`}
                  >
                    <span className="navbar-mini-avatar">
                      {user.username.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="navbar-username">@{user.username}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLogoutConfirmOpen(true)}
                    className="navbar-logout-btn"
                    title="Log Out"
                    aria-label="Log Out"
                  >
                    <svg
                      className="navbar-logout-icon"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                    <span className="navbar-logout-label">Log Out</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="navbar-login-btn"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>

          <div className="navbar-search-wrap" ref={searchWrapRef}>
            <div className="navbar-search-box">
              <span className="navbar-search-icon" aria-hidden="true">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={handleSearchChange}
                onFocus={() => {
                  if (cleanDisplayQuery) setDropdownOpen(true);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search @username..."
                aria-label="Search user by username"
                aria-expanded={dropdownOpen}
                aria-autocomplete="list"
                className="navbar-search-input"
              />
              {searching ? (
                <span
                  className="spinner-dark navbar-search-spinner"
                  aria-label="Searching"
                />
              ) : (
                searchQuery && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="navbar-search-clear"
                    aria-label="Clear search"
                  >
                    ✕
                  </button>
                )
              )}
            </div>

            {dropdownOpen && cleanDisplayQuery && (
              <div className="navbar-search-dropdown" role="listbox">
                {searching && results.length === 0 ? (
                  <div className="navbar-search-status">Searching zgen...</div>
                ) : searchError ? (
                  <div className="navbar-search-status navbar-search-error">
                    {searchError}
                  </div>
                ) : results.length === 0 ? (
                  <div className="navbar-search-status">
                    No user found matching "@{cleanDisplayQuery}"
                  </div>
                ) : (
                  results.map((u, idx) => (
                    <button
                      key={u.id}
                      type="button"
                      role="option"
                      aria-selected={idx === activeIndex}
                      onClick={() => handleChooseUser(u.username)}
                      className={`navbar-search-item ${
                        idx === activeIndex ? "navbar-search-item-active" : ""
                      }`}
                    >
                      <span className="navbar-search-avatar">
                        {u.username.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="navbar-search-meta">
                        <span className="navbar-search-username">
                          @{u.username}
                        </span>
                        {u.bio && (
                          <span className="navbar-search-bio">{u.bio}</span>
                        )}
                      </span>
                      <span className="navbar-search-followers">
                        {u.followers_count.toLocaleString()} followers
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <ConfirmModal
        isOpen={logoutConfirmOpen}
        title="Log out of zgen?"
        message="You can still explore the public zgen stream anytime, and log back in to post, like, comment, or follow."
        confirmText="Yes, Log Out"
        cancelText="Stay Signed In"
        danger={true}
        onConfirm={handleConfirmLogout}
        onCancel={() => setLogoutConfirmOpen(false)}
      />
    </>
  );
}