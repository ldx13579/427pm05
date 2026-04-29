import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import authApi from '../services/authApi';

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isLoading: false,
      error: null,

      setLoading: (loading) => set({ isLoading: loading }),
      setError: (error) => set({ error }),
      clearError: () => set({ error: null }),

      register: async (userData) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authApi.register(userData);
          set({
            user: response.data.user,
            token: response.data.token,
            isLoading: false
          });
          return response.data;
        } catch (error) {
          set({
            error: error.response?.data?.message || '注册失败',
            isLoading: false
          });
          throw error;
        }
      },

      login: async (credentials) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authApi.login(credentials);
          set({
            user: response.data.user,
            token: response.data.token,
            isLoading: false
          });
          return response.data;
        } catch (error) {
          set({
            error: error.response?.data?.message || '登录失败',
            isLoading: false
          });
          throw error;
        }
      },

      logout: async () => {
        try {
          await authApi.logout();
        } catch (error) {
          console.error('Logout error:', error);
        } finally {
          set({
            user: null,
            token: null,
            error: null
          });
        }
      },

      getCurrentUser: async () => {
        const { token } = get();
        if (!token) return;

        set({ isLoading: true });
        try {
          const response = await authApi.getCurrentUser();
          set({
            user: response.data.user,
            isLoading: false
          });
        } catch (error) {
          if (error.response?.status === 401) {
            set({
              user: null,
              token: null
            });
          }
          set({ isLoading: false });
        }
      },

      updateProfile: async (userData) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authApi.updateProfile(userData);
          set({
            user: response.data.user,
            isLoading: false
          });
          return response.data;
        } catch (error) {
          set({
            error: error.response?.data?.message || '更新资料失败',
            isLoading: false
          });
          throw error;
        }
      },

      changePassword: async (passwords) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authApi.changePassword(passwords);
          set({ isLoading: false });
          return response.data;
        } catch (error) {
          set({
            error: error.response?.data?.message || '修改密码失败',
            isLoading: false
          });
          throw error;
        }
      }
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        token: state.token
      })
    }
  )
);
