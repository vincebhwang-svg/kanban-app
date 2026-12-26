const STORAGE_KEY = "minimal_todo_tasks_v1";

const STATUSES = ["todo", "process", "done"];

const CATEGORY_LABELS = {
  work: "工作",
  life: "生活",
};

const PRIORITY_LABELS = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

const PRIORITY_ORDER = {
  high: 0,
  medium: 1,
  low: 2,
};

let tasks = loadTasks();
let currentFilter = "all";
let draggedTaskId = null;

const todayDateEl = document.getElementById("today-date");
const filterTabEls = document.querySelectorAll(".filter-tab");
const formEl = document.getElementById("todo-form");
const taskInputEl = document.getElementById("task-input");
const categorySelectEl = document.getElementById("category-select");
const prioritySelectEl = document.getElementById("priority-select");
const assigneeInputEl = document.getElementById("assignee-input");
const dueDateInputEl = document.getElementById("due-date-input");
const taskCountEl = document.getElementById("task-count");
const clearCompletedBtn = document.getElementById("clear-completed");
const columnEls = document.querySelectorAll(".kanban-column");

const columnListEls = {
  todo: document.getElementById("list-todo"),
  process: document.getElementById("list-process"),
  done: document.getElementById("list-done"),
};

const columnCountEls = {
  todo: document.getElementById("count-todo"),
  process: document.getElementById("count-process"),
  done: document.getElementById("count-done"),
};

const columnEmptyEls = {
  todo: document.getElementById("empty-todo"),
  process: document.getElementById("empty-process"),
  done: document.getElementById("empty-done"),
};

function normalizeStatus(item) {
  if (STATUSES.includes(item.status)) {
    return item.status;
  }
  return item.completed ? "done" : "todo";
}

function normalizePriority(priority) {
  return Object.prototype.hasOwnProperty.call(PRIORITY_ORDER, priority)
    ? priority
    : "medium";
}

function normalizeDueDate(dueDate) {
  return typeof dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
    ? dueDate
    : "";
}

function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDueDate(dateStr) {
  return dateStr.replace(/-/g, "/");
}

function isDueTodayOrOverdue(dateStr) {
  return dateStr <= getTodayDateString();
}

function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.id === "string" &&
          typeof item.text === "string" &&
          (item.category === "work" || item.category === "life")
      )
      .map((item) => ({
        id: item.id,
        text: item.text,
        category: item.category,
        priority: normalizePriority(item.priority),
        assignee: typeof item.assignee === "string" ? item.assignee : "",
        dueDate: normalizeDueDate(item.dueDate),
        status: normalizeStatus(item),
        createdAt: typeof item.createdAt === "number" ? item.createdAt : Date.now(),
      }));
  } catch {
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // 忽略儲存配額或隱私模式限制錯誤
  }
}

function formatToday() {
  const now = new Date();
  return now.toLocaleDateString("zh-TW", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  });
}

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getFilteredTasks() {
  if (currentFilter === "all") return tasks;
  return tasks.filter((task) => task.category === currentFilter);
}

function clearDragHighlights() {
  columnEls.forEach((column) => column.classList.remove("is-drag-over"));
}

function createTaskElement(task) {
  const isDone = task.status === "done";
  const li = document.createElement("li");
  li.className = "task-item";
  if (isDone) li.classList.add("is-completed");
  li.dataset.id = task.id;
  li.draggable = true;

  li.addEventListener("dragstart", (event) => {
    draggedTaskId = task.id;
    event.dataTransfer.setData("text/plain", task.id);
    event.dataTransfer.effectAllowed = "move";
    requestAnimationFrame(() => li.classList.add("is-dragging"));
  });

  li.addEventListener("dragend", () => {
    draggedTaskId = null;
    li.classList.remove("is-dragging");
    clearDragHighlights();
  });

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-checkbox";
  checkbox.checked = isDone;
  checkbox.setAttribute(
    "aria-label",
    `將「${task.text}」標記為${isDone ? "未完成" : "已完成"}`
  );
  checkbox.addEventListener("change", () => toggleTask(task.id));

  const content = document.createElement("div");
  content.className = "task-content";

  const textEl = document.createElement("span");
  textEl.className = "task-text";
  textEl.textContent = task.text;

  const meta = document.createElement("div");
  meta.className = "task-meta";

  const priority = normalizePriority(task.priority);
  const priorityBadge = document.createElement("span");
  priorityBadge.className = `badge badge-priority-${priority}`;
  priorityBadge.textContent = PRIORITY_LABELS[priority];
  meta.appendChild(priorityBadge);

  const categoryBadge = document.createElement("span");
  categoryBadge.className = `badge badge-${task.category}`;
  categoryBadge.textContent = CATEGORY_LABELS[task.category];
  meta.appendChild(categoryBadge);

  if (task.assignee) {
    const assigneeBadge = document.createElement("span");
    assigneeBadge.className = "badge badge-assignee";
    assigneeBadge.textContent = `負責人：${task.assignee}`;
    meta.appendChild(assigneeBadge);
  }

  if (task.dueDate) {
    const dueBadge = document.createElement("span");
    dueBadge.className = "badge badge-due";
    if (isDueTodayOrOverdue(task.dueDate)) {
      dueBadge.classList.add("badge-due-overdue");
    }
    dueBadge.textContent = formatDueDate(task.dueDate);
    meta.appendChild(dueBadge);
  }

  content.appendChild(textEl);
  content.appendChild(meta);

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "btn-delete";
  deleteBtn.setAttribute("aria-label", `刪除「${task.text}」`);
  deleteBtn.textContent = "×";
  deleteBtn.addEventListener("click", () => deleteTask(task.id));

  li.appendChild(checkbox);
  li.appendChild(content);
  li.appendChild(deleteBtn);

  return li;
}

