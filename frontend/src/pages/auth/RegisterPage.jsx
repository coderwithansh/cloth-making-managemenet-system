import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../../contexts/AuthContext';
import { Button, Input } from '../../components/ui';
import { Scissors, ArrowLeft, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';

const passwordComplexityRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;

const schema = z
  .object({
    firstName: z
      .string({ required_error: 'First name is required' })
      .min(1, 'First name is required')
      .max(50, 'First name cannot exceed 50 characters')
      .trim(),
    lastName: z
      .string({ required_error: 'Last name is required' })
      .min(1, 'Last name is required')
      .max(50, 'Last name cannot exceed 50 characters')
      .trim(),
    email: z
      .string({ required_error: 'Email is required' })
      .email('Enter a valid email address')
      .toLowerCase()
      .trim(),
    phone: z
      .string()
      .regex(/^[0-9+()-\s]{7,20}$/, 'Invalid phone number format')
      .optional()
      .or(z.literal('')),
    password: z
      .string({ required_error: 'Password is required' })
      .min(8, 'Password must be at least 8 characters long')
      .regex(
        passwordComplexityRegex,
        'Must contain at least 1 uppercase, 1 lowercase, and 1 number'
      ),
    confirmPassword: z.string({ required_error: 'Confirm password is required' }),
  })
  .refine(d => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [showPass, setShowPass] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
  });

  const pwd = watch('password') || '';
  const hasMinLength = pwd.length >= 8;
  const hasUpper = /[A-Z]/.test(pwd);
  const hasLower = /[a-z]/.test(pwd);
  const hasNumber = /\d/.test(pwd);

  const onSubmit = async (data) => {
    try {
      const payload = {
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        email: data.email.trim().toLowerCase(),
        password: data.password,
      };
      if (data.phone && data.phone.trim()) {
        payload.phone = data.phone.trim();
      }

      await registerUser(payload);
      toast.success('Account created! Welcome to TSMS.');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.errors?.[0]?.message ||
        'Registration failed. Please check your details.';
      toast.error(msg);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex">
      {/* Left decorative panel */}
      <div className="hidden lg:flex flex-col flex-1 relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-purple-950/20">
        <div className="absolute inset-0">
          <div className="absolute top-20 left-20 w-72 h-72 bg-purple-500/10 rounded-full blur-3xl" />
          <div className="absolute bottom-20 right-10 w-56 h-56 bg-amber-500/10 rounded-full blur-3xl" />
        </div>
        <div className="relative z-10 flex flex-col h-full px-16 py-16">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center shadow-lg shadow-amber-500/30">
              <Scissors className="w-5 h-5 text-slate-950 stroke-[2.5]" />
            </div>
            <span className="font-serif text-xl font-bold text-amber-100">TSMS Boutique</span>
          </Link>
          <div className="flex-1 flex flex-col justify-center max-w-sm">
            <h2 className="text-4xl font-serif font-bold text-amber-100 mb-4 leading-tight">
              Join thousands of satisfied clients
            </h2>
            <p className="text-slate-400 leading-relaxed">
              Create your account and get access to custom bespoke tailoring, measurement profiles, and order tracking.
            </p>
          </div>
        </div>
      </div>

      {/* Right form */}
      <div className="flex-1 lg:max-w-md flex flex-col justify-center px-8 sm:px-12 py-12 overflow-y-auto">
        <Link to="/" className="flex items-center gap-2 text-slate-400 hover:text-amber-400 text-sm mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to home
        </Link>

        <div className="lg:hidden flex items-center gap-3 mb-6">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center">
            <Scissors className="w-4 h-4 text-slate-950 stroke-[2.5]" />
          </div>
          <span className="font-serif text-lg font-bold text-amber-100">TSMS Boutique</span>
        </div>

        <h1 className="text-3xl font-serif font-bold text-slate-100 mb-2">Create account</h1>
        <p className="text-slate-400 text-sm mb-6">Start your custom tailoring journey today</p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              id="reg-first-name"
              label="First Name *"
              type="text"
              placeholder="Priya"
              error={errors.firstName?.message}
              {...register('firstName')}
            />
            <Input
              id="reg-last-name"
              label="Last Name *"
              type="text"
              placeholder="Sharma"
              error={errors.lastName?.message}
              {...register('lastName')}
            />
          </div>

          <Input
            id="reg-email"
            label="Email Address *"
            type="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register('email')}
          />

          <Input
            id="reg-phone"
            label="Phone Number (Optional)"
            type="tel"
            placeholder="9876543210"
            error={errors.phone?.message}
            {...register('phone')}
          />

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Password *</label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPass ? 'text' : 'password'}
                placeholder="Min. 8 characters"
                className="w-full px-4 py-3 pr-11 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50 hover:border-slate-600 transition-all"
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPass(p => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && <span className="text-xs text-red-400">{errors.password.message}</span>}

            {/* Password checklist */}
            <div className="grid grid-cols-2 gap-1.5 pt-1 text-xs text-slate-500">
              <span className={`flex items-center gap-1 ${hasMinLength ? 'text-emerald-400' : ''}`}>
                <CheckCircle2 className="w-3 h-3" /> 8+ Characters
              </span>
              <span className={`flex items-center gap-1 ${hasUpper ? 'text-emerald-400' : ''}`}>
                <CheckCircle2 className="w-3 h-3" /> 1 Uppercase
              </span>
              <span className={`flex items-center gap-1 ${hasLower ? 'text-emerald-400' : ''}`}>
                <CheckCircle2 className="w-3 h-3" /> 1 Lowercase
              </span>
              <span className={`flex items-center gap-1 ${hasNumber ? 'text-emerald-400' : ''}`}>
                <CheckCircle2 className="w-3 h-3" /> 1 Number
              </span>
            </div>
          </div>

          <Input
            id="reg-confirm"
            label="Confirm Password *"
            type="password"
            placeholder="••••••••"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          <Button type="submit" className="w-full mt-2" size="lg" loading={isSubmitting}>
            Create Account
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="text-amber-400 hover:text-amber-300 font-medium transition-colors">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
