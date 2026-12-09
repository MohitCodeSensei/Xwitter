'use client'

import * as React from 'react'
import { signIn } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { Shield, Mail, Lock, User, Eye, EyeOff, CheckCircle, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Separator } from '@/components/ui/Separator'
import { cn } from '@/lib/utils'

const passwordRequirements = [
  { label: 'At least 6 characters', test: (p: string) => p.length >= 6 },
  { label: 'Includes a letter or number (recommended 8+)', test: (p: string) => /[a-zA-Z0-9]/.test(p) },
]

function SignUpForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const callbackUrl = searchParams.get('callbackUrl') || '/'

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm({
    defaultValues: { displayName: '', username: '', email: '', password: '', confirmPassword: '' },
  })
  const [showPassword, setShowPassword] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)
  const [passwordValue, setPasswordValue] = React.useState('')

  const checkRequirements = passwordRequirements.map((req) => ({
    ...req,
    met: req.test(passwordValue),
  }))

  const onSubmit = async (data: {
    displayName: string
    username: string
    email: string
    password: string
    confirmPassword: string
  }) => {
    if (data.password !== data.confirmPassword) {
      setFormError('Passwords do not match')
      return
    }
    setFormError(null)
    setIsLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: data.displayName.trim() || undefined,
          username: data.username.trim() || undefined,
          email: data.email.trim(),
          password: data.password,
        }),
      })

      const result = await res.json()
      if (!res.ok) {
        setFormError(result.error || 'Registration failed')
        return
      }

      const signInRes = await signIn('credentials', {
        username: data.email.trim().toLowerCase(),
        password: data.password,
        redirect: false,
      })

      if (signInRes?.error) {
        router.push('/auth/signin')
      } else {
        router.push(callbackUrl)
        router.refresh()
      }
    } catch {
      setFormError('An unexpected error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#fbfaf5] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-6">
          <Link href="/" className="inline-flex items-center justify-center gap-2">
            <div className="h-12 w-12 bg-[#ffdb33] border-2 border-black shadow-[3px_3px_0_0_#000] flex items-center justify-center">
              <span className="text-black font-head font-bold text-xl">XW</span>
            </div>
          </Link>
          <p className="mt-3 text-sm font-head font-semibold text-neutral-600">Create your Xwitter account</p>
        </div>

        <Card className="overflow-hidden">
          <CardHeader className="text-center pb-3">
            <CardTitle className="text-xl">Join Xwitter</CardTitle>
            <CardDescription>Register with email &amp; password (handle optional)</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {formError && (
                <div
                  className="p-3 bg-[#ffd2d2] border-2 border-black shadow-[2px_2px_0_0_#000] text-black text-sm font-medium"
                  role="alert"
                >
                  {formError}
                </div>
              )}

              <Input
                label="Email"
                placeholder="you@example.com"
                type="email"
                autoComplete="email"
                error={errors.email?.message}
                {...register('email', {
                  required: 'Email is required',
                  pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Invalid email address' },
                })}
                leftIcon={<Mail className="h-4 w-4" />}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Display Name (optional)"
                  placeholder="Your name"
                  autoComplete="name"
                  error={errors.displayName?.message}
                  {...register('displayName', { maxLength: 50 })}
                  leftIcon={<User className="h-4 w-4" />}
                />

                <Input
                  label="Username (optional)"
                  placeholder="auto from email"
                  autoComplete="username"
                  error={errors.username?.message}
                  {...register('username', {
                    validate: (val) => {
                      const trimmed = val.trim().replace(/^@/, '')
                      if (!trimmed) return true
                      if (trimmed.length < 3 || trimmed.length > 15) return '3–15 chars'
                      if (!/^[a-zA-Z0-9_]+$/.test(trimmed)) return 'Letters, digits, _'
                      return true
                    },
                  })}
                  leftIcon={<span className="text-black/60 font-mono text-sm">@</span>}
                />
              </div>

              <Input
                label="Password"
                placeholder="At least 6 characters"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                error={errors.password?.message}
                {...register('password', {
                  required: 'Password is required',
                  minLength: { value: 6, message: 'Password must be at least 6 characters' },
                  onChange: (e) => setPasswordValue(e.target.value),
                })}
                leftIcon={<Lock className="h-4 w-4" />}
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-black/60 hover:text-black cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />

              <div className="space-y-1">
                {checkRequirements.map((req, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs">
                    {req.met ? (
                      <CheckCircle className="h-3.5 w-3.5 text-[#15803d]" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5 text-black/40" />
                    )}
                    <span className={cn('font-medium', req.met ? 'text-black font-bold' : 'text-black/60')}>
                      {req.label}
                    </span>
                  </div>
                ))}
              </div>

              <Input
                label="Confirm Password"
                placeholder="Confirm your password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                error={errors.confirmPassword?.message}
                {...register('confirmPassword', {
                  required: 'Please confirm your password',
                  validate: (value) => value === getValues('password') || 'Passwords do not match',
                })}
                leftIcon={<Lock className="h-4 w-4" />}
              />

              <div className="flex items-start gap-2">
                <input
                  type="checkbox"
                  id="terms"
                  defaultChecked
                  required
                  className="mt-0.5 h-4 w-4 border-2 border-black accent-black"
                />
                <label htmlFor="terms" className="text-xs font-medium text-black/80">
                  I agree to the{' '}
                  <Link href="/terms" className="text-black font-bold underline">
                    Terms of Service
                  </Link>{' '}
                  and{' '}
                  <Link href="/privacy" className="text-black font-bold underline">
                    Privacy Policy
                  </Link>
                </label>
              </div>

              <Button type="submit" variant="primary" className="w-full" size="lg" isLoading={isLoading}>
                <Shield className="h-4 w-4" />
                <span>Create Account</span>
              </Button>
            </form>

            <Separator className="my-5" />

            <div className="text-center">
              <p className="text-sm font-medium text-black/70">
                Already have an account?{' '}
                <Link
                  href={`/auth/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`}
                  className="text-black hover:underline font-bold bg-[#ffdb33] px-1.5 py-0.5 border border-black"
                >
                  Sign in
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function SignUpPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#fbfaf5] flex items-center justify-center font-head font-bold text-black">
          Loading...
        </div>
      }
    >
      <SignUpForm />
    </React.Suspense>
  )
}
