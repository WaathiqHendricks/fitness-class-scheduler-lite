<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { useAuth } from '../stores/auth'

const form = reactive({
  name: '',
  coach: '',
  date: '',
  time: '',
  capacity: ''
})
const recurrence = reactive({ type: 'none', occurrences: 1, interval: 1, untilDate: '' })

const sessions = ref([])
const errors = ref({})
const search = ref('')
const sortBy = ref('date')
const selectedIds = ref([])
const bulk = reactive({ coach: '', time: '', capacity: '' })

const { currentRole, username } = useAuth()

const canAdd = computed(() => currentRole.value === 'admin' || currentRole.value === 'instructor')
const isAdmin = computed(() => currentRole.value === 'admin')
const isInstructor = computed(() => currentRole.value === 'instructor')

let nextId = 1

const loadFromLocalStorage = () => {
  try {
    const raw = localStorage.getItem('sessions')
    if (raw) {
      const parsed = JSON.parse(raw)
      sessions.value = parsed.map(s => ({ ...s, bookedBy: s.bookedBy || [] }))
      nextId = parsed.reduce((max, s) => Math.max(max, s.id), 0) + 1
    }
  } catch {
    sessions.value = []
  }
}

const saveToLocalStorage = () => {
  localStorage.setItem('sessions', JSON.stringify(sessions.value))
}

function debounce(func, wait = 250) {
  let timeout
  return function (...args) {
    clearTimeout(timeout)
    timeout = setTimeout(() => func.apply(this, args), wait)
  }
}

const debouncedSave = debounce(() => saveToLocalStorage(), 300)
watch(sessions, debouncedSave, { deep: true })

onMounted(loadFromLocalStorage)

watch(currentRole, (newRole) => {
  if (newRole === 'instructor') {
    form.coach = username.value || form.coach
  }
})
watch(username, (name) => {
  if (isInstructor.value) form.coach = name || form.coach
})

const validate = () => {
  const e = {}
  if (!form.name.trim()) e.name = 'Class name is required.'
  if (!form.coach.trim()) e.coach = 'Coach name is required.'
  if (!form.date) e.date = 'Date is required.'
  if (!form.time) e.time = 'Time is required.'
  if (!form.capacity || Number(form.capacity) <= 0) e.capacity = 'Capacity must be greater than 0.'

  if (form.date && form.time) {
    const dt = new Date(`${form.date}T${form.time}`)
    if (isNaN(dt.valueOf())) e.date = 'Invalid date/time.'
  }
  errors.value = e
  return Object.keys(e).length === 0
}

const clearForm = () => {
  form.name = ''
  form.coach = ''
  form.date = ''
  form.time = ''
  form.capacity = ''
  errors.value = {}
  recurrence.type = 'none'
  recurrence.occurrences = 1
  recurrence.interval = 1
  recurrence.untilDate = ''
}

const addSession = () => {
  if (!canAdd.value) return alert('You do not have permission to add classes.')
  if (!validate()) return
  const base = {
    name: form.name.trim(),
    coach: form.coach.trim(),
    time: form.time,
    capacity: Number(form.capacity)
  }
  const occ = recurrence.type === 'none' ? 1 : Number(recurrence.occurrences) || 1
  let intervalDays = 1
  if (recurrence.type === 'weekly') intervalDays = 7
  if (recurrence.type === 'everyX' && Number(recurrence.interval) > 0) intervalDays = Number(recurrence.interval)
  if (recurrence.untilDate) {
    const until = new Date(`${recurrence.untilDate}T23:59:59`)
    let dt = new Date(`${form.date}T${form.time}`)
    let limit = 500
    while (dt <= until && limit-- > 0) {
      const dateStr = dt.toISOString().split('T')[0]
      sessions.value.push({ id: nextId++, ...base, date: dateStr, bookedBy: [] })
      dt.setDate(dt.getDate() + intervalDays)
    }
  } else {
    for (let i = 0; i < occ; i++) {
      const dt = new Date(`${form.date}T${form.time}`)
      dt.setDate(dt.getDate() + intervalDays * i)
      const dateStr = dt.toISOString().split('T')[0]
      sessions.value.push({ id: nextId++, ...base, date: dateStr, bookedBy: [] })
    }
  }
  saveToLocalStorage()
  clearForm()
}

