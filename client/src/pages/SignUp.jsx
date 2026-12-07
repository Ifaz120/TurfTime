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
import { validateSignup } from '@/lib/validation'

const fields = [
  { name: 'fullName', label: 'Full name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password' },
  { name: 'confirmPassword', label: 'Confirm password', type: 'password', autoComplete: 'new-password' },
]

export default function SignUp() {
  useDocumentTitle('Sign up')
  const { signup, loginWithGoogle } = useAuth()
  const location = useLocation()

  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirmPassword: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target
    setForm({ ...form, [name]: value })
    setErrors({ ...errors, [name]: undefined })
    setFormError('')
  }

  async function runSignUp(action, successMessage) {
    setSubmitting(true)
    setFormError('')
    try {
      await action()
      toast.success(successMessage)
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
    const newErrors = validateSignup(form)
    setErrors(newErrors)
    if (Object.keys(newErrors).length > 0) return
    runSignUp(
      () => signup(form.fullName.trim(), form.email.trim(), form.password),
      'Account created',
    )
  }

  return (
    <AuthCard title="Sign up" subtitle="Create an account to start booking.">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {fields.map((field) => (
          <FormField key={field.name} label={field.label} id={field.name} error={errors[field.name]}>
            <Input
              id={field.name}
              name={field.name}
              type={field.type}
              autoComplete={field.autoComplete}
              value={form[field.name]}
              onChange={handleChange}
              aria-invalid={Boolean(errors[field.name])}
              aria-describedby={errors[field.name] ? `${field.name}-error` : undefined}
            />
          </FormField>
        ))}

        <ErrorMessage>{formError}</ErrorMessage>

        <Button type="submit" size="lg" className="press w-full" disabled={submitting}>
          {submitting && <Loader2 className="animate-spin" />}
          {submitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>

      <Separator className="my-5" />
      <GoogleButton
        onClick={() => runSignUp(loginWithGoogle, 'Logged in with Google')}
        disabled={submitting}
      />

      <p className="mt-5 text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link to="/login" state={location.state} className="font-semibold text-primary hover:underline">
          Log in
        </Link>
      </p>
    </AuthCard>
  )
}
