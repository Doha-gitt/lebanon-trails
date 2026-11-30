import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

// In any component: const { currentUser, checking, login, logout, register } = useAuth()
// login, register, updateAccount and deleteAccount are async: they return ''
// on success or an error message.
export function useAuth() {
  return useContext(AuthContext)
}
