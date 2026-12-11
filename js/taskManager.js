// taskManager.js - Clase TaskManager (Sprint 2 - Tareas 4, 5 y 6; Sprint 3 - Tarea 7)

const TASK_STORAGE_KEY = 'taskFlowTasks';

function escapeTaskHtml(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Fecha local en formato YYYY-MM-DD (nunca UTC: evita saltos de día por zona horaria).
function localDateISO(date) {
    const value = date instanceof Date ? date : new Date();
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function parseLocalDateISO(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const parsed = new Date(year, month, day);

    // Rechaza fechas inválidas como 2026-02-31 (Date las desborda).
    if (
        parsed.getFullYear() !== year ||
        parsed.getMonth() !== month ||
        parsed.getDate() !== day
    ) {
        return null;
    }

    return parsed;
}

function isTaskDone(task) {
    return Boolean(task) && (task.status === 'DONE' || task.status === 'Completada');
}

function isTaskOverdue(task) {
    if (!task || isTaskDone(task)) return false;
    const dueDate = task.dueDate || task.date;
    return Boolean(dueDate) && String(dueDate) < localDateISO();
}

function taskStatusClass(status) {
    switch (status) {
        case 'Completada':
        case 'DONE': return 'status-done';
        case 'En progreso': return 'status-progress';
        case 'Importante': return 'status-important';
        default: return 'status-pending';
    }
}

class TaskManager {
    constructor(currentId = 0) {
        this.tasks = [];
        this.currentId = currentId;
        this.storageKey = TASK_STORAGE_KEY;
        this.lastAddedId = null;
    }

    // Sprint 2 - Tarea 5: registrar tareas con id consecutivo
    addTask(name, description, dueDate, status) {
        this.currentId++;
        const task = {
            id: this.currentId,
            name: name,
            description: description,
            dueDate: dueDate,
            status: status || 'Pendiente'
        };
        this.tasks.push(task);
        this.lastAddedId = task.id;
        return task;
    }

    // Editar una tarea existente sin cambiar su id ni romper persistencia.
    updateTask(taskId, data) {
        const task = this.getTaskById(taskId);
        if (!task || !data) return null;

        if (Object.prototype.hasOwnProperty.call(data, 'name')) {
            task.name = data.name;
        }
        if (Object.prototype.hasOwnProperty.call(data, 'description')) {
            task.description = data.description;
        }
        if (Object.prototype.hasOwnProperty.call(data, 'dueDate')) {
            task.dueDate = data.dueDate;
        }
        if (Object.prototype.hasOwnProperty.call(data, 'status') && data.status) {
            task.status = data.status;
        }

        return task;
    }

    // Sprint 2 - Tarea 6: eliminar la tarea seleccionada
    deleteTask(taskId) {
        const newTasks = [];

        for (let task of this.tasks) {
            if (task.id !== taskId) {
                newTasks.push(task);
            }
        }

        this.tasks = newTasks;
    }

    // Sprint 3 - Tarea 7 (Paso 4): recuperar la tarea por su id
    getTaskById(taskId) {
        let foundTask;

        for (let task of this.tasks) {
            if (task.id === taskId) {
                foundTask = task;
            }
        }

        return foundTask;
    }

    // Persistencia en localStorage
    save() {
        try {
            const taskJson = JSON.stringify(this.tasks);
            localStorage.setItem('tasks', taskJson);

            const currentId = String(this.currentId);
            localStorage.setItem('currentId', currentId);
        } catch (e) {
            console.warn('No se pudo guardar en localStorage: ', e);
        }
    }

    load() {
        try {
            let loaded = false;
            const tasksJson = localStorage.getItem('tasks') || localStorage.getItem(this.storageKey);
            if (tasksJson) {
                const stored = JSON.parse(tasksJson);
                if (Array.isArray(stored)) {
                    this.tasks = stored
                        .filter(function (task) {
                            return task && Number.isFinite(Number(task.id));
                        })
                        .map(function (task) {
                            let status = task.status;
                            if (status === 'Completada') {
                                status = 'DONE';
                            } else if (!status || status === 'PORHACER') {
                                status = 'Pendiente';
                            }

                            return Object.assign({}, task, {
                                id: Number(task.id),
                                status: status,
                                // Conserva dueDate y acepta el campo date de versiones anteriores.
                                dueDate: task.dueDate || task.date || ''
                            });
                        });
                    loaded = true;
                }
            }

            const maxStoredId = this.tasks.reduce(function (max, task) {
                return Math.max(max, task.id || 0);
            }, 0);

            const currentId = localStorage.getItem('currentId');
            if (currentId !== null) {
                this.currentId = Number(currentId);
            } else {
                this.currentId = maxStoredId;
            }

            if (!Number.isFinite(this.currentId) || this.currentId < 0) {
                this.currentId = 0;
            }
            // Nunca permitir que una tarea existente comparta id con una nueva.
            this.currentId = Math.max(this.currentId, maxStoredId);

            return loaded;
        } catch (e) {
            return false;
        }
    }

    // Convierte las tarjetas de ejemplo del HTML en tareas del manager
    seedFromStaticCards(cards) {
        cards.forEach((card) => {
            const nameEl = card.querySelector('.task-name');
            const descEl = card.querySelector('.task-desc');
            const dateEl = card.querySelector('.task-date');
            const statusEl = card.querySelector('.task-status');

            this.addTask(
                nameEl ? nameEl.textContent.trim() : 'Tarea',
                descEl ? descEl.textContent.trim() : '',
                dateEl ? dateEl.textContent.replace('📅', '').trim() : '',
                statusEl ? statusEl.value : 'PORHACER'
            );
        });
    }

    // HTML de cada tarjeta: done-button (Tarea 7) y delete-button (Tarea 6)
    createTaskHtml(id, name, description, dueDate, status) {
        const card = document.createElement('div');
        card.className = 'task-card card';
        card.dataset.taskId = id;
        card.setAttribute('role', 'listitem');

        const completed = isTaskDone({ status: status });
        const overdue = isTaskOverdue({ dueDate: dueDate, status: status });
        const checked = completed ? 'checked' : '';
        const checkboxLabel = completed ? 'Tarea completada' : 'Tarea pendiente';

        // La tarea completada se controla solo con el botón: se muestra, pero no se puede elegir en el select.
        const doneOption = completed
            ? '<option value="DONE" disabled selected>Completada</option>'
            : '';

        const safeName = escapeTaskHtml(name);
        const doneLabel = completed ? 'Reabrir' : 'Marcar como completada';
        const doneTitle = completed ? 'Reabrir tarea' : 'Marcar como completada';

        card.innerHTML = `
            <div class="task-card-header">
                <input type="checkbox" class="task-checkbox" ${checked} disabled aria-label="${checkboxLabel}">
                <span class="task-name ${completed ? 'completed' : ''}">${safeName}</span>
                <select class="task-status ${taskStatusClass(status)}" aria-label="Estado de ${safeName}" disabled aria-disabled="true" title="El estado se cambia desde Editar tarea">
                    ${doneOption}
                    <option value="Pendiente" ${status === 'Pendiente' ? 'selected' : ''}>Pendiente</option>
                    <option value="En progreso" ${status === 'En progreso' ? 'selected' : ''}>En progreso</option>
                    <option value="Importante" ${status === 'Importante' ? 'selected' : ''}>Importante</option>
                </select>
            </div>
            <p class="task-desc">${escapeTaskHtml(description)}</p>
            <div class="task-card-footer">
                <span>
                    <span class="task-date ${overdue ? 'overdue-date' : ''}">📅 ${escapeTaskHtml(dueDate)}</span>
                    ${overdue ? '<span class="overdue-badge" title="La fecha de entrega ya pasó">⚠️ Vencida</span>' : ''}
                </span>
                <div class="task-card-actions">
                    <button type="button" class="edit-button btn-secondary-win" title="Editar tarea" aria-label="Editar tarea: ${safeName}">Editar</button>
                    <button type="button" class="done-button btn btn-success" title="${doneTitle}" aria-pressed="${completed}">${doneLabel}</button>
                    <button type="button" class="delete-button delete-btn" title="Mover a la papelera" aria-label="Mover a la papelera: ${safeName}">Eliminar</button>
                </div>
            </div>
        `;

        if (completed) card.classList.add('task-completed');
        if (overdue) card.classList.add('task-overdue');

        return card;
    }

    // Dibuja la lista completa desde this.tasks
    render() {
        const taskList = document.querySelector('#taskList');
        if (!taskList) return;

        taskList.innerHTML = '';
        this.tasks.forEach((task) => {
            const card = this.createTaskHtml(
                task.id,
                task.name,
                task.description,
                task.dueDate || task.date || '',
                task.status
            );

            if (this.lastAddedId === task.id) {
                card.classList.add('task-enter');
                window.setTimeout(() => card.classList.remove('task-enter'), 400);
            }

            taskList.appendChild(card);
        });

        this.lastAddedId = null;
    }
}

// ============================================================
// Papelera de reciclaje (estilo Windows 98)
// Usa claves nuevas, sin renombrar las de TaskManager.
// ============================================================

const RECYCLE_BIN_KEY = 'taskFlowRecycleBin';
const RECYCLE_AUTO_KEY = 'taskFlowRecycleAutoDays';
const RECYCLE_DEFAULT_DAYS = 30;

class RecycleBin {
    constructor() {
        this.items = [];
        this.autoDays = RECYCLE_DEFAULT_DAYS;
    }

    load() {
        try {
            const raw = localStorage.getItem(RECYCLE_BIN_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            this.items = Array.isArray(parsed)
                ? parsed
                    .filter((item) => item && Number.isFinite(Number(item.id)))
                    .map((item) => Object.assign({}, item, {
                        id: Number(item.id),
                        // Si falta la fecha, se conserva el elemento en vez de borrarlo.
                        deletedAt: item.deletedAt || new Date().toISOString()
                    }))
                : [];
        } catch (e) {
            this.items = [];
        }

        try {
            const storedDays = localStorage.getItem(RECYCLE_AUTO_KEY);
            if (storedDays !== null) {
                const days = Number(storedDays);
                if (Number.isFinite(days) && days >= 0) this.autoDays = days;
            }
        } catch (e) {
            this.autoDays = RECYCLE_DEFAULT_DAYS;
        }

        return this.items.length;
    }

    save() {
        try {
            localStorage.setItem(RECYCLE_BIN_KEY, JSON.stringify(this.items));
        } catch (e) {
            console.warn('No se pudo guardar la papelera:', e);
        }
    }

    get count() {
        return this.items.length;
    }

    add(task) {
        if (!task) return null;
        const copy = Object.assign({}, task);
        copy.deletedAt = new Date().toISOString();
        this.items.unshift(copy);
        this.save();
        return copy;
    }

    find(binId) {
        return this.items.find((item) => String(item.id) === String(binId)) || null;
    }

    remove(binId) {
        this.items = this.items.filter((item) => String(item.id) !== String(binId));
        if (!this.items.length) {
            try {
                localStorage.removeItem(RECYCLE_BIN_KEY);
            } catch (e) {
                console.warn('No se pudo limpiar la papelera:', e);
            }
        } else {
            this.save();
        }
    }

    restore(binId, taskManager) {
        if (!taskManager) return null;
        const item = this.find(binId);
        if (!item) return null;

        const restored = Object.assign({}, item);
        delete restored.deletedAt;

        let numericId = Number(restored.id);
        if (!Number.isFinite(numericId) || numericId <= 0) {
            numericId = Number(taskManager.currentId) + 1;
            taskManager.currentId = numericId;
            restored.id = numericId;
        } else if (taskManager.getTaskById(numericId)) {
            // Evita colisiones si se creó una tarea nueva con el mismo id.
            numericId = Number(taskManager.currentId) + 1;
            taskManager.currentId = numericId;
            restored.id = numericId;
        } else if (numericId > Number(taskManager.currentId || 0)) {
            taskManager.currentId = numericId;
        }

        taskManager.tasks.push(restored);
        this.remove(binId);
        return restored;
    }

    empty() {
        const count = this.items.length;
        this.items = [];
        try {
            localStorage.removeItem(RECYCLE_BIN_KEY);
        } catch (e) {
            console.warn('No se pudo vaciar la papelera:', e);
        }
        return count;
    }

    // Auto-limpieza opcional. 0 desactiva la limpieza automática.
    autoClean() {
        const days = Number(this.autoDays);
        if (!(days > 0)) return 0;

        const cutoff = Date.now() - (days * 24 * 60 * 60 * 1000);
        const before = this.items.length;
        this.items = this.items.filter((item) => {
            const deletedAt = Date.parse(item.deletedAt);
            return Number.isNaN(deletedAt) || deletedAt >= cutoff;
        });

        const removed = before - this.items.length;
        if (removed > 0) {
            if (!this.items.length) {
                try {
                    localStorage.removeItem(RECYCLE_BIN_KEY);
                } catch (e) {
                    console.warn('No se pudo limpiar la papelera:', e);
                }
            } else {
                this.save();
            }
        }
        return removed;
    }

    setAutoDays(days) {
        const value = Number(days);
        this.autoDays = Number.isFinite(value) && value >= 0 ? value : RECYCLE_DEFAULT_DAYS;
        try {
            localStorage.setItem(RECYCLE_AUTO_KEY, String(this.autoDays));
        } catch (e) {
            // Sin persistencia disponible: se mantiene el valor en memoria.
        }
    }
}
