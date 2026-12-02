import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  ArrowUpRight, Bell, BellOff, Check, ChevronDown, Command, Mic, MicOff,
  Moon, Plus, Send, Sparkles, Sun, Volume2, VolumeX, WandSparkles,
} from 'lucide-react'
import TaskItem from './components/TaskItem'
import { useSpeechRecognition } from './hooks/useSpeechRecognition'
import { useSpeechSynthesis } from './hooks/useSpeechSynthesis'
import { useTasks } from './hooks/useTasks'
import { parseCommand, resolveTask } from './lib/parser'
import { isSameDay } from './lib/utils'
import type { Priority, TaskFilter } from './types/task'
import './App.css'

const filters: { id: TaskFilter; label: string }[] = [
  { id: 'all', label: 'All tasks' },
  { id: 'today', label: 'Today' },
  { id: 'completed', label: 'Completed' },
  { id: 'high', label: 'High priority' },
]

function App() {
  const { tasks, addTask, updateTask, deleteTask, clearCompleted } = useTasks()
  const [filter, setFilter] = useState<TaskFilter>('all')
  const [commandInput, setCommandInput] = useState('')
  const [toast, setToast] = useState('')
  const [micStatus, setMicStatus] = useState<'idle' | 'processing'>('idle')
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('voice-task-manager.theme') === 'dark')
  const [muted, setMuted] = useState(() => localStorage.getItem('voice-task-manager.muted') === 'true')
  const [remindersEnabled, setRemindersEnabled] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newPriority, setNewPriority] = useState<Priority>('medium')
  const [newDueDate, setNewDueDate] = useState('')
  const [search, setSearch] = useState('')
  const [toastVisible, setToastVisible] = useState(false)
  const toastTimer = useRef<number | undefined>(undefined)
  const notifiedReminders = useRef(new Set<string>())
  const { speak } = useSpeechSynthesis()

  function announce(message: string) {
    setToast(message)
    setToastVisible(true)
    speak(message, muted)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToastVisible(false), 3500)
  }

  function handleCommand(input: string) {
    const parsed = parseCommand(input, tasks)
    const target = () => resolveTask(parsed, tasks)
    let response: string
    switch (parsed.intent) {
      case 'add': {
        if (!parsed.title?.trim()) {
          response = 'I couldn’t find a task name. Try “Add task buy groceries tomorrow”.'
          break
        }
        const task = addTask(parsed.title, parsed.priority ?? 'medium', parsed.dueDate)
        response = `Added ${task.title}${task.dueDate ? ` for ${new Intl.DateTimeFormat(undefined, { weekday: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date(task.dueDate))}` : ''}.`
        break
      }
      case 'complete': {
        const task = target()
        if (!task) response = 'I couldn’t find that task. Try a task number or a different name.'
        else {
          updateTask(task.id, { completed: true })
          response = `Marked ${task.title} as done.`
        }
        break
      }
      case 'delete': {
        const task = target()
        if (!task) response = 'I couldn’t find that task to delete.'
        else {
          deleteTask(task.id)
          response = `Deleted ${task.title}.`
        }
        break
      }
      case 'edit': {
        const task = target()
        if (!task) response = 'I couldn’t find that task to rename.'
        else if (!parsed.title?.trim()) response = 'Please include a new task name.'
        else {
          updateTask(task.id, { title: parsed.title })
          response = `Renamed the task to ${parsed.title}.`
        }
        break
      }
      case 'setDueDate': {
        const task = target()
        if (!task) response = 'I couldn’t find that task to update.'
        else if (!parsed.dueDate) response = 'I couldn’t understand that date. Try “Change the due date of task 1 to Friday”.'
        else {
          updateTask(task.id, { dueDate: parsed.dueDate })
          response = `Updated the due date for ${task.title} to ${new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(parsed.dueDate))}.`
        }
        break
      }
      case 'list':
        setFilter(parsed.filter ?? 'all')
        response = `Showing ${parsed.filter === 'all' ? 'all' : parsed.filter === 'high' ? 'high priority' : parsed.filter} tasks.`
        break
      case 'clearCompleted': {
        const completedCount = tasks.filter((task) => task.completed).length
        clearCompleted()
        response = completedCount ? `Cleared ${completedCount} completed ${completedCount === 1 ? 'task' : 'tasks'}.` : 'There are no completed tasks to clear.'
        break
      }
      case 'help':
        response = 'Try “Add task buy groceries tomorrow”, “Mark task 2 as done”, “Show today’s tasks”, or “Delete all completed tasks”.'
        break
      default:
        response = 'I didn’t catch that command. Try “What can I say?” to hear examples.'
    }
    announce(response)
    setCommandInput('')
    setMicStatus('idle')
  }

  const recognition = useSpeechRecognition((transcript) => {
    setMicStatus('processing')
    window.setTimeout(() => handleCommand(transcript), 120)
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    localStorage.setItem('voice-task-manager.theme', darkMode ? 'dark' : 'light')
  }, [darkMode])

  useEffect(() => {
    localStorage.setItem('voice-task-manager.muted', String(muted))
  }, [muted])

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  useEffect(() => {
    if (!remindersEnabled || !('Notification' in window) || Notification.permission !== 'granted') return
    const checkDueTasks = () => {
      const now = Date.now()
      tasks.forEach((task) => {
        if (!task.completed && task.dueDate && new Date(task.dueDate).getTime() <= now && !notifiedReminders.current.has(task.id)) {
          new Notification('Task due', { body: task.title, tag: task.id })
          notifiedReminders.current.add(task.id)
        }
      })
    }
    checkDueTasks()
    const timer = window.setInterval(checkDueTasks, 30_000)
    return () => window.clearInterval(timer)
  }, [remindersEnabled, tasks])

  const filteredTasks = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return tasks.filter((task) => {
      if (filter === 'today' && (!task.dueDate || !isSameDay(new Date(task.dueDate), new Date()))) return false
      if (filter === 'completed' && !task.completed) return false
      if (filter === 'high' && task.priority !== 'high') return false
      return !needle || task.title.toLowerCase().includes(needle)
    })
  }, [filter, search, tasks])

  const openTasks = tasks.filter((task) => !task.completed).length

  function submitCommand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (commandInput.trim()) handleCommand(commandInput.trim())
  }

  function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!newTitle.trim()) return
    addTask(newTitle.trim(), newPriority, newDueDate ? new Date(newDueDate).toISOString() : undefined)
    announce(`Added ${newTitle.trim()}.`)
    setNewTitle('')
    setNewPriority('medium')
    setNewDueDate('')
    setShowForm(false)
  }

  async function enableReminders() {
    if (!('Notification' in window)) {
      announce('Notifications are not supported in this browser.')
      return
    }
    if (Notification.permission === 'granted') {
      setRemindersEnabled((enabled) => !enabled)
      announce(remindersEnabled ? 'Reminders paused.' : 'Reminders are on.')
      return
    }
    if (Notification.permission === 'denied') {
      announce('Notifications are blocked. You can enable them in your browser settings.')
      return
    }
    const permission = await Notification.requestPermission()
    if (permission === 'granted') {
      setRemindersEnabled(true)
      announce('Reminders are on. I’ll let you know when a task is due.')
    } else {
      announce('No problem. Reminders stay off, and you can enable them later.')
    }
  }

  const dueTodayCount = tasks.filter((task) => task.dueDate && isSameDay(new Date(task.dueDate), new Date()) && !task.completed).length

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Daymark home">
          <span className="brand-mark"><Check size={18} strokeWidth={3} /></span>
          <span>daymark<span className="brand-period">.</span></span>
        </a>
        <div className="header-actions">
          <button className={`top-action ${remindersEnabled ? 'active' : ''}`} onClick={enableReminders} aria-label={remindersEnabled ? 'Pause reminders' : 'Enable reminders'}>
            {remindersEnabled ? <Bell size={17} /> : <BellOff size={17} />}<span>{remindersEnabled ? 'Reminders on' : 'Reminders off'}</span>
          </button>
          <button className="theme-toggle" onClick={() => setDarkMode((mode) => !mode)} aria-label={`Switch to ${darkMode ? 'light' : 'dark'} mode`}>
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-dot" /> YOUR DAY, IN FOCUS</p>
          <h1>Make room for<br /><span>what matters.</span></h1>
          <p className="hero-subtitle">A little clarity goes a long way. Tell Daymark what’s on your mind.</p>
          <div className="hero-stats">
            <span><strong>{openTasks.toString().padStart(2, '0')}</strong> open</span>
            <span className="stat-divider" />
            <span><strong>{dueTodayCount.toString().padStart(2, '0')}</strong> due today</span>
          </div>
        </div>

        <div className="voice-panel">
          <div className="voice-panel-top">
            <span className="voice-label"><span className={`status-dot ${recognition.listening ? 'listening' : micStatus}`} />{recognition.listening ? 'LISTENING' : micStatus === 'processing' ? 'PROCESSING' : 'VOICE CAPTURE'}</span>
            <button className="mute-button" onClick={() => setMuted((value) => !value)} aria-label={muted ? 'Unmute spoken feedback' : 'Mute spoken feedback'} title={muted ? 'Unmute voice feedback' : 'Mute voice feedback'}>
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          </div>
          <button
            className={`mic-button ${recognition.listening ? 'mic-listening' : ''}`}
            onClick={() => recognition.listening ? recognition.stop() : (recognition.clearError(), recognition.start())}
            disabled={!recognition.supported}
            aria-label={recognition.listening ? 'Stop listening' : 'Start voice command'}
          >
            {recognition.listening ? <MicOff size={28} /> : <Mic size={28} />}
          </button>
          <p className="mic-hint">{recognition.listening ? 'Tap to stop listening' : 'Tap to speak a task'}</p>
          <div className="transcript-box" aria-live="polite" aria-atomic="true">
            {recognition.transcript || <span className="transcript-placeholder">Your words will appear here…</span>}
          </div>
        </div>
      </section>

      {!recognition.supported && (
        <div className="support-banner" role="status">
          <MicOff size={17} /><span>Voice input isn’t available in this browser. You can still add and manage tasks with text commands.</span>
        </div>
      )}
      {recognition.error && (
        <div className="support-banner error-banner" role="alert">
          <span>{recognition.error}</span><button onClick={recognition.clearError} aria-label="Dismiss microphone message">×</button>
        </div>
      )}

      <section className="command-section" aria-label="Task command input">
        <form className="command-bar" onSubmit={submitCommand}>
          <span className="command-sparkle"><WandSparkles size={18} /></span>
          <label className="sr-only" htmlFor="command-input">Type a task command</label>
          <input id="command-input" value={commandInput} onChange={(event) => setCommandInput(event.target.value)} placeholder="Try “Add task, call the dentist tomorrow”" />
          <span className="keyboard-hint"><Command size={13} /> ENTER</span>
          <button className="send-command" type="submit" aria-label="Submit command"><Send size={17} /></button>
        </form>
        <button className="example-command" onClick={() => handleCommand('What can I say?')}>
          <Sparkles size={13} /> What can I say? <ArrowUpRight size={13} />
        </button>
      </section>

      <section className="tasks-section" aria-labelledby="tasks-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR LIST</p>
            <h2 id="tasks-heading">Tasks <span className="count-pill">{filteredTasks.length}</span></h2>
          </div>
          <div className="task-controls">
            <label className="search-box">
              <span className="sr-only">Search tasks</span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a task" />
            </label>
            <button className="add-task-button" onClick={() => setShowForm((value) => !value)}><Plus size={17} /> Add task</button>
          </div>
        </div>

        <div className="filter-tabs" role="tablist" aria-label="Filter tasks">
          {filters.map((item) => (
            <button key={item.id} role="tab" aria-selected={filter === item.id} className={filter === item.id ? 'selected' : ''} onClick={() => setFilter(item.id)}>
              {item.label}{item.id === 'today' && dueTodayCount > 0 && <span className="tab-count">{dueTodayCount}</span>}
            </button>
          ))}
          <button className="sort-button" aria-label="Task list sorted by newest first"><ChevronDown size={15} /> Newest</button>
        </div>

        {showForm && (
          <form className="manual-form" onSubmit={submitTask}>
            <label>Task name<input autoFocus value={newTitle} onChange={(event) => setNewTitle(event.target.value)} placeholder="What needs doing?" required /></label>
            <label>Priority<select value={newPriority} onChange={(event) => setNewPriority(event.target.value as Priority)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
            <label>Due date<input type="datetime-local" value={newDueDate} onChange={(event) => setNewDueDate(event.target.value)} /></label>
            <div className="form-buttons"><button type="button" className="cancel-button" onClick={() => setShowForm(false)}>Cancel</button><button type="submit" className="add-task-button"><Plus size={16} /> Save task</button></div>
          </form>
        )}

        {filteredTasks.length > 0 ? (
          <div className="task-list">
            {filteredTasks.map((task) => (
              <TaskItem key={task.id} task={task} number={tasks.indexOf(task) + 1} onComplete={() => updateTask(task.id, { completed: !task.completed })} onDelete={() => deleteTask(task.id)} onUpdate={(updates) => updateTask(task.id, updates)} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span className="empty-icon"><Check size={21} /></span>
            <h3>{search ? 'No matching tasks' : filter === 'completed' ? 'Nothing completed just yet' : filter === 'today' ? 'A clear day ahead' : 'Your list is looking lovely'}</h3>
            <p>{search ? 'Try another search term.' : filter === 'completed' ? 'Finished tasks will find a home here.' : filter === 'today' ? 'No tasks are due today. Enjoy the breathing room.' : 'Add a task or tell Daymark what’s on your mind.'}</p>
            {filter === 'all' && !search && <button className="empty-add" onClick={() => setShowForm(true)}><Plus size={15} /> Add your first task</button>}
          </div>
        )}
      </section>

      <footer className="footer">
        <span>Small steps, steady days.</span>
        <span className="footer-right"><span className="footer-status" /> SAVED ON THIS DEVICE</span>
      </footer>

      <div className={`toast ${toastVisible ? 'toast-visible' : ''}`} role="status" aria-live="polite">
        <span className="toast-check"><Check size={15} /></span>{toast}
      </div>
    </main>
  )
}

export default App
