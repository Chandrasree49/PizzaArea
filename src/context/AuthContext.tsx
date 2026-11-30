'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, Role } from '../types';
import { authClient } from '@/lib/auth-client';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; message: string; role?: Role }>;
  register: (data: { name: string; email: string; password: string; role: Role; businessName?: string; image?: string }) => Promise<{ success: boolean; message: string; role?: Role }>;
  loginWithGoogle: (role?: Role) => Promise<{ success: boolean; message: string; role?: Role }>;
  logout: () => Promise<void>;
  updateProfile: (data: { name: string; image?: string; businessName?: string }) => Promise<{ success: boolean; message: string }>;
  refreshUser: () => Promise<void>;
  isAdmin: boolean;
  isVendor: boolean;
  isCustomer: boolean;
  isPremium: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const clearAuthStorage = useCallback(() => {
    setUser(null);
    setToken(null);
    try {
      localStorage.removeItem('pizzaarea_token');
      localStorage.removeItem('pizzaarea_user');
      localStorage.removeItem('pizzahub_token');
      localStorage.removeItem('pizzahub_user');
    } catch {}
  }, []);

  useEffect(() => {
    if (session?.user) {
      const bUser = session.user as Record<string, unknown>;
      const bSession = (session as Record<string, unknown>)?.session as Record<string, unknown> | undefined;

      if (bUser.isBlocked) {
        authClient.signOut().catch(() => {});
        clearAuthStorage();
        setIsLoading(false);
        return;
      }

      const syncedUser: User = {
        id: String(bUser.id || bUser._id || ''),
        name: String(bUser.name || 'User'),
        email: String(bUser.email || ''),
        role: (bUser.role as Role) || 'customer',
        businessName: String(bUser.businessName || ''),
        subscriptionPlan: (bUser.subscriptionPlan as 'free' | 'premium') || 'free',
        isBlocked: Boolean(bUser.isBlocked),
        image:
          (bUser.image as string) ||
          'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=300&q=80',
      };

      const sessionToken = (bSession?.token as string) || localStorage.getItem('pizzaarea_token') || null;
      setUser(syncedUser);
      setToken(sessionToken);

      try {
        if (sessionToken) {
          localStorage.setItem('pizzaarea_token', sessionToken);
        }
        localStorage.setItem('pizzaarea_user', JSON.stringify(syncedUser));
      } catch {}

      setIsLoading(false);
    } else if (!sessionPending) {
      const storedToken =
        localStorage.getItem('pizzaarea_token') ||
        localStorage.getItem('pizzahub_token');
      const storedUser =
        localStorage.getItem('pizzaarea_user') ||
        localStorage.getItem('pizzahub_user');

      if (storedToken && storedUser) {
        try {
          const parsedUser = JSON.parse(storedUser) as User;
          if (parsedUser.isBlocked) {
            clearAuthStorage();
          } else {
            setUser(parsedUser);
            setToken(storedToken);
          }
        } catch {
          clearAuthStorage();
        }
      } else {
        setUser(null);
        setToken(null);
      }
      setIsLoading(false);
    }
  }, [session, sessionPending, clearAuthStorage]);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setUser(data.user);
        setToken(data.token);
        localStorage.setItem('pizzaarea_token', data.token);
        localStorage.setItem('pizzaarea_user', JSON.stringify(data.user));
        return { success: true, message: data.message, role: data.user.role };
      }

      return { success: false, message: data.message || 'Invalid email or password.' };
    } catch {
      return { success: false, message: 'Unable to reach authentication server.' };
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: {
    name: string;
    email: string;
    password: string;
    role: Role;
    businessName?: string;
    image?: string;
  }) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const result = await res.json();
      if (res.ok && result.success) {
        setUser(result.user);
        setToken(result.token);
        localStorage.setItem('pizzaarea_token', result.token);
        localStorage.setItem('pizzaarea_user', JSON.stringify(result.user));
        return { success: true, message: result.message, role: result.user.role };
      }

      return { success: false, message: result.message || 'Registration failed' };
    } catch {
      return { success: false, message: 'Unable to reach authentication server.' };
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithGoogle = async (role: Role = 'customer') => {
    setIsLoading(true);
    try {
      await authClient.signIn.social({
        provider: 'google',
        callbackURL: role === 'vendor' ? '/dashboard/vendor' : '/dashboard/customer',
      });
      return { success: true, message: 'Redirecting to Google...', role };
    } catch {
      return { success: false, message: 'Google sign in failed.' };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await authClient.signOut();
    } catch {}
    clearAuthStorage();
  };

  const updateProfile = async (data: { name: string; image?: string; businessName?: string }) => {
    if (!user || !token) return { success: false, message: 'Not authenticated' };

    try {
      const res = await fetch(`${API_BASE}/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        try {
          await authClient.updateUser({
            name: data.name,
            ...(data.image ? { image: data.image } : {}),
            ...(data.businessName !== undefined ? { businessName: data.businessName } : {}),
          } as Record<string, unknown>);
        } catch {}
        setUser(resData.user);
        localStorage.setItem('pizzaarea_user', JSON.stringify(resData.user));
        return { success: true, message: resData.message || 'Profile updated successfully!' };
      }
      return { success: false, message: resData.message || 'Failed to update profile' };
    } catch {
      return { success: false, message: 'Cannot connect to backend server (http://localhost:5000). Make sure pizzaarea-server is running.' };
    }
  };

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setUser(data.user);
          localStorage.setItem('pizzaarea_user', JSON.stringify(data.user));
        }
      } else if (res.status === 401 || res.status === 403) {
        clearAuthStorage();
      }
    } catch {}
  }, [token, clearAuthStorage]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading: isLoading || sessionPending,
        login,
        register,
        loginWithGoogle,
        logout,
        updateProfile,
        refreshUser,
        isAdmin: user?.role === 'admin',
        isVendor: user?.role === 'vendor',
        isCustomer: user?.role === 'customer',
        isPremium: user?.subscriptionPlan === 'premium',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
