import { createContext, useContext, useEffect, useState } from 'react'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { auth, googleProvider } from '@/firebase/config'

const AuthContext = createContext(null)

// Module-level so they keep the same identity across renders (safe as effect dependencies)
function logout() {
  return signOut(auth)
}

// A fresh Firebase ID token for API requests (Firebase renews it when it nears expiry)
function getIdToken() {
  return auth.currentUser ? auth.currentUser.getIdToken() : Promise.resolve(null)
}

function toAppUser(firebaseUser) {
  if (!firebaseUser) return null
  const { uid, email, displayName, photoURL, providerData } = firebaseUser
  // Only these accounts have a TurfTime password to reset; Google-only accounts don't
  const hasPassword = providerData.some((provider) => provider.providerId === 'password')
  return { uid, email, displayName, photoURL, hasPassword }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // Firebase calls this on every login and logout
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(toAppUser(firebaseUser))
      setLoading(false)
    })
    return unsubscribe
  }, [])

  async function signup(fullName, email, password) {
    const result = await createUserWithEmailAndPassword(auth, email, password)
    await updateProfile(result.user, { displayName: fullName })
    // Refresh the user so the new name appears
    setUser(toAppUser(result.user))
  }

  function login(email, password) {
    return signInWithEmailAndPassword(auth, email, password)
  }

  function loginWithGoogle() {
    return signInWithPopup(auth, googleProvider)
  }

  // Keeps the name in the navigation in step with the Profile
  async function updateDisplayName(displayName) {
    await updateProfile(auth.currentUser, { displayName })
    setUser(toAppUser(auth.currentUser))
  }

  function sendPasswordReset() {
    return sendPasswordResetEmail(auth, auth.currentUser.email)
  }

  const value = {
    user,
    loading,
    signup,
    login,
    loginWithGoogle,
    logout,
    getIdToken,
    updateDisplayName,
    sendPasswordReset,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext)
}
