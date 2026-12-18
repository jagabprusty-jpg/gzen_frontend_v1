import axios from "axios";

export const API_BASE = "https://zgen-162m.onrender.com";

const api = axios.create({
  baseURL: API_BASE,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authAPI = {
  register: (data) => api.post("/auth/register", data),
  login: (data) => api.post("/auth/login", data),
  me: () => api.get("/auth/me"),
};

export const postsAPI = {
  list: (mediaTypeOrOpts = "", opts = {}) => {
    const {
      mediaType = "",
      limit = 20,
      offset = 0,
    } = typeof mediaTypeOrOpts === "object" && mediaTypeOrOpts !== null
      ? mediaTypeOrOpts
      : { mediaType: mediaTypeOrOpts, ...opts };
    const params = { limit, offset };
    if (mediaType) params.media_type = mediaType;
    return api.get("/posts", { params });
  },
  detail: (postId) => api.get(`/posts/${postId}`),
  create: (formData) =>
    api.post("/posts", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  delete: (postId) => api.delete(`/posts/${postId}`),
  toggleLike: (postId) => api.post(`/posts/${postId}/like`),
  addComment: (postId, content) =>
    api.post(`/posts/${postId}/comments`, { content }),
};

export const filterPostsByMediaType = (posts = [], mediaType = "") => {
  if (!mediaType) return posts;
  if (mediaType === "text") {
    return posts.filter((p) => p.media_type === "text" || !p.media_url);
  }
  return posts.filter((p) => p.media_type === mediaType);
};

export const usersAPI = {
  profile: (username) => api.get(`/users/${encodeURIComponent(username)}`),
  search: (q, limit = 10) => api.get("/users/search", { params: { q, limit } }),
  followers: (username, { limit = 30, offset = 0, q = "" } = {}) => {
    const params = { limit, offset };
    if (q) params.q = q;
    return api.get(`/users/${encodeURIComponent(username)}/followers`, { params });
  },
  following: (username, { limit = 30, offset = 0, q = "" } = {}) => {
    const params = { limit, offset };
    if (q) params.q = q;
    return api.get(`/users/${encodeURIComponent(username)}/following`, { params });
  },
  posts: async (username, { limit = 20, offset = 0, mediaType = "" } = {}) => {
    const params = { limit, offset };
    if (mediaType && mediaType !== "text") {
      params.media_type = mediaType;
    }
    const res = await api.get(`/users/${encodeURIComponent(username)}`, { params });
    const allUserPosts = res.data?.posts || [];
    const filtered = filterPostsByMediaType(allUserPosts, mediaType);
    const items = filtered.slice(offset, offset + limit);
    return {
      profile: res.data,
      items,
      hasMore: items.length === limit && offset + items.length < filtered.length,
    };
  },
  toggleFollow: (userId) => api.post(`/users/${userId}/follow`),
  updateBio: (bio) => api.patch("/users/me/bio", { bio }),
};

export default api;