const lastDeleted = ref([])
const toastMessage = ref('')
const toastVisible = ref(false)
let toastTimeout = null
let toastUndoHandler = null

const showUndo = (message, handler, ms = 5000) => {
  toastMessage.value = message
  toastVisible.value = true
  toastUndoHandler = handler
  if (toastTimeout) clearTimeout(toastTimeout)
  toastTimeout = setTimeout(() => {
    toastVisible.value = false
    toastUndoHandler = null
  }, ms)
}
const onUndoClick = () => {
  if (toastUndoHandler) toastUndoHandler()
  toastVisible.value = false
  if (toastTimeout) clearTimeout(toastTimeout)
}

const removeSession = (id) => {
  const s = sessions.value.find(s => s.id === id)
  if (!s) return
  if (!isAdmin.value && isInstructor.value && s.coach !== username.value) return alert('You can only delete your own sessions.')
  if (!isAdmin.value && !isInstructor.value) return alert('You do not have permission to delete sessions.')
  const deleted = sessions.value.filter(x => x.id === id)
  lastDeleted.value = deleted
  sessions.value = sessions.value.filter(s => s.id !== id)
  saveToLocalStorage()
  showUndo(`Deleted 1 session`, () => undoDelete())
}

const canBookSession = (s) => {
  if (!username.value) return false
  const booked = s.bookedBy || []
  return !booked.includes(username.value) && (s.capacity - booked.length) > 0
}

const isBookedByUser = (s) => {
  if (!username.value) return false
  return (s.bookedBy || []).includes(username.value)
}

const bookSession = (id) => {
  const s = sessions.value.find(x => x.id === id)
  if (!s) return
  if (!username.value) return alert('Set a display name in the auth bar to book a session.')
  if (!canBookSession(s)) return alert('No spots available or already booked.')
  if (!s.bookedBy) s.bookedBy = []
  s.bookedBy.push(username.value)
  saveToLocalStorage()
}

const cancelBooking = (id) => {
  const s = sessions.value.find(x => x.id === id)
  if (!s || !s.bookedBy) return
  const idx = s.bookedBy.indexOf(username.value)
  if (idx < 0) return
  s.bookedBy.splice(idx, 1)
  saveToLocalStorage()
}

const undoDelete = () => {
  if (!lastDeleted.value.length) return
  sessions.value = sessions.value.concat(lastDeleted.value)
  lastDeleted.value = []
  saveToLocalStorage()
}


const escapeCsvValue = (value) => {
  if (value === null || value === undefined) return ''
  let s = String(value)
  if (s.includes('"')) s = s.replace(/"/g, '""')
  if (s.includes(',') || s.includes('"') || s.includes('\n')) return `"${s}"`
  return s
}

const parseCsvLine = (line) => {
  const out = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i+1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes
    } else if (ch === ',' && !inQuotes) {
      out.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur)
  return out.map(s => (s || '').trim())
}

const applyBulkEdit = () => {
  if (!selectedIds.value.length) return
  if (!canAdd.value && !isAdmin.value) return alert('You do not have permission to edit sessions.')
  for (const id of selectedIds.value) {
    const s = sessions.value.find(x => x.id === id)
    if (!s) continue
    if (isInstructor.value && s.coach !== username.value) continue
    if (bulk.coach) s.coach = bulk.coach
    if (bulk.time) s.time = bulk.time
    if (bulk.capacity) {
      const newCap = Number(bulk.capacity)
      if (s.bookedBy && s.bookedBy.length > newCap) s.capacity = s.bookedBy.length
      else s.capacity = newCap
    }
  }
  saveToLocalStorage()
  selectedIds.value = []
  bulk.coach = ''
  bulk.time = ''
  bulk.capacity = ''
}

const bulkDelete = () => {
  if (!selectedIds.value.length) return
  if (!isAdmin.value && !isInstructor.value) return alert('You do not have permission to delete sessions.')
  if (!confirm(`Delete ${selectedIds.value.length} selected sessions?`)) return
  const deletions = sessions.value.filter(s => selectedIds.value.includes(s.id)).filter(s => isAdmin.value || (isInstructor.value && s.coach === username.value))
  lastDeleted.value = deletions
  sessions.value = sessions.value.filter(s => !selectedIds.value.includes(s.id) || (isInstructor.value && s.coach !== username.value && !isAdmin.value))
  saveToLocalStorage()
  const deletedCount = deletions.length
  selectedIds.value = []
  if (deletedCount) showUndo(`Deleted ${deletedCount} sessions`, () => undoDelete())
}

