import api from './api';

const commentApi = {
  getPostComments: (postId, params) => api.get(`/comments/post/${postId}`, { params }),
  getReplies: (commentId, params) => api.get(`/comments/${commentId}/replies`, { params }),
  create: (data) => api.post('/comments', data),
  update: (commentId, data) => api.put(`/comments/${commentId}`, data),
  delete: (commentId) => api.delete(`/comments/${commentId}`),
  like: (commentId) => api.post(`/comments/${commentId}/like`),
  toggleTop: (commentId) => api.put(`/comments/${commentId}/top`)
};

export default commentApi;
