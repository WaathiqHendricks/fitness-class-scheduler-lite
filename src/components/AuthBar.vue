<script setup>
import { ref } from 'vue'
import { useAuth } from '../stores/auth'

const { currentRole, username, login, logout } = useAuth()
const nameInput = ref(username.value || '')
const chosenRole = ref(currentRole.value || 'member')

const switchRole = () => {
  login(chosenRole.value, nameInput.value || chosenRole.value)
}
</script>

<template>
  <div class="auth-bar">
    <label>Display name
      <input v-model="nameInput" placeholder="Your name" />
    </label>

    <label>Role
      <select v-model="chosenRole">
        <option value="admin">Admin</option>
        <option value="instructor">Instructor</option>
        <option value="member">Member</option>
      </select>
    </label>

    <button class="btn" @click="switchRole">Switch</button>
    <button class="btn" @click="logout">Logout</button>

    <div class="auth-info">Logged in as <strong>{{ username }}</strong> (<em>{{ currentRole }}</em>)</div>
  </div>
</template>

<style scoped>
.auth-bar { display:flex; gap:8px; align-items:center; margin-bottom:10px; }
.auth-bar input, .auth-bar select { padding:6px; border-radius:6px; border:1px solid #ddd; }
.auth-info { margin-left:auto; font-size:0.9rem; color:#333 }
</style>
