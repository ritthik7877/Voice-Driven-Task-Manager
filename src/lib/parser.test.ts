import { describe, expect, it } from 'vitest'
import { parseCommand, resolveTask } from './parser'
import type { Task } from '../types/task'

const reference = new Date('2025-01-01T10:00:00')
const tasks: Task[] = [
  { id: 'one', title: 'Buy groceries', completed: false, priority: 'medium', createdAt: reference.toISOString() },
  { id: 'two', title: 'Finish quarterly report', completed: false, priority: 'high', createdAt: reference.toISOString() },
  { id: 'three', title: 'Call mom', completed: true, priority: 'low', createdAt: reference.toISOString() },
]

describe('parseCommand', () => {
  it.each([
    ['Add task buy groceries tomorrow at 5 pm', 'add'],
    ['Remind me to call mom on Friday', 'add'],
    ['Add high priority task finish report', 'add'],
    ['Mark buy groceries as done', 'complete'],
    ['Complete task 2', 'complete'],
    ['Delete the groceries task', 'delete'],
    ['Remove task 3', 'delete'],
    ['Rename task 2 to submit assignment', 'edit'],
    ['Change the due date of task 1 to Monday', 'setDueDate'],
    ["Show today's tasks", 'list'],
    ['Show completed tasks', 'list'],
    ['Show high priority tasks', 'list'],
    ['Show all tasks', 'list'],
    ['Delete all completed tasks', 'clearCompleted'],
    ['What can I say?', 'help'],
    ['Create task pick up a package', 'add'],
    ['Finish quarterly report', 'complete'],
  ] as const)('recognizes "%s" as %s', (phrase, intent) => {
    expect(parseCommand(phrase, tasks, reference).intent).toBe(intent)
  })

  it('extracts an add title, priority, and date', () => {
    const result = parseCommand('Add high priority task finish report tomorrow at 5 pm', tasks, reference)
    expect(result).toMatchObject({ intent: 'add', title: 'finish report', priority: 'high' })
    expect(result.dueDate).toBeTruthy()
    expect(new Date(result.dueDate!).getHours()).toBe(17)
  })

  it('uses a one-based task number for index targets', () => {
    expect(parseCommand('Complete task 2', tasks, reference).targetIndex).toBe(2)
    expect(resolveTask(parseCommand('Complete task 2', tasks, reference), tasks)?.title).toBe('Finish quarterly report')
  })

  it('fuzzy matches a spoken task name', () => {
    const parsed = parseCommand('Mark the groceries as done', tasks, reference)
    expect(resolveTask(parsed, tasks)?.title).toBe('Buy groceries')
  })

  it('returns a useful filter for list commands', () => {
    expect(parseCommand('Show high priority tasks', tasks, reference).filter).toBe('high')
    expect(parseCommand('Show completed tasks', tasks, reference).filter).toBe('completed')
    expect(parseCommand('Show all tasks', tasks, reference).filter).toBe('all')
  })
})
