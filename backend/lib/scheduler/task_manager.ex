defmodule Scheduler.TaskManager do
  use GenServer

  defmodule Task do
    defstruct [:id, :name, :status, :node, :created_at, :retries, :max_retries, :logs, tag_ids: []]
  end

  defmodule TaskTag do
    defstruct [:id, :name, :color]
  end

  # Client API
  def start_link(_opts) do
    GenServer.start_link(__MODULE__, %{}, name: __MODULE__)
  end

  def list_tasks, do: GenServer.call(__MODULE__, :list_tasks)
  def list_tasks_by_tag(tag_id), do: GenServer.call(__MODULE__, {:list_tasks_by_tag, tag_id})

  def add_task(name), do: add_task(name, [])
  def add_task(name, tag_ids) do
    GenServer.call(__MODULE__, {:add_task, name, tag_ids})
  end

  def retry_task(id), do: GenServer.call(__MODULE__, {:retry_task, id})
  def cancel_task(id), do: GenServer.call(__MODULE__, {:cancel_task, id})
  def get_stats, do: GenServer.call(__MODULE__, :get_stats)

  def list_tags, do: GenServer.call(__MODULE__, :list_tags)
  def add_tag(name, color), do: GenServer.call(__MODULE__, {:add_tag, name, color})
  def delete_tag(id), do: GenServer.call(__MODULE__, {:delete_tag, id})

  def add_task_tag(task_id, tag_id), do: GenServer.call(__MODULE__, {:add_task_tag, task_id, tag_id})
  def remove_task_tag(task_id, tag_id), do: GenServer.call(__MODULE__, {:remove_task_tag, task_id, tag_id})

  # Server callbacks
  @impl true
  def init(_) do
    default_tags = [
      %TaskTag{id: "tag-1", name: "数据处理", color: "blue"},
      %TaskTag{id: "tag-2", name: "通知消息", color: "purple"},
      %TaskTag{id: "tag-3", name: "系统维护", color: "orange"},
      %TaskTag{id: "tag-4", name: "备份归档", color: "green"},
      %TaskTag{id: "tag-5", name: "报告生成", color: "cyan"}
    ]

    task_tag_mapping = %{
      "data_sync" => ["tag-1"],
      "email_batch" => ["tag-2"],
      "report_gen" => ["tag-5"],
      "cache_warm" => ["tag-3"],
      "log_rotate" => ["tag-3"],
      "db_backup" => ["tag-4"],
      "index_rebuild" => ["tag-1", "tag-3"],
      "health_check" => ["tag-3"]
    }

    tasks = for i <- 1..8 do
      name = Enum.at(~w[data_sync email_batch report_gen cache_warm log_rotate db_backup index_rebuild health_check], rem(i - 1, 8))
      status = Enum.at(~w[pending running success failed]a, :rand.uniform(4) - 1)
      %Task{
        id: "task-#{1000 + i}",
        name: name,
        status: status,
        node: "worker-#{:rand.uniform(4)}",
        created_at: DateTime.utc_now(),
        retries: 0,
        max_retries: 3,
        logs: ["[INFO] Task #{name} created"],
        tag_ids: Map.get(task_tag_mapping, name, [])
      }
    end
    {:ok, %{tasks: tasks, tags: default_tags, counter: 1009, tag_counter: 6}}
  end

  @impl true
  def handle_call(:list_tasks, _from, state) do
    {:reply, state.tasks, state}
  end

  @impl true
  def handle_call({:list_tasks_by_tag, tag_id}, _from, state) do
    filtered = Enum.filter(state.tasks, &(tag_id in &1.tag_ids))
    {:reply, filtered, state}
  end

  @impl true
  def handle_call({:add_task, name, tag_ids}, _from, state) do
    counter = state.counter + 1
    task = %Task{
      id: "task-#{counter}",
      name: name,
      status: :pending,
      node: "worker-#{:rand.uniform(4)}",
      created_at: DateTime.utc_now(),
      retries: 0,
      max_retries: 3,
      logs: ["[INFO] Task #{name} queued"],
      tag_ids: tag_ids
    }
    {:reply, task, %{state | tasks: [task | state.tasks], counter: counter}}
  end

  @impl true
  def handle_call({:retry_task, id}, _from, state) do
    tasks = Enum.map(state.tasks, fn
      %{id: ^id} = t -> %{t | status: :pending, retries: t.retries + 1, logs: t.logs ++ ["[INFO] Retrying..."]}
      t -> t
    end)
    {:reply, :ok, %{state | tasks: tasks}}
  end

  @impl true
  def handle_call({:cancel_task, id}, _from, state) do
    tasks = Enum.map(state.tasks, fn
      %{id: ^id} = t -> %{t | status: :failed, logs: t.logs ++ ["[WARN] Cancelled"]}
      t -> t
    end)
    {:reply, :ok, %{state | tasks: tasks}}
  end

  @impl true
  def handle_call(:get_stats, _from, state) do
    stats = %{
      total: length(state.tasks),
      running: Enum.count(state.tasks, & &1.status == :running),
      success: Enum.count(state.tasks, & &1.status == :success),
      failed: Enum.count(state.tasks, & &1.status == :failed)
    }
    {:reply, stats, state}
  end

  @impl true
  def handle_call(:list_tags, _from, state) do
    {:reply, state.tags, state}
  end

  @impl true
  def handle_call({:add_tag, name, color}, _from, state) do
    tag_counter = state.tag_counter + 1
    tag = %TaskTag{id: "tag-#{tag_counter}", name: name, color: color}
    {:reply, tag, %{state | tags: [tag | state.tags], tag_counter: tag_counter}}
  end

  @impl true
  def handle_call({:delete_tag, id}, _from, state) do
    tags = Enum.reject(state.tags, & &1.id == id)
    tasks = Enum.map(state.tasks, fn t -> %{t | tag_ids: Enum.reject(t.tag_ids, & &1 == id)} end)
    {:reply, :ok, %{state | tags: tags, tasks: tasks}}
  end

  @impl true
  def handle_call({:add_task_tag, task_id, tag_id}, _from, state) do
    tasks = Enum.map(state.tasks, fn
      %{id: ^task_id} = t ->
        if tag_id in t.tag_ids do
          t
        else
          %{t | tag_ids: [tag_id | t.tag_ids]}
        end
      t -> t
    end)
    {:reply, :ok, %{state | tasks: tasks}}
  end

  @impl true
  def handle_call({:remove_task_tag, task_id, tag_id}, _from, state) do
    tasks = Enum.map(state.tasks, fn
      %{id: ^task_id} = t -> %{t | tag_ids: Enum.reject(t.tag_ids, & &1 == tag_id)}
      t -> t
    end)
    {:reply, :ok, %{state | tasks: tasks}}
  end
end
