import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User } from '../types';
import { authApi } from '../api/client';
import { Mail, Lock, User as UserIcon, AlertCircle, Sparkles, ArrowRight } from 'lucide-react';

interface LoginProps {
  onLoginSuccess: (user: User, token: string) => void;
}

declare global {
  interface Window {
    google: any;
  }
}

export const Login: React.FC<LoginProps> = ({ onLoginSuccess }) => {
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Handle Form Submit for Normal Login or Registration
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }
    if (!password || password.length < 4) {
      setError('Password must be at least 4 characters long');
      return;
    }

    setLoading(true);
    setError('');

    try {
      if (isRegisterMode) {
        // Register New Account
        const res = await authApi.register({
          name: name.trim() || cleanEmail.split('@')[0],
          email: cleanEmail,
          password,
        });
        onLoginSuccess(res.data.user, res.data.token);
      } else {
        // Login Existing Account
        const res = await authApi.login({
          email: cleanEmail,
          password,
        });
        onLoginSuccess(res.data.user, res.data.token);
      }
    } catch (err: any) {
      const backendMessage =
        err.response?.data?.error || err.message || 'Authentication failed. Please check your details.';
      setError(backendMessage);
    } finally {
      setLoading(false);
    }
  };

  // Google OAuth Login Button Handler
  const handleGoogleLoginClick = () => {
    setLoading(true);
    setError('');

    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

    if (window.google?.accounts?.oauth2 && clientId) {
      try {
        const tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: 'https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile',
          callback: async (response: any) => {
            if (response.access_token) {
              try {
                const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                  headers: { Authorization: `Bearer ${response.access_token}` },
                });
                const userObj = await userInfoRes.json();
                const res = await authApi.googleAuth({
                  googleId: userObj.sub,
                  email: userObj.email,
                  name: userObj.name || userObj.email.split('@')[0],
                  avatar: userObj.picture,
                });
                onLoginSuccess(res.data.user, res.data.token);
              } catch (err) {
                setLoading(false);
                setError('Failed to load Google user profile');
              }
            } else {
              setLoading(false);
            }
          },
        });
        tokenClient.requestAccessToken({ prompt: 'select_account' });
        return;
      } catch (err) {
        console.warn('OAuth Token Client Exception:', err);
      }
    }

    if (clientId) {
      const redirectUri = window.location.origin;
      const googleAuthUrl =
        `https://accounts.google.com/o/oauth2/v2/auth?` +
        `client_id=${encodeURIComponent(clientId)}&` +
        `redirect_uri=${encodeURIComponent(redirectUri)}&` +
        `response_type=token&` +
        `scope=${encodeURIComponent('email profile openid')}&` +
        `prompt=select_account`;
      window.location.href = googleAuthUrl;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans text-slate-800 relative overflow-hidden">
      
      {/* Background Animated Gradient Blobs */}
      <motion.div
        animate={{
          scale: [1, 1.2, 1],
          opacity: [0.3, 0.5, 0.3],
          x: [0, 20, 0],
        }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-emerald-300/30 blur-3xl pointer-events-none"
      />
      <motion.div
        animate={{
          scale: [1, 1.15, 1],
          opacity: [0.25, 0.4, 0.25],
          y: [0, -25, 0],
        }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-indigo-300/30 blur-3xl pointer-events-none"
      />

      {/* Main Container Card */}
      <motion.div
        initial={{ opacity: 0, y: 25, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', damping: 25, stiffness: 280 }}
        className="w-full max-w-[440px] bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-200/50 p-8 sm:p-10 space-y-6 relative z-10"
      >
        {/* Brand Logo Header */}
        <div className="text-center space-y-2">
          <motion.div
            whileHover={{ scale: 1.05, rotate: 3 }}
            className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#00b050] to-emerald-400 text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/25 cursor-pointer"
          >
            <Sparkles className="w-6 h-6" />
          </motion.div>
          
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {isRegisterMode ? 'Create Account' : 'Welcome Back'}
          </h1>
          <p className="text-xs text-slate-400 font-medium">
            {isRegisterMode
              ? 'Sign up to manage and automate email reachout campaigns'
              : 'Enter your credentials to access your ReachInbox dashboard'}
          </p>
        </div>

        {/* Error Alert */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0, y: -10 }}
              animate={{ opacity: 1, height: 'auto', y: 0 }}
              exit={{ opacity: 0, height: 0, y: -10 }}
              className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 text-xs text-center font-semibold shadow-xs flex items-center justify-center space-x-2"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Google OAuth Login Button */}
        <motion.button
          whileHover={{ scale: 1.015 }}
          whileTap={{ scale: 0.985 }}
          type="button"
          onClick={handleGoogleLoginClick}
          disabled={loading}
          className="w-full flex items-center justify-center space-x-3 px-4 py-3.5 rounded-2xl bg-[#e8f7ee] hover:bg-[#dcf3e4] text-[#1b4332] text-xs font-bold transition border border-[#d2edd9]/80 disabled:opacity-60 shadow-xs cursor-pointer"
        >
          <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span>{loading ? 'Connecting to Google...' : 'Continue with Google'}</span>
        </motion.button>

        {/* Divider line */}
        <div className="flex items-center my-4">
          <div className="flex-1 border-t border-slate-200"></div>
          <span className="px-3 text-[11px] text-slate-400 font-semibold uppercase tracking-wider">
            {isRegisterMode ? 'or sign up with email' : 'or sign in with email'}
          </span>
          <div className="flex-1 border-t border-slate-200"></div>
        </div>

        {/* Form Fields */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <AnimatePresence mode="wait">
            {isRegisterMode && (
              <motion.div
                initial={{ opacity: 0, height: 0, y: -10 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -10 }}
                className="relative"
              >
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#f4f4f5] border border-transparent text-slate-800 text-xs font-semibold placeholder-slate-400 focus:bg-white focus:border-[#00b050] focus:outline-none transition"
                />
              </motion.div>
            )}
          </AnimatePresence>

          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#f4f4f5] border border-transparent text-slate-800 text-xs font-semibold placeholder-slate-400 focus:bg-white focus:border-[#00b050] focus:outline-none transition"
            />
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#f4f4f5] border border-transparent text-slate-800 text-xs font-semibold placeholder-slate-400 focus:bg-white focus:border-[#00b050] focus:outline-none transition"
            />
          </div>

          {/* Primary Submit Button */}
          <motion.button
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.985 }}
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-2xl bg-[#00b050] hover:bg-[#009b46] text-white text-xs font-bold transition shadow-lg shadow-emerald-600/25 disabled:opacity-60 mt-2 flex items-center justify-center space-x-2 cursor-pointer"
          >
            <span>
              {loading
                ? isRegisterMode
                  ? 'Creating Account...'
                  : 'Logging in...'
                : isRegisterMode
                ? 'Create Account'
                : 'Login'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </motion.button>
        </form>

        {/* Toggle Mode */}
        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => {
              setIsRegisterMode(!isRegisterMode);
              setError('');
            }}
            className="text-xs font-bold text-[#00b050] hover:underline cursor-pointer transition"
          >
            {isRegisterMode
              ? 'Already have an account? Sign In'
              : "Don't have an account? Create one"}
          </button>
        </div>

      </motion.div>
    </div>
  );
};
