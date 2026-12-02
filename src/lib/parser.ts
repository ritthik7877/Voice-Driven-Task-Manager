import { parse } from 'chrono-node'
import Fuse from 'fuse.js'
import type { ParsedCommand, Priority, Task, TaskFilter } from '../types/task'

const clean = (value: string) => value.trim().replace(/[.!?]+$/, '').trim()
const dateOptions = { forwardDate: true }

function findTarget(value: string, tasks: Task[]): Pick<ParsedCommand, 'targetIndex' | 'targetText'> {
  const numbered = value.match(/\b(?:task\s*)?#?(\d+)\b/i)
  if (numbered) return { targetIndex: Number(numbered[1]) }

  const targetText = clean(
    value
      .replace(/^(?:the\s+)?/i, '')
      .replace(/\s+task$/i, '')
      .replace(/^task\s+/i, ''),
  )
  if (!targetText) return {}

  if (tasks.length) {
    const fuse = new Fuse(tasks, { keys: ['title'], threshold: 0.48, ignoreLocation: true })
    const match = fuse.search(targetText)[0]
    if (match && match.score !== undefined && match.score < 0.48) {
      return { targetIndex: tasks.indexOf(match.item) + 1, targetText }
    }
  }
  return { targetText }
}

function dateFrom(value: string, reference: Date): { dueDate?: string; title: string } {
  const parsed = parse(value, reference, dateOptions)[0]
  if (!parsed) return { title: clean(value) }
  const remaining = `${value.slice(0, parsed.index)} ${value.slice(parsed.index + parsed.text.length)}`
  return { dueDate: parsed.date().toISOString(), title: clean(remaining) }
}

function parsePriority(value: string): Priority | undefined {
  const match = value.match(/\b(high|medium|low)\s+priority\b/i) ??
    value.match(/\bpriority\s+(high|medium|low)\b/i)
  return match?.[1].toLowerCase() as Priority | undefined
}

function parseFilter(value: string): TaskFilter {
  if (/\b(today|today's|due today)\b/i.test(value)) return 'today'
  if (/\b(completed|done)\b/i.test(value)) return 'completed'
  if (/\b(high priority|important)\b/i.test(value)) return 'high'
  return 'all'
}

export function parseCommand(input: string, tasks: Task[] = [], reference = new Date()): ParsedCommand {
  const value = clean(input)
  const lower = value.toLowerCase()
  if (!value) return { intent: 'unknown' }
  if (/\b(what can i say|help|show commands|how do i use)\b/i.test(lower)) return { intent: 'help' }
  if (/\b(delete|remove|clear)\s+(?:all\s+)?(?:the\s+)?completed\s+tasks?\b/i.test(lower)) {
    return { intent: 'clearCompleted' }
  }

  const listMatch = lower.match(/^(?:show|list|display|view)\s+(.+?)(?:\s+tasks?)?$/i)
  if (listMatch) return { intent: 'list', filter: parseFilter(listMatch[1]) }
  if (/^(?:show|list|display)\s+(?:all\s+)?tasks?$/i.test(lower)) {
    return { intent: 'list', filter: 'all' }
  }

  const dueEdit = value.match(/^(?:change|set|update)\s+(?:the\s+)?due\s+date\s+of\s+(.+?)\s+to\s+(.+)$/i)
  if (dueEdit) {
    const date = parse(dueEdit[2], reference, dateOptions)[0]
    return {
      intent: 'setDueDate',
      dueDate: date?.date().toISOString(),
      ...findTarget(dueEdit[1], tasks),
    }
  }

  const rename = value.match(/^(?:rename|change|edit)\s+(?:the\s+)?(?:task\s+)?(.+?)\s+to\s+(.+)$/i)
  if (rename) return { intent: 'edit', title: clean(rename[2]), ...findTarget(rename[1], tasks) }

  const complete = value.match(/^(?:mark|complete|finish|check off)\s+(.+?)(?:\s+as\s+(?:done|complete|completed))?$/i)
  if (complete) return { intent: 'complete', ...findTarget(complete[1], tasks) }

  const remove = value.match(/^(?:delete|remove)\s+(?:the\s+)?(.+?)(?:\s+task)?$/i)
  if (remove) return { intent: 'delete', ...findTarget(remove[1], tasks) }

  const add = value.match(/^(?:add|create|remind me to|remember to|new task(?: to)?)\s+(.+)$/i)
  if (add) {
    let taskText = add[1]
    const priority = parsePriority(taskText)
    taskText = taskText.replace(/\b(?:high|medium|low)\s+priority\s*/i, '').trim()
    taskText = taskText.replace(/^task\s+/i, '')
    const { dueDate, title } = dateFrom(taskText, reference)
    return { intent: 'add', title, dueDate, priority: priority ?? 'medium' }
  }

  return { intent: 'unknown' }
}

export function resolveTask(command: ParsedCommand, tasks: Task[]): Task | undefined {
  if (command.targetIndex !== undefined) return tasks[command.targetIndex - 1]
  if (!command.targetText || !tasks.length) return undefined
  const fuse = new Fuse(tasks, { keys: ['title'], threshold: 0.55, ignoreLocation: true })
  return fuse.search(command.targetText)[0]?.item
}