const exportCsv = () => {
  if (!sessions.value.length) return
  const headers = ['id', 'name', 'coach', 'date', 'time', 'capacity', 'bookedBy']
  const rows = sessions.value.map(s => headers.map(h => {
    if (h === 'bookedBy') return escapeCsvValue((s.bookedBy || []).join(';'))
    return escapeCsvValue(s[h])
  }).join(','))
  const csv = [headers.join(','), ...rows].join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'sessions.csv'
  a.click()
  URL.revokeObjectURL(url)
}

const importCsv = (file) => {
  if (!file) return
  const reader = new FileReader()
  reader.onload = (e) => {
    const txt = e.target.result
    const lines = txt.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
    if (!lines.length) return
    const [header, ...rows] = lines
    const keys = header.split(',').map(k => k.trim())
    const parsed = rows.map(r => {
      const values = parseCsvLine(r)
      const obj = {}
      values.forEach((v, i) => {
        const key = keys[i]
        obj[key] = v
      })
      return {
        id: Number(obj.id) || nextId++,
        name: obj.name || '',
        coach: obj.coach || '',
        date: obj.date || '',
        time: obj.time || '',
        capacity: Number(obj.capacity) || 0,
        bookedBy: obj.bookedBy ? String(obj.bookedBy).split(';').map(x => x.trim()).filter(Boolean) : []
      }
    })
    sessions.value = sessions.value.concat(parsed)
    nextId = Math.max(nextId, sessions.value.reduce((m, s) => Math.max(m, s.id), 0) + 1)
    saveToLocalStorage()
  }
  reader.readAsText(file)
}

const handleFileChange = (e) => {
  const file = e.target.files[0]
  importCsv(file)
  e.target.value = ''
}

const formatGroupDate = (dateStr) => {
  if (!dateStr) return 'Unscheduled'
  try {
    const d = new Date(`${dateStr}T00:00:00`)
    return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
  } catch { return dateStr }
}

const sessionCount = computed(() => sessions.value.length)

const nextUpcoming = computed(() => {
  if (!sessions.value.length) return null
  const future = sessions.value.map(s => ({
    ...s,
    epoch: new Date(`${s.date}T${s.time}`).getTime()
  })).filter(s => !isNaN(s.epoch))
  if (!future.length) return null
  future.sort((a, b) => a.epoch - b.epoch)
  return future[0]
})

const formattedSessions = (arr) => arr.map(s => ({
  ...s,
  epoch: new Date(`${s.date}T${s.time}`).getTime(),
}))

const filteredSessions = computed(() => {
  const q = search.value.toLowerCase().trim()
  let out = sessions.value.slice()
  if (q) {
    out = out.filter(s => (s.name || '').toLowerCase().includes(q) || (s.coach || '').toLowerCase().includes(q))
  }
  out = formattedSessions(out)
  switch (sortBy.value) {
    case 'name':
      out.sort((a, b) => a.name.localeCompare(b.name))
      break
    case 'coach':
      out.sort((a, b) => a.coach.localeCompare(b.coach))
      break
    case 'capacity':
      out.sort((a, b) => a.capacity - b.capacity)
      break
    default:
      out.sort((a, b) => a.epoch - b.epoch)
  }
  return out
})

const groupedSessions = computed(() => {
  const groups = {}
  for (const s of filteredSessions.value) {
    const key = s.date || 'Unscheduled'
    if (!groups[key]) groups[key] = []
    groups[key].push(s)
  }
  const entries = Object.keys(groups).map(date => ({ date, sessions: groups[date] }))
  entries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  return entries
})

const showBulkToolbar = computed(() => {
  if (!selectedIds.value.length) return false
  if (isAdmin.value) return true
  if (isInstructor.value) {
    return selectedIds.value.some(id => {
      const s = sessions.value.find(x => x.id === id)
      return s && s.coach === username.value
    })
  }
  return false
})

