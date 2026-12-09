'use client'

import * as React from 'react'
import { signIn } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { Shield, Mail, Lock, Eye, EyeOff, Sparkles, BarChart2, Code } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Separator } from '@/components/ui/Separator'

function SignInForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const callbackUrl = searchParams.get('callbackUrl') || '/'
  const urlError = searchParams.get('error')

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: { email: '', password: '', remember: false },
  })
  const [showPassword, setShowPassword] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(
    urlError === 'CredentialsSignin' ? 'Invalid username/email or password' : urlError
  )

  const onSubmit = async (data: { email: string; password: string; remember: boolean }) => {
    setFormError(null)
    setIsLoading(true)
    try {
      const result = await signIn('credentials', {
        username: data.email.trim(),
        password: data.password,
        redirect: false,
      })

      if (result?.error) {
        setFormError('Invalid username/email or password. Check your spelling or reset your password below.')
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

  const fillDemo = () => {
    setValue('email', 'demo@xwitter.dev')
    setValue('password', 'password123')
    setFormError(null)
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
          <p className="mt-3 text-sm font-head font-semibold text-neutral-600">Sign in to your Xwitter account</p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 mb-5">
          <div className="p-2.5 bg-white border-2 border-black shadow-[2px_2px_0_0_#000] text-center">
            <Sparkles className="h-5 w-5 text-black mx-auto mb-1" />
            <p className="text-[11px] text-black font-head font-bold">Real Algorithms</p>
          </div>
          <div className="p-2.5 bg-[#fae583] border-2 border-black shadow-[2px_2px_0_0_#000] text-center">
            <BarChart2 className="h-5 w-5 text-black mx-auto mb-1" />
            <p className="text-[11px] text-black font-head font-bold">Visual Lab</p>
          </div>
          <div className="p-2.5 bg-[#c4ff83] border-2 border-black shadow-[2px_2px_0_0_#000] text-center">
            <Code className="h-5 w-5 text-black mx-auto mb-1" />
            <p className="text-[11px] text-black font-head font-bold">Live Postgres DB</p>
          </div>
        </div>

        <Card className="overflow-hidden">
          <CardHeader className="text-center pb-3">
            <CardTitle className="text-xl">Welcome back</CardTitle>
            <CardDescription>Enter your username or email to continue</CardDescription>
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
                label="Username or Email"
                placeholder="demo or demo@xwitter.dev"
                type="text"
                autoComplete="username"
                error={errors.email?.message}
                {...register('email', { required: 'Username or email is required' })}
                leftIcon={<Mail className="h-4 w-4" />}
              />

              <Input
                label="Password"
                placeholder="Enter your password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                error={errors.password?.message}
                {...register('password', { required: 'Password is required' })}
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

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-4 w-4 border-2 border-black accent-black"
                    {...register('remember')}
                  />
                  <span className="text-sm font-medium text-black">Remember me</span>
                </label>
                <Link href="/auth/forgot-password" className="text-sm text-black hover:underline font-bold">
                  Forgot password?
                </Link>
              </div>

              <Button type="submit" variant="primary" className="w-full" size="lg" isLoading={isLoading}>
                <Shield className="h-4 w-4" />
                <span>Sign In</span>
              </Button>
            </form>

            <Separator className="my-5" />

            <div className="text-center">
              <p className="text-sm font-medium text-black/70">
                Don&apos;t have an account?{' '}
                <Link
                  href={`/auth/signup?callbackUrl=${encodeURIComponent(callbackUrl)}`}
                  className="text-black hover:underline font-bold bg-[#ffdb33] px-1.5 py-0.5 border border-black"
                >
                  Sign up
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="mt-4 bg-[#fae583]">
          <CardContent className="p-4 pt-4 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs text-black">
              <Sparkles className="h-4 w-4 text-black shrink-0" />
              <span className="font-head font-bold">Demo:</span>
              <code className="px-1.5 py-0.5 bg-white border-2 border-black font-mono">demo@xwitter.dev</code>
              <code className="px-1.5 py-0.5 bg-white border-2 border-black font-mono">password123</code>
            </div>
            <Button type="button" variant="primary" size="sm" className="h-7 text-xs" onClick={fillDemo}>
              Auto-fill
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function SignInPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-[#fbfaf5] flex items-center justify-center font-head font-bold text-black">Loading...</div>}>
      <SignInForm />
    </React.Suspense>
  )
}
