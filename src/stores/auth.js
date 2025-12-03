import { ref } from 'vue'

const currentRole = ref('admin')
const username = ref('Admin')

export function useAuth() {
  const login = (role, name) => {
    currentRole.value = role
    if (name) username.value = name
    else username.value = role
    localStorage.setItem('fz_auth', JSON.stringify({ role: role, name: username.value }))
  }

  const loadFromLocalStorage = () => {
    try {
      const raw = localStorage.getItem('fz_auth')
      if (raw) {
        const parsed = JSON.parse(raw)
        currentRole.value = parsed.role || 'member'
        username.value = parsed.name || (parsed.role || 'member')
      }
    } catch (e) {
      console.error('Failed to load auth from localStorage', e)
    }
  }

  const logout = () => {
    currentRole.value = 'member'
    username.value = 'Guest'
    localStorage.removeItem('fz_auth')
  }

  loadFromLocalStorage()

  return { currentRole, username, login, logout }
}
