import { create } from 'zustand'
import type { Task, ClusterNode, MetricsSnapshot, TaskStatus, TaskTag } from '../types'

const PRESET_COLORS = [
  'magenta', 'red', 'volcano', 'orange', 'gold',
  'lime', 'green', 'cyan', 'blue', 'geekblue', 'purple'
]

function mockTags(): TaskTag[] {
  return [
    { id: 'tag-1', name: '数据处理', color: 'blue' },
    { id: 'tag-2', name: '通知消息', color: 'purple' },
    { id: 'tag-3', name: '系统维护', color: 'orange' },
    { id: 'tag-4', name: '备份归档', color: 'green' },
    { id: 'tag-5', name: '报告生成', color: 'cyan' },
  ]
}

function mockNodes(): ClusterNode[] {
  return Array.from({ length: 5 }, (_, i) => ({
    id: `node-${i + 1}`,
    name: i === 0 ? 'scheduler-main' : `worker-${i}`,
    type: i === 0 ? 'scheduler' as const : 'worker' as const,
    status: Math.random() > 0.1 ? 'online' as const : 'overloaded' as const,
    cpu: 20 + Math.random() * 60,
    memory: 30 + Math.random() * 50,
    tasks: Math.floor(Math.random() * 8),
    uptime: 3600 + Math.floor(Math.random() * 86400),
  }))
}

function mockTasks(nodes: ClusterNode[], tags: TaskTag[]): Task[] {
  const names = ['data_sync', 'email_batch', 'report_gen', 'cache_warm', 'log_rotate', 'db_backup', 'index_rebuild', 'health_check']
  const tagIdMap: Record<string, string[]> = {
    data_sync: ['tag-1'],
    email_batch: ['tag-2'],
    report_gen: ['tag-5'],
    cache_warm: ['tag-3'],
    log_rotate: ['tag-3'],
    db_backup: ['tag-4'],
    index_rebuild: ['tag-1', 'tag-3'],
    health_check: ['tag-3'],
  }
  return Array.from({ length: 12 }, (_, i) => {
    const status: TaskStatus[] = ['pending', 'running', 'success', 'failed']
    const s = status[Math.floor(Math.random() * 4)]
    const node = nodes[Math.floor(Math.random() * nodes.length)]
    const name = names[i % names.length]
    return {
      id: `task-${1000 + i}`,
      name,
      status: s,
      node: node.name,
      createdAt: Date.now() - Math.floor(Math.random() * 600000),
      startedAt: s !== 'pending' ? Date.now() - Math.floor(Math.random() * 300000) : undefined,
      completedAt: (s === 'success' || s === 'failed') ? Date.now() - Math.floor(Math.random() * 60000) : undefined,
      retries: s === 'failed' ? Math.floor(Math.random() * 3) : 0,
      maxRetries: 3,
      duration: s === 'success' ? 1000 + Math.floor(Math.random() * 30000) : undefined,
      logs: [`[INFO] Task ${name} started`, `[INFO] Processing on ${node.name}`],
      tagIds: tagIdMap[name] || [],
    }
  })
}

const initialTags = mockTags()
const initialNodes = mockNodes()

interface TaskStore {
  tasks: Task[]
  tags: TaskTag[]
  nodes: ClusterNode[]
  metrics: MetricsSnapshot[]
  selectedTask: Task | null
  selectedTagIds: string[]
  addTask: (name: string, tagIds?: string[]) => void
  retryTask: (id: string) => void
  cancelTask: (id: string) => void
  selectTask: (t: Task | null) => void
  refreshNodes: () => void
  addMetric: () => void
  addTag: (name: string, color?: string) => void
  deleteTag: (id: string) => void
  toggleTagSelection: (tagId: string) => void
  clearTagSelection: () => void
  addTaskTag: (taskId: string, tagId: string) => void
  removeTaskTag: (taskId: string, tagId: string) => void
}

export const useTaskStore = create<TaskStore>((set, get) => ({
  tasks: mockTasks(initialNodes, initialTags),
  tags: initialTags,
  nodes: initialNodes,
  metrics: Array.from({ length: 20 }, (_, i) => ({
    time: Date.now() - (20 - i) * 5000,
    totalTasks: 100 + i * 2,
    runningTasks: 3 + Math.floor(Math.random() * 5),
    successRate: 85 + Math.random() * 14,
    avgLatency: 500 + Math.random() * 2000,
    nodeCount: 5,
  })),
  selectedTask: null,
  selectedTagIds: [],
  addTask: (name, tagIds = []) => {
    const task: Task = {
      id: `task-${Date.now()}`,
      name, status: 'pending',
      node: get().nodes[Math.floor(Math.random() * get().nodes.length)].name,
      createdAt: Date.now(), retries: 0, maxRetries: 3,
      logs: [`[INFO] Task ${name} queued`],
      tagIds,
    }
    set({ tasks: [task, ...get().tasks] })
  },
  retryTask: (id) => set({
    tasks: get().tasks.map(t => t.id === id ? { ...t, status: 'pending', retries: t.retries + 1, logs: [...t.logs, '[INFO] Retrying...'] } : t)
  }),
  cancelTask: (id) => set({
    tasks: get().tasks.map(t => t.id === id ? { ...t, status: 'failed' as TaskStatus, logs: [...t.logs, '[WARN] Cancelled by user'] } : t)
  }),
  selectTask: (t) => set({ selectedTask: t }),
  refreshNodes: () => set({ nodes: mockNodes() }),
  addMetric: () => {
    const m: MetricsSnapshot = {
      time: Date.now(),
      totalTasks: get().tasks.length,
      runningTasks: get().tasks.filter(t => t.status === 'running').length,
      successRate: (get().tasks.filter(t => t.status === 'success').length / Math.max(get().tasks.length, 1)) * 100,
      avgLatency: 500 + Math.random() * 2000,
      nodeCount: get().nodes.filter(n => n.status !== 'offline').length,
    }
    set({ metrics: [...get().metrics.slice(-30), m] })
  },
  addTag: (name, color) => {
    const c = color || PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)]
    const tag: TaskTag = { id: `tag-${Date.now()}`, name, color: c }
    set({ tags: [...get().tags, tag] })
  },
  deleteTag: (id) => set({
    tags: get().tags.filter(t => t.id !== id),
    tasks: get().tasks.map(t => ({ ...t, tagIds: t.tagIds.filter(tid => tid !== id) })),
    selectedTagIds: get().selectedTagIds.filter(tid => tid !== id),
  }),
  toggleTagSelection: (tagId) => {
    const selected = get().selectedTagIds
    set({
      selectedTagIds: selected.includes(tagId)
        ? selected.filter(id => id !== tagId)
        : [...selected, tagId]
    })
  },
  clearTagSelection: () => set({ selectedTagIds: [] }),
  addTaskTag: (taskId, tagId) => set({
    tasks: get().tasks.map(t =>
      t.id === taskId && !t.tagIds.includes(tagId)
        ? { ...t, tagIds: [...t.tagIds, tagId] }
        : t
    )
  }),
  removeTaskTag: (taskId, tagId) => set({
    tasks: get().tasks.map(t =>
      t.id === taskId
        ? { ...t, tagIds: t.tagIds.filter(id => id !== tagId) }
        : t
    )
  }),
}))
