import { useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import DashboardRoute from '@/components/DashboardRoute'
import Layout from '@/components/Layout'
import ProtectedRoute from '@/components/ProtectedRoute'
import PublicOnlyRoute from '@/components/PublicOnlyRoute'
import { Toaster } from '@/components/ui/sonner'
import Admin from '@/pages/Admin'
import BookTurf from '@/pages/BookTurf'
import Home from '@/pages/Home'
import Login from '@/pages/Login'
import MyBookings from '@/pages/MyBookings'
import NotFound from '@/pages/NotFound'
import PaymentResult from '@/pages/PaymentResult'
import Profile from '@/pages/Profile'
import Rules from '@/pages/Rules'
import SignUp from '@/pages/SignUp'
import Turfs from '@/pages/Turfs'

function getInitialTheme() {
  const saved = localStorage.getItem('theme')
  if (saved) return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    localStorage.setItem('theme', theme)
  }, [theme])

  function toggleTheme() {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }

  return (
    <>
      <Routes>
        <Route element={<Layout theme={theme} onToggleTheme={toggleTheme} />}>
          <Route path="/" element={<Home />} />
          <Route path="/turfs" element={<Turfs />} />
          {/* Public: anyone can see the slot grid; booking needs sign-in */}
          <Route path="/book/:turfId" element={<BookTurf />} />
          <Route
            path="/my-bookings"
            element={
              <ProtectedRoute>
                <MyBookings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/payment/result"
            element={
              <ProtectedRoute>
                <PaymentResult />
              </ProtectedRoute>
            }
          />
          <Route path="/rules" element={<Rules />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <DashboardRoute>
                  <Admin />
                </DashboardRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <Login />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/signup"
            element={
              <PublicOnlyRoute>
                <SignUp />
              </PublicOnlyRoute>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <Toaster theme={theme} />
    </>
  )
}
