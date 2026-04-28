import api from './api';

const postApi = {
  getPosts: (params) => api.get('/posts', { params }),
  getPostById: (postId) => api.get(`/posts/${postId}`),
  create: (data) => api.post('/posts', data),
  update: (postId, data) => api.put(`/posts/${postId}`, data),
  delete: (postId) => api.delete(`/posts/${postId}`),
  toggleTop: (postId) => api.put(`/posts/${postId}/top`),
  toggleFeatured: (postId) => api.put(`/posts/${postId}/featured`),
  like: (postId) => api.post(`/posts/${postId}/like`),
  collect: (postId) => api.post(`/posts/${postId}/collect`),
  search: (params) => api.get('/posts/search', { params })
};

export default postApi;
