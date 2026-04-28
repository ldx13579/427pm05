import api from './api';

const statApi = {
  getDashboard: () => api.get('/stats/dashboard'),
  getTrends: (params) => api.get('/stats/trends', { params }),
  getHotTopics: (params) => api.get('/stats/hot-topics', { params }),
  getUserLocations: () => api.get('/stats/user-locations'),
  getActiveUsers: (params) => api.get('/stats/active-users', { params }),
  getCategoryDistribution: () => api.get('/stats/category-distribution')
};

export default statApi;
