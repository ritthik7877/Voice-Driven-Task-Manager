import { useState } from 'react'
import { CalendarDays, Check, Pencil, Trash2, X } from 'lucide-react'
import { formatDueDate, isOverdue } from '../lib/utils'
import type { Priority, Task } from '../types/task'

interface TaskItemProps {
  task: Task
  number: number
  onComplete: () => void
  onDelete: () => void
  onUpdate: (updates: Partial<Pick<Task, 'title' | 'priority' | 'dueDate'>>) => void
}

function toLocalDateTime(value?: string): string {
  if (!value) return ''
  const date = new Date(value)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

export default function TaskItem({ task, number, onComplete, onDelete, onUpdate }: TaskItemProps) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(task.title)
  const [priority, setPriority] = useState<Priority>(task.priority)
  const [dueDate, setDueDate] = useState(() => toLocalDateTime(task.dueDate))
  const overdue = isOverdue(task)

  function beginEditing() {
    setTitle(task.title)
    setPriority(task.priority)
    setDueDate(toLocalDateTime(task.dueDate))
    setEditing(true)
  }

  function save() {
    if (!title.trim()) return
    onUpdate({ title: title.trim(), priority, dueDate: dueDate ? new Date(dueDate).toISOString() : undefined })
    setEditing(false)
  }

  return (
    <article className={`task-row group ${task.completed ? 'is-completed' : ''}`}>
      {editing ? (
        <div className="task-edit-form">
          <label className="sr-only" htmlFor={`edit-${task.id}`}>Task title</label>
          <input id={`edit-${task.id}`} value={title} onChange={(event) => setTitle(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && save()} autoFocus />
          <label className="sr-only" htmlFor={`due-${task.id}`}>Due date</label>
          <input id={`due-${task.id}`} type="datetime-local" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          <select aria-label="Task priority" value={priority} onChange={(event) => setPriority(event.target.value as Priority)}>
            <option value="low">Low priority</option>
            <option value="medium">Medium priority</option>
            <option value="high">High priority</option>
          </select>
          <button className="icon-button" aria-label="Save changes" onClick={save}><Check size={17} /></button>
          <button className="icon-button" aria-label="Cancel editing" onClick={() => setEditing(false)}><X size={17} /></button>
        </div>
      ) : (
        <>
          <button className={`check-button ${task.completed ? 'checked' : ''}`} onClick={onComplete} aria-label={`${task.completed ? 'Reopen' : 'Complete'} task ${number}: ${task.title}`}>
            {task.completed && <Check size={15} strokeWidth={2.5} />}
          </button>
          <div className="task-copy">
            <div className="task-title-line">
              <span className="task-number">{String(number).padStart(2, '0')}</span>
              <h3>{task.title}</h3>
            </div>
            <div className="task-meta">
              <span className={`priority-badge priority-${task.priority}`}><i />{task.priority}</span>
              {task.dueDate && (
                <span className={`due-date ${overdue ? 'overdue' : ''}`}>
                  <CalendarDays size={13} />{overdue ? 'Overdue · ' : ''}{formatDueDate(task.dueDate)}
                </span>
              )}
            </div>
          </div>
          <div className="task-actions">
            <button className="icon-button" aria-label={`Edit ${task.title}`} onClick={beginEditing}><Pencil size={16} /></button>
            <button className="icon-button delete-action" aria-label={`Delete ${task.title}`} onClick={onDelete}><Trash2 size={16} /></button>
          </div>
        </>
      )}
    </article>
  )
}
