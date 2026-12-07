import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import AuthCard from '@/components/AuthCard'
import ErrorMessage from '@/components/ErrorMessage'
import FormField from '@/components/FormField'
import GoogleButton from '@/components/GoogleButton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '@/context/AuthContext'
import { getAuthErrorMessage } from '@/lib/authErrors'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { validateLogin } from '@/lib/validation'

export default function Login() {
  useDocumentTitle('Log in')
  const { login, loginWithGoogle } = useAuth()
  const location = useLocation()

  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target
    setForm({ ...form, [name]: value })
    setErrors({ ...errors, [name]: undefined })
    setFormError('')
  }

  async function signIn(action) {
    setSubmitting(true)
    setFormError('')
    try {
      await action()
      toast.success('Logged in')
    } catch (error) {
      const message = getAuthErrorMessage(error)
      setFormError(message)
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    const newErrors = validateLogin(form)
    setErrors(newErrors)
    if (Object.keys(newErrors).length > 0) return
    signIn(() => login(form.email.trim(), form.password))
  }

  return (
    <AuthCard title="Log in" subtitle="Log in to book a slot and manage your bookings.">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormField label="Email" id="email" error={errors.email}>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'email-error' : undefined}
          />
        </FormField>
        <FormField label="Password" id="password" error={errors.password}>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={handleChange}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'password-error' : undefined}
          />
        </FormField>

        <ErrorMessage>{formError}</ErrorMessage>

        <Button type="submit" size="lg" className="press w-full" disabled={submitting}>
          {submitting && <Loader2 className="animate-spin" />}
          {submitting ? 'Logging in…' : 'Log in'}
        </Button>
      </form>

      <Separator className="my-5" />
      <GoogleButton onClick={() => signIn(loginWithGoogle)} disabled={submitting} />

      <p className="mt-5 text-center text-sm text-muted-foreground">
        New to TurfTime?{' '}
        <Link to="/signup" state={location.state} className="font-semibold text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </AuthCard>
  )
}
