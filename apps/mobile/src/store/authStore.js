import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../api/client';
import { registerForPushNotificationsAsync, savePushToken } from '../utils/notifications';

export const useAuthStore = create((set, get) => ({
  user: null,
  token: null,
  isLoading: false,
  isCheckingAuth: true,

  init: async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      const userJson = await AsyncStorage.getItem('user');
      if (token && userJson) {
        const user = JSON.parse(userJson);
        set({ token, user });
        // Verify token is still valid
        const res = await api.get('/auth/me');
        if (res.data.success) {
          set({ user: res.data.data });
          await AsyncStorage.setItem('user', JSON.stringify(res.data.data));
        }
      }
    } catch (e) {
      await AsyncStorage.removeItem('token');
      await AsyncStorage.removeItem('user');
    } finally {
      set({ isCheckingAuth: false });
    }
  },

  login: async (phone, password) => {
    set({ isLoading: true });
    try {
      const res = await api.post('/auth/login', { phone, password });
      const { user, token } = res.data.data;
      await AsyncStorage.setItem('token', token);
      await AsyncStorage.setItem('user', JSON.stringify(user));
      set({ user, token, isLoading: false });
      // Register push token
      const pushToken = await registerForPushNotificationsAsync();
      if (pushToken) await savePushToken(pushToken);
      return { success: true };
    } catch (error) {
      set({ isLoading: false });
      return {
        success: false,
        message: error.response?.data?.message || 'Login failed',
      };
    }
  },

  register: async (data) => {
    set({ isLoading: true });
    try {
      const res = await api.post('/auth/register', data);
      const { user, token } = res.data.data;
      await AsyncStorage.setItem('token', token);
      await AsyncStorage.setItem('user', JSON.stringify(user));
      set({ user, token, isLoading: false });
      // Register push token
      const pushToken = await registerForPushNotificationsAsync();
      if (pushToken) await savePushToken(pushToken);
      return { success: true };
    } catch (error) {
      set({ isLoading: false });
      return {
        success: false,
        message: error.response?.data?.message || 'Registration failed',
      };
    }
  },

  logout: async () => {
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('user');
    set({ user: null, token: null });
  },
}));
