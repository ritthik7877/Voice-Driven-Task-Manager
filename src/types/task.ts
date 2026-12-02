export type Priority = 'low' | 'medium' | 'high'

export interface Task {
  id: string
  title: string
  completed: boolean
  priority: Priority
  dueDate?: string
  createdAt: string
}

export type TaskFilter = 'all' | 'today' | 'completed' | 'high'

export type Intent =
  | 'add'
  | 'complete'
  | 'delete'
  | 'edit'
  | 'setDueDate'
  | 'list'
  | 'clearCompleted'
  | 'help'
  | 'unknown'

export interface ParsedCommand {
  intent: Intent
  title?: string
  dueDate?: string
  priority?: Priority
  targetIndex?: number
  targetText?: string
  filter?: TaskFilter
}
