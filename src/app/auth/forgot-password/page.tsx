'use client'

import * as React from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Mail, User, Lock, ArrowLeft, CheckCircle2 } from 'lucide-react'

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState('')
  const [username, setUsername] = React.useState('')
  const [newPassword, setNewPassword] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [submitted, setSubmitted] = React.useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !username.trim() || newPassword.length < 6) return
    setError(null)
    setSaving(true)
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          username: username.trim(),
          newPassword,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Could not reset password')
        return
      }
      setSubmitted(true)
    } catch {
      setError('Request failed. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#fbfaf5] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <Card>
          <CardHeader>
            <CardTitle>Reset Password</CardTitle>
            <CardDescription>
              Verify both your registered email and @username to set a new password in the local database.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {submitted ? (
              <div className="space-y-4">
                <div className="p-4 bg-[#c4ff83] border-2 border-black text-sm font-medium text-black flex items-start gap-2.5 shadow-[2px_2px_0_0_#000]">
                  <CheckCircle2 className="h-5 w-5 text-black shrink-0 mt-0.5" />
                  <span>
                    Password updated for <strong>@{username.replace(/^@/, '')}</strong> ({email}). You can sign in now.
                  </span>
                </div>
                <Button variant="primary" className="w-full" asChild>
                  <Link href="/auth/signin">Return to Sign In</Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div
                    className="p-3 bg-[#ffd2d2] border-2 border-black text-black text-sm font-medium shadow-[2px_2px_0_0_#000]"
                    role="alert"
                  >
                    {error}
                  </div>
                )}
                <Input
                  label="Registered Email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  leftIcon={<Mail className="h-4 w-4" />}
                />
                <Input
                  label="Username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="@yourhandle"
                  leftIcon={<User className="h-4 w-4" />}
                />
                <Input
                  label="New Password"
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  leftIcon={<Lock className="h-4 w-4" />}
                />
                <Button type="submit" variant="primary" className="w-full" isLoading={saving}>
                  Reset Password
                </Button>
                <Link
                  href="/auth/signin"
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-black hover:underline"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to Sign In</span>
                </Link>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
