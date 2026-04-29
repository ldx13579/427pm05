import api from './api';

const userApi = {
  getProfile: (userId) => api.get(`/users/${userId}`),
  getUserPosts: (userId, params) => api.get(`/users/${userId}/posts`, { params }),
  getUserComments: (userId, params) => api.get(`/users/${userId}/comments`, { params }),
  getAllUsers: (params) => api.get('/users', { params }),
  updateRole: (userId, data) => api.put(`/users/${userId}/role`, data),
  banUser: (userId) => api.put(`/users/${userId}/ban`)
};

export default userApi;
