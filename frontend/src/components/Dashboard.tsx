import { useState, useMemo } from 'react'
import {
  Layout, Tabs, Statistic, Row, Col, Card, Tag as AntTag, Button, Input,
  Table, Drawer, Descriptions, Space, Progress, Modal, Form, Select,
  Popconfirm, Checkbox, message
} from 'antd'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts'
import { PlusOutlined, DeleteOutlined, TagsFilled, FilterOutlined } from '@ant-design/icons'
import { useTaskStore } from '../store/tasks'
import type { Task, TaskStatus, TaskTag } from '../types'

const { Header, Content } = Layout

const STATUS_COLORS: Record<TaskStatus, string> = {
  pending: 'default', running: 'processing', success: 'success', failed: 'error', retry: 'warning'
}

const PRESET_COLORS = [
  'magenta', 'red', 'volcano', 'orange', 'gold',
  'lime', 'green', 'cyan', 'blue', 'geekblue', 'purple'
]

export default function Dashboard() {
  const store = useTaskStore()
  const [newTaskName, setNewTaskName] = useState('')
  const [newTaskTagIds, setNewTaskTagIds] = useState<string[]>([])
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [tagModalOpen, setTagModalOpen] = useState(false)
  const [editTagModalOpen, setEditTagModalOpen] = useState(false)
  const [tagForm] = Form.useForm()
  const [addTaskModalOpen, setAddTaskModalOpen] = useState(false)

  const getTagById = (id: string): TaskTag | undefined => store.tags.find(t => t.id === id)

  const filteredTasks = useMemo(() => {
    if (store.selectedTagIds.length === 0) return store.tasks
    return store.tasks.filter(t =>
      store.selectedTagIds.some(sid => t.tagIds.includes(sid))
    )
  }, [store.tasks, store.selectedTagIds])

  const taskColumns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 100 },
    { title: '名称', dataIndex: 'name', key: 'name' },
    {
      title: '标签', key: 'tags', width: 260,
      render: (_: any, r: Task) => (
        <Space size={[4, 4]} wrap>
          {r.tagIds.map(tid => {
            const tag = getTagById(tid)
            return tag ? (
              <AntTag color={tag.color} key={tag.id}>
                {tag.name}
              </AntTag>
            ) : null
          })}
          {r.tagIds.length === 0 && <span style={{ color: '#888' }}>—</span>}
        </Space>
      )
    },
    { title: '状态', dataIndex: 'status', key: 'status', render: (s: TaskStatus) => <AntTag color={STATUS_COLORS[s]}>{s}</AntTag> },
    { title: '节点', dataIndex: 'node', key: 'node' },
    { title: '重试', key: 'retries', render: (_: any, r: Task) => `${r.retries}/${r.maxRetries}` },
    { title: '耗时', key: 'duration', render: (_: any, r: Task) => r.duration ? `${(r.duration / 1000).toFixed(1)}s` : '-' },
    {
      title: '操作', key: 'actions',
      render: (_: any, r: Task) => (
        <Space>
          {r.status === 'failed' && <Button size="small" type="primary" onClick={() => store.retryTask(r.id)}>重试</Button>}
          {r.status === 'running' && <Button size="small" danger onClick={() => store.cancelTask(r.id)}>取消</Button>}
          <Button size="small" onClick={() => { store.selectTask(r); setDrawerOpen(true) }}>详情</Button>
        </Space>
      )
    },
  ]

  const successCount = store.tasks.filter(t => t.status === 'success').length
  const failedCount = store.tasks.filter(t => t.status === 'failed').length
  const runningCount = store.tasks.filter(t => t.status === 'running').length

  const handleAddTask = () => {
    if (!newTaskName.trim()) {
      message.warning('请输入任务名称')
      return
    }
    store.addTask(newTaskName.trim(), newTaskTagIds)
    setNewTaskName('')
    setNewTaskTagIds([])
    setAddTaskModalOpen(false)
    message.success('任务已添加')
  }

  const handleCreateTag = () => {
    tagForm.validateFields().then(values => {
      store.addTag(values.name, values.color)
      tagForm.resetFields()
      setTagModalOpen(false)
      message.success('标签已创建')
    })
  }

  const handleDeleteTag = (id: string) => {
    store.deleteTag(id)
    message.success('标签已删除')
  }

  const handleToggleTaskTag = (taskId: string, tagId: string, checked: boolean) => {
    if (checked) {
      store.addTaskTag(taskId, tagId)
    } else {
      store.removeTaskTag(taskId, tagId)
    }
  }

  const filteredSuccessCount = filteredTasks.filter(t => t.status === 'success').length
  const filteredFailedCount = filteredTasks.filter(t => t.status === 'failed').length
  const filteredRunningCount = filteredTasks.filter(t => t.status === 'running').length

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <h1 style={{ color: 'white', margin: 0, fontSize: 18 }}>🔧 分布式任务调度与监控平台</h1>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <Button
            icon={<TagsFilled />}
            onClick={() => setEditTagModalOpen(true)}
          >
            标签管理
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setAddTaskModalOpen(true)}
          >
            添加任务
          </Button>
        </div>
      </Header>
      <Content style={{ padding: 16 }}>
        {/* Stats */}
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col span={6}>
            <Card>
              <Statistic
                title="总任务"
                value={store.tasks.length}
                suffix={store.selectedTagIds.length > 0 ? <span style={{ fontSize: 12, color: '#888' }}>(筛选后 {filteredTasks.length})</span> : null}
              />
            </Card>
          </Col>
          <Col span={6}><Card><Statistic title="运行中" value={store.selectedTagIds.length > 0 ? filteredRunningCount : runningCount} valueStyle={{ color: '#1890ff' }} /></Card></Col>
          <Col span={6}><Card><Statistic title="成功" value={store.selectedTagIds.length > 0 ? filteredSuccessCount : successCount} valueStyle={{ color: '#52c41a' }} /></Card></Col>
          <Col span={6}><Card><Statistic title="失败" value={store.selectedTagIds.length > 0 ? filteredFailedCount : failedCount} valueStyle={{ color: '#ff4d4f' }} /></Card></Col>
        </Row>

        <Tabs items={[
          {
            key: 'metrics', label: '监控指标', children: (
              <Row gutter={16}>
                <Col span={12}>
                  <Card title="运行中任务数">
                    <ResponsiveContainer width="100%" height={200}>
                      <AreaChart data={store.metrics}>
                        <XAxis dataKey="time" tickFormatter={t => new Date(t).toLocaleTimeString()} fontSize={10} />
                        <YAxis fontSize={10} />
                        <Tooltip labelFormatter={t => new Date(t as number).toLocaleString()} />
                        <Area type="monotone" dataKey="runningTasks" stroke="#1890ff" fill="#1890ff" fillOpacity={0.3} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </Card>
                </Col>
                <Col span={12}>
                  <Card title="成功率 %">
                    <ResponsiveContainer width="100%" height={200}>
                      <LineChart data={store.metrics}>
                        <XAxis dataKey="time" tickFormatter={t => new Date(t).toLocaleTimeString()} fontSize={10} />
                        <YAxis domain={[0, 100]} fontSize={10} />
                        <Tooltip labelFormatter={t => new Date(t as number).toLocaleString()} />
                        <Line type="monotone" dataKey="successRate" stroke="#52c41a" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </Card>
                </Col>
                <Col span={24} style={{ marginTop: 16 }}>
                  <Card title="平均延迟 (ms)">
                    <ResponsiveContainer width="100%" height={150}>
                      <AreaChart data={store.metrics}>
                        <XAxis dataKey="time" tickFormatter={t => new Date(t).toLocaleTimeString()} fontSize={10} />
                        <YAxis fontSize={10} />
                        <Tooltip />
                        <Area type="monotone" dataKey="avgLatency" stroke="#faad14" fill="#faad14" fillOpacity={0.2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </Card>
                </Col>
              </Row>
            )
          },
          {
            key: 'tasks', label: '任务列表', children: (
              <>
                <Card
                  style={{ marginBottom: 16 }}
                  title={
                    <Space>
                      <FilterOutlined />
                      <span>按标签筛选任务</span>
                      {store.selectedTagIds.length > 0 && (
                        <AntTag color="blue">已选 {store.selectedTagIds.length} 个标签</AntTag>
                      )}
                    </Space>
                  }
                  extra={
                    <Space>
                      {store.selectedTagIds.length > 0 && (
                        <Button size="small" onClick={() => store.clearTagSelection()}>
                          清除筛选
                        </Button>
                      )}
                      <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => setTagModalOpen(true)}>
                        新建标签
                      </Button>
                    </Space>
                  }
                >
                  {store.tags.length === 0 ? (
                    <div style={{ color: '#888', textAlign: 'center', padding: 16 }}>
                      暂无标签，点击右上角"新建标签"按钮创建业务标签
                    </div>
                  ) : (
                    <Space size={[8, 8]} wrap>
                      {store.tags.map(tag => {
                        const count = store.tasks.filter(t => t.tagIds.includes(tag.id)).length
                        const isSelected = store.selectedTagIds.includes(tag.id)
                        return (
                          <AntTag
                            key={tag.id}
                            color={tag.color}
                            style={{
                              cursor: 'pointer',
                              padding: '4px 12px',
                              fontSize: 14,
                              opacity: isSelected ? 1 : 0.6,
                              border: isSelected ? '2px solid' : '1px solid transparent',
                              borderRadius: 4,
                              userSelect: 'none',
                              transition: 'all 0.2s',
                            }}
                            onClick={() => store.toggleTagSelection(tag.id)}
                          >
                            <span style={{ fontWeight: isSelected ? 600 : 400 }}>{tag.name}</span>
                            <span style={{ marginLeft: 4, opacity: 0.8 }}>({count})</span>
                          </AntTag>
                        )
                      })}
                    </Space>
                  )}
                </Card>

                <Table
                  dataSource={filteredTasks}
                  columns={taskColumns}
                  rowKey="id"
                  size="small"
                  pagination={{ pageSize: 10 }}
                  locale={{
                    emptyText: store.selectedTagIds.length > 0
                      ? '所选标签下暂无任务'
                      : '暂无数据'
                  }}
                />
              </>
            )
          },
          {
            key: 'nodes', label: '集群节点', children: (
              <Row gutter={16}>
                {store.nodes.map(node => (
                  <Col span={8} key={node.id} style={{ marginBottom: 16 }}>
                    <Card title={<span>{node.type === 'scheduler' ? '🎯' : '⚙️'} {node.name}</span>}
                      extra={<AntTag color={node.status === 'online' ? 'green' : node.status === 'overloaded' ? 'orange' : 'red'}>{node.status}</AntTag>}>
                      <Progress percent={Math.round(node.cpu)} strokeColor={node.cpu > 80 ? '#ff4d4f' : '#1890ff'} format={v => `CPU ${v}%`} />
                      <Progress percent={Math.round(node.memory)} strokeColor={node.memory > 80 ? '#ff4d4f' : '#52c41a'} format={v => `MEM ${v}%`} />
                      <div style={{ marginTop: 8, fontSize: 12, color: '#888' }}>
                        任务数: {node.tasks} | 运行时间: {Math.floor(node.uptime / 3600)}h
                      </div>
                    </Card>
                  </Col>
                ))}
              </Row>
            )
          },
        ]} />

        {/* Add Task Modal */}
        <Modal
          title="添加新任务"
          open={addTaskModalOpen}
          onOk={handleAddTask}
          onCancel={() => { setAddTaskModalOpen(false); setNewTaskName(''); setNewTaskTagIds([]) }}
          okText="添加"
          cancelText="取消"
        >
          <Space direction="vertical" style={{ width: '100%' }} size={16}>
            <div>
              <div style={{ marginBottom: 4 }}>任务名称</div>
              <Input
                placeholder="输入任务名称，例如：data_sync"
                value={newTaskName}
                onChange={e => setNewTaskName(e.target.value)}
              />
            </div>
            <div>
              <div style={{ marginBottom: 4 }}>业务标签（可多选）</div>
              <Select
                mode="multiple"
                placeholder="选择标签，可选"
                style={{ width: '100%' }}
                value={newTaskTagIds}
                onChange={setNewTaskTagIds}
                options={store.tags.map(t => ({ label: t.name, value: t.id, color: t.color }))}
                tagRender={(props) => {
                  const opt = store.tags.find(t => t.id === props.value)
                  return (
                    <AntTag color={opt?.color} closable={props.closable} onClose={props.onClose}>
                      {props.label}
                    </AntTag>
                  )
                }}
              />
              {store.tags.length === 0 && (
                <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>
                  暂无标签，可先在"标签管理"中创建
                </div>
              )}
            </div>
          </Space>
        </Modal>

        {/* Create Tag Modal */}
        <Modal
          title="新建业务标签"
          open={tagModalOpen}
          onOk={handleCreateTag}
          onCancel={() => { setTagModalOpen(false); tagForm.resetFields() }}
          okText="创建"
          cancelText="取消"
        >
          <Form form={tagForm} layout="vertical">
            <Form.Item
              name="name"
              label="标签名称"
              rules={[{ required: true, message: '请输入标签名称' }]}
            >
              <Input placeholder="例如：数据处理、通知消息、系统维护" maxLength={20} />
            </Form.Item>
            <Form.Item
              name="color"
              label="标签颜色"
              rules={[{ required: true, message: '请选择标签颜色' }]}
              initialValue="blue"
            >
              <RadioGroupButton colors={PRESET_COLORS} />
            </Form.Item>
          </Form>
        </Modal>

        {/* Tag Management Modal */}
        <Modal
          title={
            <Space>
              <TagsFilled />
              <span>标签管理</span>
            </Space>
          }
          open={editTagModalOpen}
          onCancel={() => setEditTagModalOpen(false)}
          footer={[
            <Button key="new" type="primary" icon={<PlusOutlined />} onClick={() => { setEditTagModalOpen(false); setTagModalOpen(true) }}>
              新建标签
            </Button>,
            <Button key="close" onClick={() => setEditTagModalOpen(false)}>
              关闭
            </Button>,
          ]}
          width={640}
        >
          {store.tags.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 32, color: '#888' }}>
              <TagsFilled style={{ fontSize: 48, opacity: 0.3, marginBottom: 12 }} />
              <div>暂无标签</div>
              <div style={{ fontSize: 12, marginTop: 4 }}>点击"新建标签"按钮创建业务标签</div>
            </div>
          ) : (
            <div style={{ maxHeight: 400, overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #303030' }}>
                    <th style={{ textAlign: 'left', padding: '8px 12px' }}>标签</th>
                    <th style={{ textAlign: 'left', padding: '8px 12px' }}>颜色</th>
                    <th style={{ textAlign: 'left', padding: '8px 12px' }}>任务数量</th>
                    <th style={{ textAlign: 'right', padding: '8px 12px' }}>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {store.tags.map(tag => {
                    const count = store.tasks.filter(t => t.tagIds.includes(tag.id)).length
                    return (
                      <tr key={tag.id} style={{ borderBottom: '1px solid #1f1f1f' }}>
                        <td style={{ padding: '10px 12px' }}>
                          <AntTag color={tag.color} style={{ fontSize: 14, padding: '2px 10px' }}>
                            {tag.name}
                          </AntTag>
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <code style={{ color: tag.color }}>{tag.color}</code>
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <AntTag color="blue">{count}</AntTag>
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                          <Popconfirm
                            title="确认删除此标签？"
                            description="删除标签将同时移除所有任务上的该标签关联，此操作不可撤销。"
                            onConfirm={() => handleDeleteTag(tag.id)}
                            okText="删除"
                            cancelText="取消"
                            okButtonProps={{ danger: true }}
                          >
                            <Button size="small" danger icon={<DeleteOutlined />}>
                              删除
                            </Button>
                          </Popconfirm>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Modal>

        {/* Task Detail Drawer */}
        <Drawer
          title="任务详情"
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          width={480}
        >
          {store.selectedTask && (
            <>
              <Descriptions column={1} bordered size="small">
                <Descriptions.Item label="ID">{store.selectedTask.id}</Descriptions.Item>
                <Descriptions.Item label="名称">{store.selectedTask.name}</Descriptions.Item>
                <Descriptions.Item label="状态">
                  <AntTag color={STATUS_COLORS[store.selectedTask.status]}>
                    {store.selectedTask.status}
                  </AntTag>
                </Descriptions.Item>
                <Descriptions.Item label="执行节点">{store.selectedTask.node}</Descriptions.Item>
                <Descriptions.Item label="重试次数">
                  {store.selectedTask.retries}/{store.selectedTask.maxRetries}
                </Descriptions.Item>
                <Descriptions.Item label="创建时间">
                  {new Date(store.selectedTask.createdAt).toLocaleString()}
                </Descriptions.Item>
                <Descriptions.Item label="耗时">
                  {store.selectedTask.duration ? `${(store.selectedTask.duration / 1000).toFixed(1)}s` : '-'}
                </Descriptions.Item>
              </Descriptions>

              <Card
                size="small"
                style={{ marginTop: 16 }}
                title={<Space><TagsFilled /><span>业务标签</span></Space>}
                extra={
                  <Button
                    type="link"
                    size="small"
                    icon={<PlusOutlined />}
                    onClick={() => { setDrawerOpen(false); setEditTagModalOpen(true) }}
                  >
                    管理标签
                  </Button>
                }
              >
                {store.tags.length === 0 ? (
                  <div style={{ color: '#888', fontSize: 12 }}>暂无可用标签</div>
                ) : (
                  <div>
                    <Space size={[8, 8]} wrap>
                      {store.tags.map(tag => {
                        const checked = store.selectedTask!.tagIds.includes(tag.id)
                        return (
                          <label
                            key={tag.id}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              cursor: 'pointer',
                              padding: '4px 8px',
                              borderRadius: 4,
                              opacity: checked ? 1 : 0.5,
                              background: checked ? 'rgba(255,255,255,0.05)' : 'transparent',
                            }}
                          >
                            <Checkbox
                              checked={checked}
                              onChange={e => handleToggleTaskTag(store.selectedTask!.id, tag.id, e.target.checked)}
                            />
                            <AntTag color={tag.color} style={{ marginLeft: 4, marginRight: 0 }}>
                              {tag.name}
                            </AntTag>
                          </label>
                        )
                      })}
                    </Space>
                    <div style={{ marginTop: 8, fontSize: 12, color: '#888' }}>
                      勾选以将标签关联到此任务
                    </div>
                  </div>
                )}
              </Card>

              <h4 style={{ marginTop: 16 }}>执行日志</h4>
              <pre style={{ background: '#1f1f1f', padding: 12, borderRadius: 8, fontSize: 12, maxHeight: 300, overflow: 'auto' }}>
                {store.selectedTask.logs.join('\n')}
              </pre>
            </>
          )}
        </Drawer>
      </Content>
    </Layout>
  )
}

function RadioGroupButton({ colors }: { colors: string[] }) {
  return (
    <Form.Item name="color" noStyle>
      {(field: any) => (
        <Space size={[6, 6]} wrap>
          {colors.map(c => (
            <AntTag
              key={c}
              color={c}
              style={{
                cursor: 'pointer',
                padding: '4px 12px',
                fontSize: 13,
                border: field.value === c ? '2px solid' : '1px solid transparent',
                borderRadius: 4,
                opacity: field.value === c ? 1 : 0.7,
                transition: 'all 0.15s',
                userSelect: 'none',
              }}
              onClick={() => field.onChange(c)}
            >
              {field.value === c && '✓ '}{c}
            </AntTag>
          ))}
        </Space>
      )}
    </Form.Item>
  )
}