function render() {
  const filteredTasks = getFilteredTasks();

  STATUSES.forEach((status) => {
    const listEl = columnListEls[status];
    listEl.innerHTML = "";
    const statusTasks = filteredTasks
      .filter((task) => task.status === status)
      .sort((a, b) => {
        const priorityDiff =
          PRIORITY_ORDER[normalizePriority(a.priority)] -
          PRIORITY_ORDER[normalizePriority(b.priority)];
        if (priorityDiff !== 0) return priorityDiff;
        return b.createdAt - a.createdAt;
      });

    statusTasks.forEach((task) => {
      listEl.appendChild(createTaskElement(task));
    });

    columnCountEls[status].textContent = String(statusTasks.length);
    columnEmptyEls[status].hidden = statusTasks.length > 0;
  });

  const remainingInView = filteredTasks.filter(
    (task) => task.status !== "done"
  ).length;
  taskCountEl.textContent = `${remainingInView} 項未完成`;

  const hasDoneTasks = tasks.some((task) => task.status === "done");
  clearCompletedBtn.hidden = !hasDoneTasks;

  filterTabEls.forEach((tab) => {
    const isActive = tab.dataset.filter === currentFilter;
    tab.classList.toggle("is-active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });
}

function addTask(text, category, assignee, priority, dueDate) {
  const trimmedText = text.trim();
  if (!trimmedText) return false;

  const newTask = {
    id: generateId(),
    text: trimmedText,
    category: category === "life" ? "life" : "work",
    priority: normalizePriority(priority),
    assignee: assignee.trim(),
    dueDate: normalizeDueDate(dueDate),
    status: "todo",
    createdAt: Date.now(),
  };

  tasks.unshift(newTask);
  saveTasks();
  render();
  return true;
}

function moveTask(id, targetStatus) {
  if (!STATUSES.includes(targetStatus)) return;
  const target = tasks.find((task) => task.id === id);
  if (!target || target.status === targetStatus) return;
  target.status = targetStatus;
  saveTasks();
  render();
}

function toggleTask(id) {
  const target = tasks.find((task) => task.id === id);
  if (!target) return;
  target.status = target.status === "done" ? "todo" : "done";
  saveTasks();
  render();
}

function deleteTask(id) {
  tasks = tasks.filter((task) => task.id !== id);
  saveTasks();
  render();
}

function clearCompletedTasks() {
  tasks = tasks.filter((task) => task.status !== "done");
  saveTasks();
  render();
}

// Drag & Drop Listeners on Columns
columnEls.forEach((column) => {
  column.addEventListener("dragover", (event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (!column.classList.contains("is-drag-over")) {
      column.classList.add("is-drag-over");
    }
  });

  column.addEventListener("dragleave", (event) => {
    if (!column.contains(event.relatedTarget)) {
      column.classList.remove("is-drag-over");
    }
  });

  column.addEventListener("drop", (event) => {
    event.preventDefault();
    const taskId = event.dataTransfer.getData("text/plain") || draggedTaskId;
    const targetStatus = column.dataset.status;
    clearDragHighlights();
    if (taskId) {
      moveTask(taskId, targetStatus);
    }
  });
});

// Form & Controls Listeners
formEl.addEventListener("submit", (event) => {
  event.preventDefault();
  const added = addTask(
    taskInputEl.value,
    categorySelectEl.value,
    assigneeInputEl.value,
    prioritySelectEl.value,
    dueDateInputEl.value
  );
  if (added) {
    taskInputEl.value = "";
    assigneeInputEl.value = "";
    dueDateInputEl.value = "";
    prioritySelectEl.value = "medium";
    taskInputEl.focus();
  }
});

filterTabEls.forEach((tab) => {
  tab.addEventListener("click", () => {
    currentFilter = tab.dataset.filter;
    render();
  });
});

clearCompletedBtn.addEventListener("click", clearCompletedTasks);

// Init
todayDateEl.textContent = formatToday();
render();
