import type { SavedProject } from '../types'

const STORAGE_KEY = 'beadgrid.projects.v1'
const MAX_PROJECTS = 12

export function listProjects(): SavedProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return (parsed as SavedProject[])
      .filter((item) => item && typeof item.id === 'string' && Array.isArray(item.cells))
      .sort((a, b) => b.updatedAt - a.updatedAt)
  } catch {
    return []
  }
}

export function persistProjects(projects: SavedProject[]) {
  const sorted = projects.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_PROJECTS)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted))
}

export function saveProject(project: SavedProject): SavedProject[] {
  const existing = listProjects()
  const index = existing.findIndex((item) => item.id === project.id)
  const next = index >= 0
    ? existing.map((item) => (item.id === project.id ? project : item))
    : [project, ...existing]
  const limited = next.slice(0, MAX_PROJECTS)
  persistProjects(limited)
  return limited
}

export function deleteProject(id: string): SavedProject[] {
  const next = listProjects().filter((item) => item.id !== id)
  persistProjects(next)
  return next
}

export function makeProjectId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `p-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function formatProjectDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp))
  } catch {
    return new Date(timestamp).toLocaleString()
  }
}