const formatDate = (dateStr, timeStr) => {
  try {
    const d = new Date(`${dateStr}T${timeStr}`)
    if (isNaN(d)) return `${dateStr} ${timeStr}`
    return d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
  } catch { return `${dateStr} ${timeStr}` }
}
</script>

<template>
  <section class="scheduler">
    <h1 class="title">FlexZone — Class Scheduler</h1>

    <div class="grid">
      <form v-if="canAdd" @submit.prevent="addSession" class="form">
        <h2>Add New Class</h2>

        <label>Class name
          <input v-model="form.name" type="text" placeholder="e.g., Morning Yoga" />
          <small v-if="errors.name" class="error">{{ errors.name }}</small>
        </label>

        <label>Coach
          <input v-model="form.coach" :disabled="isInstructor" type="text" placeholder="e.g., Alex" />
          <small v-if="errors.coach" class="error">{{ errors.coach }}</small>
        </label>

        <label>Date
          <input v-model="form.date" type="date" />
          <small v-if="errors.date" class="error">{{ errors.date }}</small>
        </label>

        <label>Time
          <input v-model="form.time" type="time" />
          <small v-if="errors.time" class="error">{{ errors.time }}</small>
        </label>

        <label>Capacity
          <input v-model="form.capacity" type="number" min="1" />
          <small v-if="errors.capacity" class="error">{{ errors.capacity }}</small>
        </label>

        <label>Recurring
          <select v-model="recurrence.type">
            <option value="none">None</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="everyX">Every X days</option>
          </select>
        </label>
        <label v-if="recurrence.type !== 'none'" class="inline">Occurrences
          <input v-model.number="recurrence.occurrences" type="number" min="1" />
        </label>
        <label v-if="recurrence.type === 'everyX'">Interval (days)
          <input v-model.number="recurrence.interval" type="number" min="1" />
        </label>
        <label>Until (optional)
          <input v-model="recurrence.untilDate" type="date" />
        </label>

        <div class="form-actions">
          <button type="submit" class="btn primary">Add Class</button>
          <button type="button" class="btn" @click="clearForm">Reset</button>
        </div>
      </form>
      <div v-else class="form permissions-note">You need to be an admin or instructor to add classes.</div>

      <div class="list">
        <div class="list-header">
          <h2>Scheduled Classes</h2>
          <div class="meta">Total: <strong>{{ sessionCount }}</strong></div>
        </div>

        <div class="controls">
          <input v-model="search" type="search" placeholder="Search by class or coach" aria-label="Search classes" />
          <label>Sort by
            <select v-model="sortBy">
              <option value="date">Date</option>
              <option value="name">Name</option>
              <option value="coach">Coach</option>
              <option value="capacity">Capacity</option>
            </select>
          </label>
          <div class="export-actions">
            <button class="btn" @click="exportCsv">Export CSV</button>
            <label v-if="isAdmin" class="btn">Import CSV
              <input type="file" accept="text/csv" @change="handleFileChange" style="display:none" />
            </label>
          </div>
        </div>

        <div v-if="showBulkToolbar" class="bulk-toolbar">
          <div>Selected: <strong>{{ selectedIds.length }}</strong></div>
          <label>Coach
            <input v-model="bulk.coach" placeholder="Set coach" />
          </label>
          <label>Time
            <input v-model="bulk.time" type="time" />
          </label>
          <label>Capacity
            <input v-model="bulk.capacity" type="number" min="1" />
          </label>
          <button class="btn" @click="applyBulkEdit">Apply</button>
                <button v-if="isAdmin || isInstructor" class="btn danger" @click="bulkDelete">Delete Selected</button>
        </div>

        <div v-if="!filteredSessions.length" class="empty">No sessions scheduled.</div>

        <div v-else class="sessions">
          <div v-for="group in groupedSessions" :key="group.date" class="group">
              <div class="group-date">{{ formatGroupDate(group.date) }}</div>
            <transition-group name="list" tag="ul">
              <li v-for="session in group.sessions" :key="session.id" class="session">
                <input type="checkbox" :value="session.id" v-model="selectedIds" aria-label="Select session" />
            <div class="left">
              <div class="name">{{ session.name }}</div>
              <div class="coach">Coach: {{ session.coach }}</div>
            </div>
            <div class="right">
              <div class="datetime">{{ formatDate(session.date, session.time) }}</div>
              <div class="capacity">Capacity: {{ session.capacity }} (Available: {{ session.capacity - (session.bookedBy?.length || 0) }})</div>
              <div class="actions">
                <button v-if="isAdmin || (isInstructor && session.coach === username)" class="btn danger" @click="removeSession(session.id)">Delete</button>
                <button v-if="canBookSession(session)" class="btn" @click="bookSession(session.id)">Book</button>
                <button v-if="isBookedByUser(session)" class="btn" @click="cancelBooking(session.id)">Cancel Booking</button>
              </div>
            </div>
              </li>
            </transition-group>
          </div>
        </div>

        <div v-if="nextUpcoming" class="upcoming">
          Next upcoming: {{ nextUpcoming.name }} — {{ formatDate(nextUpcoming.date, nextUpcoming.time) }}
        </div>
      </div>
    </div>
  </section>
  <div v-if="toastVisible" class="toast">
    <div class="toast-content">{{ toastMessage }} <button class="btn" @click="onUndoClick">Undo</button></div>
  </div>
