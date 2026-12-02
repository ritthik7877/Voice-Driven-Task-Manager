import { useEffect, useState } from 'react'
import { loadTasks, saveTasks } from '../lib/storage'
import type { Priority, Task } from '../types/task'

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>(loadTasks)

  useEffect(() => saveTasks(tasks), [tasks])

  function addTask(title: string, priority: Priority = 'medium', dueDate?: string) {
    const task: Task = {
      id: crypto.randomUUID(),
      title,
      completed: false,
      priority,
      ...(dueDate ? { dueDate } : {}),
      createdAt: new Date().toISOString(),
    }
    setTasks((current) => [task, ...current])
    return task
  }

  function updateTask(id: string, updates: Partial<Pick<Task, 'title' | 'priority' | 'dueDate' | 'completed'>>) {
    setTasks((current) => current.map((task) => (task.id === id ? { ...task, ...updates } : task)))
  }

  function deleteTask(id: string) {
    setTasks((current) => current.filter((task) => task.id !== id))
  }

  function clearCompleted() {
    setTasks((current) => current.filter((task) => !task.completed))
  }

  return { tasks, addTask, updateTask, deleteTask, clearCompleted }
}
