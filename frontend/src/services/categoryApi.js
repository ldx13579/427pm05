import api from './api';

const categoryApi = {
  getAll: (params) => api.get('/categories', { params }),
  getById: (categoryId) => api.get(`/categories/${categoryId}`),
  getBySlug: (slug) => api.get(`/categories/slug/${slug}`),
  getStats: () => api.get('/categories/stats'),
  create: (data) => api.post('/categories', data),
  update: (categoryId, data) => api.put(`/categories/${categoryId}`, data),
  delete: (categoryId) => api.delete(`/categories/${categoryId}`)
};

export default categoryApi;