</template>

<style scoped>
.scheduler {
  padding: 20px;
}
.title {
  text-align: center;
  margin-bottom: 16px;
}
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}
.form {
  background: var(--bg-card, #fff);
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 1px 2px rgba(0,0,0,0.04);
}
.form label {
  display: block;
  margin-bottom: 12px;
}
.form input {
  width: 100%;
  padding: 8px 10px;
  margin-top: 6px;
  border: 1px solid #ddd;
  border-radius: 6px;
}
.form .form-actions {
  margin-top: 12px;
  display: flex;
  gap: 8px;
}
.btn { padding: 8px 12px; border-radius: 6px; cursor: pointer; }
.btn.primary { background: #2b6cb0; color: #fff; border: none; }
.btn.danger { background: #e53e3e; color: #fff; border: none; }
.list {
  background: var(--bg-card, #fff);
  padding: 16px;
  border-radius: 8px;
}
.list-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.empty { padding: 12px; color: #666; }
.controls { display:flex; gap:8px; align-items:center; margin-bottom:12px; }
.controls input[type="search"] { padding: 8px 10px; border-radius: 6px; border:1px solid #ddd; width: 100%; }
.controls select { padding: 6px 8px; border-radius: 6px; border:1px solid #ddd; }
.controls .export-actions { display:flex; gap:8px; }
.group { margin-bottom: 12px; }
.group-date { font-weight:600; padding:6px 8px; background:#f1f5f9; border-radius:6px; margin-bottom:6px; }
.bulk-toolbar { display:flex; gap:8px; align-items:center; margin-bottom:10px; }
.bulk-toolbar input { padding:6px; border-radius:4px; border:1px solid #ddd; }
.bulk-toolbar .danger { background:#e53e3e; color:#fff }
.permissions-note { color:#d97706; font-weight:600; }
.sessions { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
.session { display: flex; justify-content: space-between; align-items: center; padding: 12px; border-radius: 6px; border: 1px solid #eee; }
.left { max-width: 60%; }
.name { font-weight: 600; }
.coach { color: #666; font-size: 0.95rem; }
.datetime, .capacity { font-size: 0.95rem; color: #333; }
.actions { margin-top: 8px; }
.upcoming { margin-top: 12px; padding: 8px; background: #f8f9fa; border-radius: 6px; }

.toast { position: fixed; bottom: 18px; right: 18px; background: rgba(0,0,0,0.8); color: #fff; padding: 10px 12px; border-radius: 8px; z-index: 1000; }
.toast .btn { padding: 4px 8px; margin-left: 8px; }

.list-enter-active, .list-leave-active { transition: all .3s ease; }
.list-enter-from { opacity: 0; transform: translateY(-6px); }
.list-enter-to { opacity: 1; transform: translateY(0); }
.list-leave-from { opacity: 1; transform: translateY(0); }
.list-leave-to { opacity: 0; transform: translateY(6px); }

@media (max-width: 700px) {
  .grid { grid-template-columns: 1fr; }
}
</style>
