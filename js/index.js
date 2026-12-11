// index.js - Punto de entrada de TaskFlow
// Sprint 1 - Tarea 3: validación del formulario
// Sprint 2 - Tareas 4, 5 y 6: creación, estados y eliminación de tareas
// Sprint 3 - Tarea 7: actualización del estado a DONE (único control de "hecho")
// Integración de APIs y componentes Win98 (diálogos, toasts, papelera, alarmas y temporizador).

(function () {
    'use strict';

    // ============================================================
    // Componentes de interfaz Win98 (MessageBox, toasts, sonido,
    // notificaciones). Todo vive en este archivo a pedido del proyecto.
    // ============================================================

    const SOUND_KEY = 'taskFlowSoundMuted';
    const MSG_ICONS = {
        info: 'ℹ️',
        warning: '⚠️',
        error: '❌',
        question: '❓',
        success: '✅'
    };
    const TOAST_TITLES = {
        info: 'Aviso',
        warning: 'Atención',
        error: 'Error',
        success: 'Listo'
    };

    let dialogZIndex = 10000;
    let audioContext = null;

    function getFocusableElements(container) {
        return Array.from(container.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )).filter(function (element) {
            return element.offsetParent !== null;
        });
    }

    function trapFocus(event, container) {
        const focusable = getFocusableElements(container);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }

    function isSoundMuted() {
        try {
            return localStorage.getItem(SOUND_KEY) === '1';
        } catch (e) {
            return false;
        }
    }

    function setSoundMuted(muted) {
        try {
            localStorage.setItem(SOUND_KEY, muted ? '1' : '0');
        } catch (e) {
            // Sin localStorage: solo afecta a esta sesión.
        }
    }

    function playDing() {
        if (isSoundMuted()) return;
        try {
            const AudioCtor = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtor) return;

            if (!audioContext) audioContext = new AudioCtor();
            if (audioContext.state === 'suspended') audioContext.resume();

            const now = audioContext.currentTime;
            [880, 1174.66].forEach(function (frequency, index) {
                const start = now + (index * 0.12);
                const oscillator = audioContext.createOscillator();
                const gain = audioContext.createGain();

                oscillator.type = 'sine';
                oscillator.frequency.value = frequency;
                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.exponentialRampToValueAtTime(0.16, start + 0.012);
                gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);

                oscillator.connect(gain);
                gain.connect(audioContext.destination);
                oscillator.start(start);
                oscillator.stop(start + 0.3);
            });
        } catch (e) {
            // El navegador puede bloquear el audio; no se interrumpe la UI.
        }
    }

    // Tono de alarma tipo reloj digital: grupos de "bip bip bip".
    // Se usa en alarmas y al terminar el temporizador, no en avisos normales.
    function playAlarmTone() {
        if (isSoundMuted()) return;
        try {
            const AudioCtor = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtor) return;

            if (!audioContext) audioContext = new AudioCtor();
            if (audioContext.state === 'suspended') audioContext.resume();

            const now = audioContext.currentTime;
            const beepDuration = 0.14;
            const beepGap = 0.10;
            const groupGap = 0.45;
            const beepsPerGroup = 4;
            const groupLength = (beepDuration + beepGap) * beepsPerGroup + groupGap;

            for (let group = 0; group < 3; group++) {
                for (let index = 0; index < beepsPerGroup; index++) {
                    const start = now + group * groupLength + index * (beepDuration + beepGap);
                    const oscillator = audioContext.createOscillator();
                    const gain = audioContext.createGain();

                    oscillator.type = 'square';
                    oscillator.frequency.setValueAtTime(880, start);
                    gain.gain.setValueAtTime(0.0001, start);
                    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.008);
                    gain.gain.setValueAtTime(0.12, start + beepDuration - 0.02);
                    gain.gain.exponentialRampToValueAtTime(0.0001, start + beepDuration);

                    oscillator.connect(gain);
                    gain.connect(audioContext.destination);
                    oscillator.start(start);
                    oscillator.stop(start + beepDuration + 0.01);
                }
            }
        } catch (e) {
            // El navegador puede bloquear el audio; no se interrumpe la UI.
        }
    }

    function messageBox(options) {
        const config = Object.assign({
            title: 'TaskFlow',
            message: '',
            icon: 'info',
            buttons: null,
            defaultButton: null
        }, options || {});

        const buttons = Array.isArray(config.buttons) && config.buttons.length
            ? config.buttons
            : [{ id: 'ok', label: 'Aceptar', primary: true }];

        return new Promise(function (resolve) {
            const previousFocus = document.activeElement;
            const overlay = document.createElement('div');
            overlay.className = 'win-overlay win-dialog-overlay';
            overlay.style.zIndex = String(dialogZIndex++);

            const dialog = document.createElement('div');
            dialog.className = 'win-window win-dialog';
            dialog.setAttribute('role', 'dialog');
            dialog.setAttribute('aria-modal', 'true');

            const titleId = 'win-dialog-title-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
            const messageId = 'win-dialog-message-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
            dialog.setAttribute('aria-labelledby', titleId);
            dialog.setAttribute('aria-describedby', messageId);

            const titlebar = document.createElement('div');
            titlebar.className = 'win-titlebar';

            const title = document.createElement('span');
            title.id = titleId;
            title.textContent = config.title;

            const closeButton = document.createElement('button');
            closeButton.type = 'button';
            closeButton.className = 'win-titlebar-btn';
            closeButton.setAttribute('aria-label', 'Cerrar');
            closeButton.textContent = '✕';

            titlebar.appendChild(title);
            titlebar.appendChild(closeButton);

            const body = document.createElement('div');
            body.className = 'win-dialog-body';

            const icon = document.createElement('span');
            icon.className = 'win-dialog-icon';
            icon.setAttribute('aria-hidden', 'true');
            icon.textContent = MSG_ICONS[config.icon] || MSG_ICONS.info;

            const message = document.createElement('p');
            message.className = 'win-dialog-message';
            message.id = messageId;
            message.textContent = String(config.message || '');

            body.appendChild(icon);
            body.appendChild(message);

            const buttonRow = document.createElement('div');
            buttonRow.className = 'win-dialog-buttons';

            let defaultButton = null;
            buttons.forEach(function (buttonConfig) {
                const button = document.createElement('button');
                button.type = 'button';

                // Coherencia de colores: cancelar siempre rojo, aceptar/confirmar positivo verde.
                const label = String(buttonConfig.label || '').trim().toLowerCase();
                const isCancel = /^(cancelar|cancel|ahora no|no|cerrar)$/.test(label);
                const isDestructive = /eliminar|vaciar|borrar|quitar/.test(label);
                const isAccept = /^(aceptar|guardar|agregar|sí|si|ok|confirmar)$/.test(label) || (buttonConfig.primary && !isCancel && !isDestructive);
                const extraClass = buttonConfig.class ? buttonConfig.class : '';

                let toneClass = '';
                if (isCancel) {
                    toneClass = 'btn-cancel';
                } else if (isDestructive) {
                    toneClass = 'btn-danger-action';
                } else if (isAccept) {
                    toneClass = 'btn-accept';
                }

                button.className = 'win-dialog-btn'
                    + (isAccept ? ' primary' : '')
                    + (toneClass ? ' ' + toneClass : '')
                    + (extraClass ? ' ' + extraClass : '');
                button.textContent = buttonConfig.label;
                button.dataset.result = buttonConfig.id;
                if (
                    (config.defaultButton && buttonConfig.id === config.defaultButton) ||
                    (!defaultButton && buttonConfig.primary)
                ) {
                    defaultButton = button;
                }
                button.addEventListener('click', function () {
                    finish(buttonConfig.id);
                });
                buttonRow.appendChild(button);
            });

            if (!defaultButton) defaultButton = buttonRow.querySelector('button');

            dialog.appendChild(titlebar);
            dialog.appendChild(body);
            dialog.appendChild(buttonRow);
            overlay.appendChild(dialog);

            function finish(result) {
                overlay.remove();
                if (previousFocus && typeof previousFocus.focus === 'function') {
                    previousFocus.focus();
                }
                resolve(result);
            }

            closeButton.addEventListener('click', function () {
                finish('cancel');
            });

            overlay.addEventListener('keydown', function (event) {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    finish('cancel');
                    return;
                }
                if (event.key === 'Enter' && event.target.tagName !== 'BUTTON') {
                    event.preventDefault();
                    if (defaultButton) defaultButton.click();
                    return;
                }
                if (event.key === 'Tab') {
                    trapFocus(event, dialog);
                }
            });

            // Se mide y ancla antes de insertarlo para que aparezca ya sobre
            // el calendario, sin moverse desde el centro de la pantalla.
            overlay.style.display = 'flex';
            document.body.appendChild(overlay);
            positionWindowOverCalendar(overlay);
            overlay.style.display = '';
            if (defaultButton) defaultButton.focus();
        });
    }

    function winAlert(message, options) {
        const config = Object.assign({ icon: 'info', title: 'TaskFlow' }, options || {});
        return messageBox({
            title: config.title,
            message: message,
            icon: config.icon,
            buttons: [{ id: 'ok', label: config.okLabel || 'Aceptar', primary: true }]
        }).then(function () {
            return undefined;
        });
    }

    function winConfirm(message, options) {
        const config = Object.assign({ icon: 'question', title: 'TaskFlow' }, options || {});
        return messageBox({
            title: config.title,
            message: message,
            icon: config.icon,
            buttons: [
                { id: 'yes', label: config.okLabel || 'Sí', primary: true, class: config.yesClass },
                { id: 'no', label: config.cancelLabel || 'No', class: config.noClass }
            ],
            defaultButton: 'yes'
        }).then(function (result) {
            return result === 'yes';
        });
    }

    function winToast(message, type, title) {
        const kind = TOAST_TITLES[type] ? type : 'info';
        let container = document.getElementById('win98ToastContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'win98ToastContainer';
            container.setAttribute('aria-live', 'polite');
            container.setAttribute('aria-atomic', 'false');
            document.body.appendChild(container);
        }

        while (container.children.length >= 4) {
            container.removeChild(container.firstElementChild);
        }

        const toastEl = document.createElement('div');
        toastEl.className = 'win98-toast toast-' + kind;
        toastEl.setAttribute('role', kind === 'error' ? 'alert' : 'status');

        const titlebar = document.createElement('div');
        titlebar.className = 'win98-toast-titlebar';

        const titleText = document.createElement('span');
        titleText.textContent = (MSG_ICONS[kind] || MSG_ICONS.info) + ' ' + (title || TOAST_TITLES[kind]);

        const closeButton = document.createElement('button');
        closeButton.type = 'button';
        closeButton.className = 'win-titlebar-btn';
        closeButton.setAttribute('aria-label', 'Cerrar aviso');
        closeButton.textContent = '✕';

        titlebar.appendChild(titleText);
        titlebar.appendChild(closeButton);

        const body = document.createElement('p');
        body.className = 'win98-toast-body';
        body.textContent = String(message == null ? '' : message);

        toastEl.appendChild(titlebar);
        toastEl.appendChild(body);
        container.appendChild(toastEl);

        let removeTimer = null;
        function removeToast() {
            if (removeTimer) window.clearTimeout(removeTimer);
            toastEl.classList.remove('is-visible');
            toastEl.classList.add('is-leaving');
            window.setTimeout(function () {
                toastEl.remove();
            }, 220);
        }

        closeButton.addEventListener('click', removeToast);
        window.requestAnimationFrame(function () {
            toastEl.classList.add('is-visible');
        });

        removeTimer = window.setTimeout(removeToast, kind === 'error' ? 6500 : 4200);
        return toastEl;
    }

    async function ensureNotificationPermission() {
        if (!('Notification' in window)) {
            await winAlert('Tu navegador no admite notificaciones. Se usarán avisos dentro de la app.', {
                icon: 'warning',
                title: 'Notificaciones'
            });
            return 'unsupported';
        }

        if (Notification.permission === 'granted') return 'granted';

        if (Notification.permission === 'denied') {
            await winAlert('Las notificaciones están bloqueadas en este navegador. TaskFlow usará avisos dentro de la app. Puedes habilitarlas desde los ajustes del sitio.', {
                icon: 'warning',
                title: 'Notificaciones bloqueadas'
            });
            return 'denied';
        }

        const accepted = await winConfirm('¿Quieres que TaskFlow te avise de tareas próximas a vencer y de tus alarmas? Puedes cambiar esto cuando quieras.', {
            icon: 'question',
            title: 'Activar notificaciones',
            okLabel: 'Sí, activar',
            cancelLabel: 'Ahora no'
        });

        if (!accepted) return 'default';

        try {
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') {
                winToast('No se activaron las notificaciones. Seguirán apareciendo avisos dentro de la app.', 'info', 'Notificaciones');
            }
            return permission;
        } catch (e) {
            return 'default';
        }
    }

    function sendBrowserNotification(title, body, options) {
        if (!('Notification' in window) || Notification.permission !== 'granted') return false;
        try {
            const enabled = localStorage.getItem('taskFlowNotificationsEnabled');
            if (enabled === '0') return false;
        } catch (e) {
            // Sin persistencia: se asume activado.
        }

        const config = Object.assign({}, options || {});
        try {
            const notification = new Notification(title, {
                body: body,
                icon: config.icon || 'assets/logo.png',
                tag: config.tag || undefined
            });
            notification.onclick = function () {
                window.focus();
                notification.close();
            };
            return true;
        } catch (e) {
            return false;
        }
    }

    const Win98UI = {
        messageBox: messageBox,
        alert: winAlert,
        confirm: winConfirm,
        toast: winToast,
        playDing: playDing,
        isSoundMuted: isSoundMuted,
        setSoundMuted: setSoundMuted,
        ensureNotificationPermission: ensureNotificationPermission,
        sendBrowserNotification: sendBrowserNotification
    };

    // ============================================================
    // Constantes y estado general
    // ============================================================

    const EVENTS_KEY = 'taskFlowEvents';
    const EVENT_BIN_KEY = 'taskFlowEventBin';
    const ALARMS_KEY = 'taskFlowAlarms';
    const TIMER_KEY = 'taskFlowTimer';
    const NOTIFIED_KEY = 'taskFlowNotifiedTasks';
    const NOTIFY_ASKED_KEY = 'taskFlowNotifyPermissionAsked';
    const DAY_MS = 24 * 60 * 60 * 1000;

    const taskManager = new TaskManager();
    const recycleBin = new RecycleBin();

    let calendar = null;
    let weatherErrorShown = false;
    let timerExpiredOnLoad = false;
    let editingTaskId = null;

    const alarms = [];
    const timerState = {
        running: false,
        endAt: null,
        remaining: 0,
        duration: 0
    };

    const taskNameInput = document.querySelector('#taskName');
    const taskDescInput = document.querySelector('#taskDesc');
    const taskStatusInput = document.querySelector('#taskStatus');
    const taskDateInput = document.querySelector('#taskDate');
    const taskList = document.querySelector('#taskList');
    const formAlert = document.querySelector('#formAlert');
    const newTaskCollapse = document.querySelector('#newTaskForm');
    const newTaskToggleBtn = document.querySelector('.new-task-btn');
    const addTaskBtn = document.querySelector('#addTaskBtn');
    const cancelTaskBtn = document.querySelector('#cancelTaskBtn');

    const recycleBinBtn = document.querySelector('#recycleBinBtn');
    const recycleBadge = document.querySelector('#recycleBadge');
    const recycleBinOverlay = document.querySelector('#recycleBinOverlay');
    const recycleList = document.querySelector('#recycleList');
    const recycleCount = document.querySelector('#recycleCount');
    const recycleSelectAllBtn = document.querySelector('#recycleSelectAllBtn');
    const recycleRestoreBtn = document.querySelector('#recycleRestoreBtn');
    const recyclePurgeBtn = document.querySelector('#recyclePurgeBtn');
    const recycleEmptyBtn = document.querySelector('#recycleEmptyBtn');
    const recycleAutoDays = document.querySelector('#recycleAutoDays');

    const eventOverlay = document.querySelector('#eventOverlay');
    const eventForm = document.querySelector('#eventForm');
    const eventNameInput = document.querySelector('#eventName');
    const eventDateInput = document.querySelector('#eventDate');
    const eventTimeInput = document.querySelector('#eventTime');

    const alarmsOverlay = document.querySelector('#alarmsOverlay');
    const alarmForm = document.querySelector('#alarmForm');
    const alarmLabelInput = document.querySelector('#alarmLabel');
    const alarmDateInput = document.querySelector('#alarmDate');
    const alarmTimeInput = document.querySelector('#alarmTime');
    const alarmList = document.querySelector('#alarmList');

    const timerOverlay = document.querySelector('#timerOverlay');
    const timerDisplay = document.querySelector('#timerDisplay');
    const timerMinutesInput = document.querySelector('#timerMinutes');
    const timerStartBtn = document.querySelector('#timerStartBtn');
    const timerPauseBtn = document.querySelector('#timerPauseBtn');
    const timerResetBtn = document.querySelector('#timerResetBtn');

    const notifyBtn = document.querySelector('#notifyBtn');
    const soundToggleBtn = document.querySelector('#soundToggleBtn');
    const settingsBtn = document.querySelector('#settingsBtn');
    const recycleSelectedIds = new Set();

    // ============================================================
    // Utilidades de fecha
    // ============================================================

    function diffFromToday(dateValue) {
        const parsed = parseLocalDateISO(dateValue);
        if (!parsed) return null;
        const today = parseLocalDateISO(localDateISO());
        return Math.round((parsed.getTime() - today.getTime()) / DAY_MS);
    }

    function formatDeletedAt(value) {
        const parsed = new Date(value);
        if (Number.isNaN(parsed.getTime())) return 'Fecha desconocida';
        return parsed.toLocaleString('es-CO', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    function formatTimer(totalMs) {
        const totalSeconds = Math.max(0, Math.ceil(totalMs / 1000));
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        const pad = function (value) {
            return String(value).padStart(2, '0');
        };
        return hours > 0
            ? `${hours}:${pad(minutes)}:${pad(seconds)}`
            : `${pad(minutes)}:${pad(seconds)}`;
    }

    // ============================================================
    // Ventanas Win98 reutilizables
    // ============================================================

    const returnFocusMap = new WeakMap();

    // Coloca el modal encima de la zona del calendario en lugar del centro
    // de la pantalla. Se recalcula al abrir y al redimensionar la ventana.
    function positionWindowOverCalendar(overlay) {
        if (!overlay) return;
        const dialog = overlay.querySelector('.win-window');
        const calendarPanel = document.querySelector('.calendar-panel');
        if (!dialog || !calendarPanel) return;

        const calRect = calendarPanel.getBoundingClientRect();
        const viewportCenterX = window.innerWidth / 2;
        const viewportCenterY = window.innerHeight / 2;

        const offsetX = calRect.left + calRect.width / 2 - viewportCenterX;
        const offsetY = calRect.top + calRect.height / 2 - viewportCenterY;

        // El modal se ancla con position absolute a la posición final del
        // calendario, así aparece ahí desde el primer frame (sin desplazarse).
        const maxX = Math.max(0, window.innerWidth - dialog.offsetWidth) / 2 - 8;
        const maxY = Math.max(0, window.innerHeight - dialog.offsetHeight) / 2 - 8;
        const safeX = Math.max(-maxX, Math.min(maxX, offsetX));
        const safeY = Math.max(-maxY, Math.min(maxY, offsetY));

        dialog.style.transform = 'none';
        dialog.style.position = 'absolute';
        dialog.style.left = `calc(50% + ${safeX}px)`;
        dialog.style.top = `calc(50% + ${safeY}px)`;
        dialog.style.marginLeft = `-${dialog.offsetWidth / 2}px`;
        dialog.style.marginTop = `-${dialog.offsetHeight / 2}px`;
    }

    function openWindow(overlay, focusSelector) {
        if (!overlay) return;
        returnFocusMap.set(overlay, document.activeElement);
        // Posicionar antes de mostrar evita que se vea el salto desde el centro.
        overlay.hidden = false;
        positionWindowOverCalendar(overlay);

        const target = focusSelector
            ? overlay.querySelector(focusSelector)
            : overlay.querySelector('button, input, select, textarea, a[href]');
        if (target) {
            window.setTimeout(function () {
                target.focus();
            }, 0);
        }
    }

    function closeWindow(overlay) {
        if (!overlay) return;
        overlay.hidden = true;
        const previous = returnFocusMap.get(overlay);
        if (previous && typeof previous.focus === 'function') {
            previous.focus();
        }
    }

    function wireWindow(overlay) {
        if (!overlay || overlay.dataset.wired === '1') return;
        overlay.dataset.wired = '1';

        overlay.addEventListener('click', function (event) {
            if (event.target === overlay) closeWindow(overlay);
        });

        overlay.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') {
                event.preventDefault();
                closeWindow(overlay);
            } else if (event.key === 'Tab') {
                const dialog = overlay.querySelector('.win-window');
                if (dialog) trapFocus(event, dialog);
            }
        });

        overlay.querySelectorAll('[data-close-window]').forEach(function (button) {
            button.addEventListener('click', function () {
                closeWindow(overlay);
            });
        });
    }

    // ============================================================
    // Reloj, alarmas y temporizador
    // ============================================================

    function initClock() {
        const el = document.getElementById('clockDisplay');
        if (!el) return;

        const tick = function () {
            el.textContent = new Date().toLocaleTimeString('es-CO', { hour12: false });
            checkAlarms();
            updateTimer();
        };

        tick();
        window.setInterval(tick, 1000);
    }

    function loadAlarms() {
        alarms.length = 0;
        try {
            const parsed = JSON.parse(localStorage.getItem(ALARMS_KEY) || '[]');
            if (!Array.isArray(parsed)) return;
            parsed.forEach(function (alarm) {
                if (!alarm || !alarm.date || !alarm.time) return;
                alarms.push({
                    id: String(alarm.id || ('alarm-' + Date.now() + Math.random())),
                    label: String(alarm.label || 'Alarma'),
                    date: String(alarm.date),
                    time: String(alarm.time),
                    enabled: alarm.enabled !== false,
                    lastFired: String(alarm.lastFired || '')
                });
            });
        } catch (e) {
            alarms.length = 0;
        }
    }

    function saveAlarms() {
        try {
            localStorage.setItem(ALARMS_KEY, JSON.stringify(alarms));
        } catch (e) {
            console.warn('No se pudieron guardar las alarmas:', e);
        }
    }

    function alarmDateTime(alarm) {
        const date = parseLocalDateISO(alarm.date);
        const timeMatch = /^(\d{2}):(\d{2})$/.exec(alarm.time);
        if (!date || !timeMatch) return null;
        return new Date(
            date.getFullYear(),
            date.getMonth(),
            date.getDate(),
            Number(timeMatch[1]),
            Number(timeMatch[2]),
            0,
            0
        );
    }

    function renderAlarms() {
        if (!alarmList) return;
        alarmList.innerHTML = '';

        if (!alarms.length) {
            const empty = document.createElement('li');
            empty.className = 'alarm-empty';
            empty.textContent = 'No hay alarmas programadas.';
            alarmList.appendChild(empty);
            return;
        }

        alarms.slice().sort(function (a, b) {
            return (a.date + a.time).localeCompare(b.date + b.time);
        }).forEach(function (alarm) {
            const item = document.createElement('li');
            item.className = 'alarm-item';

            const info = document.createElement('div');
            info.className = 'alarm-info';

            const label = document.createElement('strong');
            label.textContent = alarm.label;

            const meta = document.createElement('span');
            meta.className = 'alarm-meta';
            meta.textContent = `${alarm.date} ${alarm.time}${alarm.enabled ? '' : ' · Sonó'}`;

            info.appendChild(label);
            info.appendChild(meta);

            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'alarm-delete';
            remove.textContent = 'Eliminar';
            remove.setAttribute('aria-label', `Eliminar alarma ${alarm.label}`);
            remove.addEventListener('click', function () {
                Win98UI.confirm(`¿Eliminar la alarma "${alarm.label}"?`, {
                    title: 'Eliminar alarma',
                    icon: 'question'
                }).then(function (confirmed) {
                    if (!confirmed) return;
                    const index = alarms.findIndex(function (entry) {
                        return entry.id === alarm.id;
                    });
                    if (index >= 0) {
                        alarms.splice(index, 1);
                        saveAlarms();
                        renderAlarms();
                        Win98UI.toast('Alarma eliminada.', 'info', 'Alarmas');
                    }
                });
            });

            item.appendChild(info);
            item.appendChild(remove);
            alarmList.appendChild(item);
        });
    }

    function fireAlarm(alarm) {
        const when = alarmDateTime(alarm);
        const timeText = when
            ? when.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false })
            : alarm.time;

        playAlarmTone();
        Win98UI.alert(`Alarma: ${alarm.label}\nHora: ${timeText}`, {
            title: '⏰ Alarma',
            icon: 'warning'
        });
        Win98UI.toast(`Alarma: ${alarm.label} (${timeText})`, 'warning', 'Alarma');
        sendBrowserNotification('⏰ Alarma de TaskFlow', `${alarm.label} — ${timeText}`, {
            tag: 'alarm-' + alarm.id
        });
    }

    function checkAlarms() {
        if (!alarms.length) return;
        const now = new Date();
        let changed = false;

        alarms.forEach(function (alarm) {
            if (!alarm.enabled) return;
            const when = alarmDateTime(alarm);
            if (!when || when.getTime() > now.getTime()) return;

            const fireKey = alarm.date + 'T' + alarm.time;
            if (alarm.lastFired === fireKey) return;

            const lateness = now.getTime() - when.getTime();
            alarm.lastFired = fireKey;
            alarm.enabled = false;
            changed = true;

            // Si la app estuvo cerrada demasiado tiempo, no alarmar con días de retraso.
            if (lateness <= 5 * 60 * 1000) {
                fireAlarm(alarm);
            }
        });

        if (changed) {
            saveAlarms();
            renderAlarms();
        }
    }

    function loadTimerState() {
        try {
            const parsed = JSON.parse(localStorage.getItem(TIMER_KEY) || 'null');
            if (!parsed) return;
            timerState.running = Boolean(parsed.running);
            timerState.endAt = Number(parsed.endAt) || null;
            timerState.remaining = Math.max(0, Number(parsed.remaining) || 0);
            timerState.duration = Math.max(0, Number(parsed.duration) || 0);

            if (timerState.running && !timerState.endAt) {
                timerState.running = false;
            }

            if (timerState.running && timerState.endAt) {
                if (timerState.endAt <= Date.now()) {
                    timerState.running = false;
                    timerState.endAt = null;
                    timerState.remaining = 0;
                    timerState.duration = 0;
                    localStorage.removeItem(TIMER_KEY);
                    timerExpiredOnLoad = true;
                } else {
                    timerState.remaining = timerState.endAt - Date.now();
                }
            }
        } catch (e) {
            timerState.running = false;
            timerState.endAt = null;
            timerState.remaining = 0;
            timerState.duration = 0;
        }
    }

    function saveTimerState() {
        try {
            const hasState = timerState.running || timerState.remaining > 0;
            if (!hasState) {
                localStorage.removeItem(TIMER_KEY);
                return;
            }
            localStorage.setItem(TIMER_KEY, JSON.stringify({
                running: timerState.running,
                endAt: timerState.endAt,
                remaining: timerState.remaining,
                duration: timerState.duration
            }));
        } catch (e) {
            console.warn('No se pudo guardar el temporizador:', e);
        }
    }

    function updateTimerDisplay() {
        if (!timerDisplay) return;
        const remaining = timerState.running && timerState.endAt
            ? Math.max(0, timerState.endAt - Date.now())
            : timerState.remaining;
        timerDisplay.textContent = formatTimer(remaining);
    }

    function updateTimerControls() {
        if (!timerStartBtn || !timerPauseBtn || !timerResetBtn) return;
        timerStartBtn.disabled = timerState.running;
        timerPauseBtn.disabled = !timerState.running;
        timerResetBtn.disabled = !timerState.running && !(timerState.remaining > 0);
    }

    function finishTimer() {
        if (!timerState.running) return;
        timerState.running = false;
        timerState.endAt = null;
        timerState.remaining = 0;
        timerState.duration = 0;
        saveTimerState();
        updateTimerDisplay();
        updateTimerControls();

        playAlarmTone();
        Win98UI.alert('El temporizador terminó.', {
            title: '⏱️ Temporizador',
            icon: 'warning'
        });
        Win98UI.toast('El temporizador terminó.', 'warning', 'Temporizador');
        sendBrowserNotification('⏱️ Temporizador de TaskFlow', 'El tiempo terminó.', {
            tag: 'taskflow-timer'
        });
    }

    function updateTimer() {
        if (!timerState.running) return;
        const remaining = timerState.endAt - Date.now();
        if (remaining <= 0) {
            finishTimer();
            return;
        }
        timerState.remaining = remaining;
        updateTimerDisplay();
    }

    function startTimer() {
        const minutes = Number(timerMinutesInput ? timerMinutesInput.value : 0);
        if (!Number.isFinite(minutes) || minutes < 1 || minutes > 180) {
            Win98UI.alert('Escribe una duración entre 1 y 180 minutos.', {
                title: 'Temporizador',
                icon: 'error'
            });
            if (timerMinutesInput) timerMinutesInput.focus();
            return;
        }

        const duration = Math.round(minutes) * 60 * 1000;

        // Si estaba pausado y no cambió la duración, continúa donde quedó.
        if (!timerState.running && timerState.remaining > 0 && timerState.duration === duration) {
            timerState.running = true;
            timerState.endAt = Date.now() + timerState.remaining;
            saveTimerState();
            updateTimerDisplay();
            updateTimerControls();
            Win98UI.toast('Temporizador reanudado.', 'success', 'Temporizador');
            return;
        }

        timerState.running = true;
        timerState.endAt = Date.now() + duration;
        timerState.remaining = duration;
        timerState.duration = duration;
        saveTimerState();
        updateTimerDisplay();
        updateTimerControls();
        Win98UI.toast(`Temporizador iniciado: ${Math.round(minutes)} min.`, 'success', 'Temporizador');
    }

    function pauseTimer() {
        if (!timerState.running) return;
        timerState.remaining = Math.max(0, timerState.endAt - Date.now());
        timerState.running = false;
        timerState.endAt = null;
        saveTimerState();
        updateTimerDisplay();
        updateTimerControls();
        Win98UI.toast('Temporizador pausado.', 'info', 'Temporizador');
    }

    function resetTimer() {
        timerState.running = false;
        timerState.endAt = null;
        timerState.remaining = 0;
        timerState.duration = 0;
        saveTimerState();
        updateTimerDisplay();
        updateTimerControls();
        Win98UI.toast('Temporizador reiniciado.', 'info', 'Temporizador');
    }

    // ============================================================
    // Notificaciones de tareas y permisos
    // ============================================================

    function updateNotifyButton(permission) {
        if (!notifyBtn) return;
        const supported = 'Notification' in window;
        const granted = supported && permission === 'granted';
        notifyBtn.textContent = granted ? '🔔' : '🔕';
        notifyBtn.setAttribute('aria-pressed', String(granted));
        notifyBtn.title = !supported
            ? 'Notificaciones no disponibles'
            : (granted ? 'Notificaciones activadas' : 'Configurar notificaciones');
    }

    function getNotifiedMap() {
        try {
            const parsed = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '{}');
            return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        } catch (e) {
            return {};
        }
    }

    function checkDueTasks() {
        if (!taskManager.tasks.length) {
            try {
                localStorage.removeItem(NOTIFIED_KEY);
            } catch (e) {
                // Sin persistencia: no hay nada que limpiar.
            }
            return;
        }

        const already = getNotifiedMap();
        const stillValid = {};
        const newAlerts = [];

        taskManager.tasks.forEach(function (task) {
            const dueDate = task.dueDate || task.date;
            if (isTaskDone(task) || !dueDate) return;
            const diff = diffFromToday(dueDate);
            if (diff !== 0 && diff !== 1) return;

            const key = `${task.id}|${dueDate}|${diff}`;
            if (already[key]) {
                stillValid[key] = already[key];
            } else {
                stillValid[key] = Date.now();
                newAlerts.push({ task: task, dueDate: dueDate, diff: diff, key: key });
            }
        });

        try {
            localStorage.setItem(NOTIFIED_KEY, JSON.stringify(stillValid));
        } catch (e) {
            // Sin persistencia: pueden repetirse avisos en la próxima carga.
        }

        newAlerts.forEach(function (alert) {
            const title = alert.diff === 0 ? 'Tarea para hoy' : 'Tarea para mañana';
            const body = `${alert.task.name} — vence ${alert.diff === 0 ? 'hoy' : 'mañana'} (${alert.dueDate})`;
            const sent = sendBrowserNotification(title, body, { tag: alert.key });

            if (!sent || document.visibilityState === 'visible') {
                Win98UI.toast(body, alert.diff === 0 ? 'warning' : 'info', title);
            }
        });
    }

    async function configureNotifications() {
        const supported = 'Notification' in window;

        // Si el navegador no soporta notificaciones, avisar y salir.
        if (!supported) {
            await winAlert('Tu navegador no admite notificaciones. Se usarán avisos dentro de la app.', {
                icon: 'warning',
                title: 'Notificaciones'
            });
            return;
        }

        // Leer el estado guardado localmente (toggle manual del usuario).
        let enabled = true;
        try {
            const val = localStorage.getItem('taskFlowNotificationsEnabled');
            enabled = val !== '0'; // por defecto está activado si no hay valor guardado
        } catch (e) {
            // Sin persistencia: se asume activado.
        }

        // Si están activadas, desactivarlas.
        if (enabled) {
            try {
                localStorage.setItem('taskFlowNotificationsEnabled', '0');
            } catch (e) {
                // Sin persistencia.
            }
            updateNotifyButton('denied');
            Win98UI.toast('Notificaciones desactivadas.', 'info', 'Notificaciones');
            return;
        }

        // Si están desactivadas, intentar activarlas.
        if (Notification.permission === 'denied') {
            await winAlert('Las notificaciones están bloqueadas en este navegador. TaskFlow usará avisos dentro de la app. Puedes habilitarlas desde los ajustes del sitio.', {
                icon: 'warning',
                title: 'Notificaciones bloqueadas'
            });
            updateNotifyButton('denied');
            return;
        }

        // Pedir permiso para activar.
        try {
            localStorage.setItem(NOTIFY_ASKED_KEY, '1');
        } catch (e) {
            // Sin persistencia: se preguntará de nuevo en otra sesión.
        }

        const accepted = await winConfirm('¿Quieres que TaskFlow te avise de tareas próximas a vencer y de tus alarmas? Puedes cambiar esto cuando quieras.', {
            icon: 'question',
            title: 'Activar notificaciones',
            okLabel: 'Sí, activar',
            cancelLabel: 'Ahora no',
            yesClass: 'btn-activate',
            noClass: 'btn-cancel'
        });

        if (!accepted) {
            updateNotifyButton('default');
            return;
        }

        try {
            const permission = await Notification.requestPermission();
            updateNotifyButton(permission);

            if (permission === 'granted') {
                try {
                    localStorage.setItem('taskFlowNotificationsEnabled', '1');
                } catch (e) {
                    // Sin persistencia.
                }
                Win98UI.toast('Notificaciones del navegador activadas.', 'success', 'Notificaciones');
                checkDueTasks();
            } else {
                Win98UI.toast('No se activaron las notificaciones. Seguirán apareciendo avisos dentro de la app.', 'info', 'Notificaciones');
            }
        } catch (e) {
            updateNotifyButton('default');
        }
    }

    function maybeAskNotifications() {
        if (!('Notification' in window)) {
            updateNotifyButton('unsupported');
            return;
        }

        updateNotifyButton(Notification.permission);
        if (Notification.permission !== 'default') return;

        let alreadyAsked = false;
        try {
            alreadyAsked = localStorage.getItem(NOTIFY_ASKED_KEY) === '1';
        } catch (e) {
            alreadyAsked = false;
        }
        if (alreadyAsked) return;

        let attempts = 0;
        function askWhenNoDialogIsOpen() {
            attempts++;
            if (attempts > 20) return;

            if (Notification.permission !== 'default') {
                updateNotifyButton(Notification.permission);
                return;
            }

            // No interrumpir un diálogo abierto (error, clima, papelera, etc.).
            if (document.hidden || document.querySelector('.win-overlay:not([hidden])')) {
                window.setTimeout(askWhenNoDialogIsOpen, 3000);
                return;
            }

            configureNotifications();
        }

        window.setTimeout(askWhenNoDialogIsOpen, 2500);
    }

    // ============================================================
    // Clima (Open-Meteo)
    // ============================================================

    const WEATHER_CODES = {
        0: '☀️', 1: '🌤️', 2: '⛅', 3: '☁️', 45: '🌫️', 48: '🌫️',
        51: '🌦️', 53: '🌦️', 55: '🌧️', 61: '🌧️', 63: '🌧️', 65: '🌧️',
        71: '🌨️', 73: '🌨️', 75: '🌨️', 80: '🌦️', 81: '🌧️', 82: '🌧️',
        95: '⛈️', 96: '⛈️', 99: '⛈️'
    };

    function initWeatherProgress() {
        const bar = document.getElementById('weatherProgressBar');
        if (!bar || bar.children.length) return;
        for (let index = 0; index < 18; index++) {
            const block = document.createElement('span');
            block.className = 'win-progress-block';
            bar.appendChild(block);
        }
    }

    function setWeatherLoading(loading) {
        const progress = document.getElementById('weatherProgress');
        if (!progress) return;
        progress.hidden = !loading;
        progress.setAttribute('aria-valuenow', loading ? '0' : '100');
    }

    async function loadWeather(lat, lon) {
        const tempEl = document.getElementById('weatherTemp');
        const iconEl = document.getElementById('weatherIcon');
        const locationEl = document.getElementById('weatherLocation');
        const controller = new AbortController();
        const timeoutId = window.setTimeout(function () {
            controller.abort();
        }, 8000);

        setWeatherLoading(true);

        try {
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`;
            const response = await fetch(url, { signal: controller.signal });
            if (!response.ok) throw new Error('HTTP ' + response.status);

            const data = await response.json();
            const current = data && data.current;
            if (!current || typeof current.temperature_2m !== 'number') {
                throw new Error('Respuesta del clima inválida');
            }

            if (tempEl) tempEl.textContent = `${Math.round(current.temperature_2m)}°C`;
            if (iconEl) iconEl.textContent = WEATHER_CODES[current.weather_code] || '🌡️';
            if (locationEl) locationEl.textContent = 'Ubicación actual';
        } catch (error) {
            if (tempEl) tempEl.textContent = '--°C';
            if (iconEl) iconEl.textContent = '🌡️';
            if (locationEl) locationEl.textContent = 'Sin conexión';

            if (!weatherErrorShown) {
                weatherErrorShown = true;
                Win98UI.alert('No se pudo cargar el clima. Revisa tu conexión a internet.', {
                    title: 'Clima',
                    icon: 'error'
                });
            }
        } finally {
            window.clearTimeout(timeoutId);
            setWeatherLoading(false);
        }
    }

    function initWeather() {
        function loadFallbackWeather() {
            const locationEl = document.getElementById('weatherLocation');
            if (locationEl) locationEl.textContent = 'Cargando clima de Bogotá…';
            loadWeather(4.711, -74.0721);
        }

        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                function (position) {
                    loadWeather(position.coords.latitude, position.coords.longitude);
                },
                loadFallbackWeather,
                { timeout: 8000, maximumAge: 10 * 60 * 1000 }
            );
        } else {
            loadFallbackWeather();
        }
    }

    // ============================================================
    // Frase del día
    // ============================================================

    const SPANISH_QUOTES = [
        { text: 'El único modo de hacer un gran trabajo es amar lo que haces.', author: 'Steve Jobs' },
        { text: 'La vida es lo que pasa mientras estás ocupado haciendo otros planes.', author: 'John Lennon' },
        { text: 'No cuentes los días, haz que los días cuenten.', author: 'Muhammad Ali' },
        { text: 'El éxito es la suma de pequeños esfuerzos repetidos día tras día.', author: 'Robert Collier' },
        { text: 'Cree en ti mismo y todo será posible.', author: 'Anónimo' },
        { text: 'La disciplina es el puente entre metas y logros.', author: 'Jim Rohn' },
        { text: 'No hay caminos fáciles, solo pasos firmes.', author: 'Anónimo' },
        { text: 'La constancia vence lo que la dicha no alcanza.', author: 'Refrán' }
    ];

    function loadQuote() {
        try {
            const now = new Date();
            const start = new Date(now.getFullYear(), 0, 0);
            const day = Math.floor((now - start) / DAY_MS);
            const quote = SPANISH_QUOTES[day % SPANISH_QUOTES.length];

            const quoteEl = document.getElementById('dailyQuote');
            const authorEl = document.getElementById('quoteAuthor');

            if (quoteEl) quoteEl.textContent = `“${quote.text}”`;
            if (authorEl) authorEl.textContent = `- ${quote.author}`;
        } catch (e) {
            // La frase es decorativa: no debe romper la app.
        }
    }

    // ============================================================
    // Calendario (FullCalendar + localStorage)
    // ============================================================

    function getEvents() {
        try {
            const parsed = JSON.parse(localStorage.getItem(EVENTS_KEY) || '[]');
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            return [];
        }
    }

    function saveEvents(events) {
        try {
            localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
        } catch (error) {
            console.warn('No se pudieron guardar los eventos:', error);
        }
    }

    function initCalendar() {
        const el = document.getElementById('calendar');
        if (!el) return;

        if (!window.FullCalendar) {
            Win98UI.toast('No se pudo cargar FullCalendar. Revisa tu conexión.', 'error', 'Calendario');
            return;
        }

        calendar = new window.FullCalendar.Calendar(el, {
            initialView: 'dayGridMonth',
            locale: 'es',
            height: window.matchMedia('(min-width: 769px)').matches ? '100%' : 'auto',
            expandRows: true,
            fixedWeekCount: false,
            dayMaxEvents: 3,
            // El calendario es solo lectura: crear y eliminar eventos se hace
            // únicamente desde los botones ("Agregar evento" / "Eliminar evento").
            selectable: false,
            editable: false,
            eventStartEditable: false,
            eventDurationEditable: false,
            eventClick: function (info) {
                info.jsEvent.preventDefault();
            },
            headerToolbar: {
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth,timeGridWeek'
            },
            events: getEvents()
        });

        calendar.render();

        // En escritorio el calendario ocupa la altura restante para que el mes
        // completo quede visible sin desplazar el panel de widgets.
        const desktopQuery = window.matchMedia('(min-width: 769px)');
        const syncCalendarHeight = function () {
            if (!calendar) return;
            try {
                calendar.setOption('height', desktopQuery.matches ? '100%' : 'auto');
                calendar.updateSize();
            } catch (e) {
                // Si el calendario aún no está listo, se queda con su altura actual.
            }
        };
        if (desktopQuery.addEventListener) {
            desktopQuery.addEventListener('change', syncCalendarHeight);
        } else if (desktopQuery.addListener) {
            desktopQuery.addListener(syncCalendarHeight);
        }
    }

    function refreshEventMin() {
        if (eventDateInput) eventDateInput.min = localDateISO();
        if (alarmDateInput) alarmDateInput.min = localDateISO();
    }

    function openEventWindow() {
        refreshEventMin();
        if (eventForm) eventForm.reset();
        if (eventDateInput) eventDateInput.value = localDateISO();
        openWindow(eventOverlay, '#eventName');
    }

    function saveEventFromForm() {
        if (!eventNameInput || !eventDateInput) return;

        const title = eventNameInput.value.trim();
        const date = eventDateInput.value;
        const time = eventTimeInput ? eventTimeInput.value : '';

        if (!title || !date) {
            Win98UI.alert('El título y la fecha del evento son obligatorios.', {
                title: 'Evento inválido',
                icon: 'error'
            });
            return;
        }

        const parsedDate = parseLocalDateISO(date);
        if (!parsedDate) {
            Win98UI.alert('La fecha del evento no es válida.', {
                title: 'Evento inválido',
                icon: 'error'
            });
            return;
        }

        if (date < localDateISO()) {
            Win98UI.alert('La fecha del evento no puede ser anterior a hoy.', {
                title: 'Fecha inválida',
                icon: 'error'
            });
            eventDateInput.focus();
            return;
        }

        if (time) {
            const timeMatch = /^(\d{2}):(\d{2})$/.exec(time);
            if (!timeMatch) {
                Win98UI.alert('La hora del evento no es válida.', {
                    title: 'Evento inválido',
                    icon: 'error'
                });
                return;
            }

            const when = new Date(
                parsedDate.getFullYear(),
                parsedDate.getMonth(),
                parsedDate.getDate(),
                Number(timeMatch[1]),
                Number(timeMatch[2]),
                0,
                0
            );
            if (when.getTime() <= Date.now()) {
                Win98UI.alert('La fecha y hora del evento ya pasaron.', {
                    title: 'Fecha inválida',
                    icon: 'error'
                });
                return;
            }
        }

        const start = time ? `${date}T${time}` : date;
        const event = {
            id: String(Date.now()),
            title: title,
            start: start,
            allDay: !time
        };
        const events = getEvents();
        events.push(event);
        saveEvents(events);

        if (calendar) calendar.addEvent(event);
        closeWindow(eventOverlay);
        Win98UI.toast(`Evento "${title}" agregado.`, 'success', 'Calendario');
    }

    function showUpcoming() {
        if (!calendar) {
            Win98UI.alert('El calendario no está disponible en este momento.', {
                title: 'Calendario',
                icon: 'warning'
            });
            return;
        }

        const today = localDateISO();
        const events = getEvents()
            .filter(function (event) {
                const start = String(event.start || '').slice(0, 10);
                return start && start >= today;
            })
            .sort(function (a, b) {
                return String(a.start).localeCompare(String(b.start));
            })
            .slice(0, 5);

        if (!events.length) {
            Win98UI.alert('No hay eventos próximos.', { title: 'Eventos próximos', icon: 'info' });
            return;
        }

        const lines = events.map(function (event) {
            const start = String(event.start || '');
            return `${start.replace('T', ' ')} — ${event.title}`;
        });

        Win98UI.messageBox({
            title: 'Eventos próximos',
            icon: 'info',
            message: lines.join('\n'),
            buttons: [{ id: 'ok', label: 'Aceptar', primary: true }]
        });
    }

    // ============================================================
    // Formulario de tareas
    // ============================================================

    function validFormFieldInput(data) {
        if (!data) {
            data = {
                name: taskNameInput ? taskNameInput.value : '',
                description: taskDescInput ? taskDescInput.value : '',
                status: taskStatusInput ? taskStatusInput.value : '',
                date: taskDateInput ? taskDateInput.value : ''
            };
        }

        const name = String(data.name || data.taskName || '').trim();
        const description = String(data.description || data.taskDesc || data.taskDescription || '').trim();
        const status = String(data.status || data.taskStatus || '').trim();
        const date = String(data.date || data.taskDate || '').trim();

        if (name === '' || description === '' || status === '') return false;
        return Boolean(parseLocalDateISO(date));
    }

    function refreshTaskDateMin() {
        if (taskDateInput) taskDateInput.min = localDateISO();
        refreshEventMin();
    }

    function showFormAlert(message) {
        if (!formAlert) return;
        formAlert.textContent = message;
        formAlert.classList.remove('d-none');
    }

    function hideFormAlert() {
        if (!formAlert) return;
        formAlert.classList.add('d-none');
        formAlert.textContent = 'Por favor completa todos los campos requeridos.';
    }

    function setTaskFormMode(taskId) {
        editingTaskId = Number.isFinite(Number(taskId)) ? Number(taskId) : null;
        if (addTaskBtn) addTaskBtn.textContent = editingTaskId ? 'Guardar cambios' : 'Agregar';
        if (newTaskToggleBtn) {
            const label = newTaskToggleBtn.querySelector('span:first-child');
            if (label) label.textContent = editingTaskId ? 'Editar tarea' : 'Nueva tarea';
        }
    }

    function syncTaskStatusOption(task) {
        if (!taskStatusInput) return;
        let doneOption = taskStatusInput.querySelector('option[value="DONE"]');

        if (task && isTaskDone(task)) {
            if (!doneOption) {
                doneOption = document.createElement('option');
                doneOption.value = 'DONE';
                doneOption.textContent = 'Completada';
                doneOption.disabled = true;
                taskStatusInput.insertBefore(doneOption, taskStatusInput.firstChild);
            }
            doneOption.selected = true;
            taskStatusInput.value = 'DONE';
            return;
        }

        if (doneOption) doneOption.remove();
        taskStatusInput.value = (task && task.status) ? task.status : 'Pendiente';
    }

    function resetTaskForm() {
        if (taskNameInput) taskNameInput.value = '';
        if (taskDescInput) taskDescInput.value = '';
        if (taskDateInput) taskDateInput.value = '';
        hideFormAlert();
        refreshTaskDateMin();
        syncTaskStatusOption(null);
        setTaskFormMode(null);
    }

    function openTaskForm() {
        if (!newTaskCollapse) return;
        if (window.bootstrap && window.bootstrap.Collapse) {
            const instance = window.bootstrap.Collapse.getOrCreateInstance(newTaskCollapse, { toggle: false });
            instance.show();
        } else {
            newTaskCollapse.classList.add('show');
            if (newTaskToggleBtn) newTaskToggleBtn.setAttribute('aria-expanded', 'true');
        }
    }

    function collapseTaskForm() {
        if (!newTaskCollapse) return;

        if (window.bootstrap && window.bootstrap.Collapse) {
            const instance = window.bootstrap.Collapse.getOrCreateInstance(newTaskCollapse, { toggle: false });
            instance.hide();
        } else {
            newTaskCollapse.classList.remove('show');
            if (newTaskToggleBtn) newTaskToggleBtn.setAttribute('aria-expanded', 'false');
        }
    }

    function startTaskEdit(taskId) {
        const task = taskManager.getTaskById(taskId);
        if (!task) return;

        if (isTaskDone(task)) {
            Win98UI.toast('No se puede editar una tarea completada. Reábrela primero.', 'warning', 'Editar tarea');
            return;
        }

        setTaskFormMode(task.id);
        if (taskNameInput) taskNameInput.value = task.name || '';
        if (taskDescInput) taskDescInput.value = task.description || '';
        syncTaskStatusOption(task);
        if (taskDateInput) taskDateInput.value = task.dueDate || task.date || '';
        hideFormAlert();
        refreshTaskDateMin();
        openTaskForm();
        if (taskNameInput) taskNameInput.focus();
    }

    function handleAddTask() {
        const name = taskNameInput ? taskNameInput.value : '';
        const description = taskDescInput ? taskDescInput.value : '';
        const status = taskStatusInput ? taskStatusInput.value : '';
        const date = taskDateInput ? taskDateInput.value : '';

        hideFormAlert();

        if (!validFormFieldInput({ name: name, description: description, status: status, date: date })) {
            showFormAlert('Por favor completa todos los campos con una fecha válida.');
            const firstInvalid = !String(name).trim() ? taskNameInput
                : (!String(description).trim() ? taskDescInput
                    : (!String(date).trim() ? taskDateInput : null));
            if (firstInvalid) firstInvalid.focus();
            return;
        }

        if (!editingTaskId && date < localDateISO()) {
            showFormAlert('La fecha de entrega no puede ser anterior a hoy.');
            Win98UI.alert('La fecha de entrega no puede ser anterior a hoy. Las tareas vencidas solo se muestran, no se crean.', {
                title: 'Fecha inválida',
                icon: 'error'
            });
            if (taskDateInput) taskDateInput.focus();
            return;
        }

        if (editingTaskId) {
            const existingTask = taskManager.getTaskById(editingTaskId);
            if (!existingTask) {
                setTaskFormMode(null);
                showFormAlert('No se encontró la tarea a editar. Intenta de nuevo.');
                return;
            }

            if (isTaskDone(existingTask)) {
                Win98UI.toast('No se puede editar una tarea completada. Reábrela primero.', 'warning', 'Editar tarea');
                return;
            }

            const nextStatus = isTaskDone(existingTask) ? existingTask.status : status;
            taskManager.updateTask(editingTaskId, {
                name: name.trim(),
                description: description.trim(),
                dueDate: date,
                status: nextStatus
            });
            taskManager.save();
            taskManager.render();
            resetTaskForm();
            collapseTaskForm();

            Win98UI.toast('Tarea actualizada correctamente.', 'success', 'Editar tarea');
            checkDueTasks();
            return;
        }

        taskManager.addTask(name.trim(), description.trim(), date, status);
        taskManager.save();
        taskManager.render();
        resetTaskForm();
        collapseTaskForm();

        Win98UI.toast('Tarea creada correctamente.', 'success', 'Nueva tarea');
        checkDueTasks();
    }

    // ============================================================
    // Papelera de reciclaje (UI)
    // ============================================================

    function refreshRecycleBinUI() {
        const count = recycleBin.count;
        const label = count === 1 ? '1 tarea eliminada' : `${count} tareas eliminadas`;

        if (recycleBadge) {
            recycleBadge.textContent = count > 99 ? '99+' : String(count);
            recycleBadge.hidden = count === 0;
        }
        if (recycleBinBtn) {
            recycleBinBtn.classList.toggle('is-empty', count === 0);
            recycleBinBtn.setAttribute('aria-label', `Abrir papelera de reciclaje (${label})`);
            recycleBinBtn.title = `Papelera de reciclaje (${label})`;
        }
        if (recycleCount) {
            recycleCount.textContent = count === 1 ? '1 elemento' : `${count} elementos`;
        }
        if (recycleEmptyBtn) recycleEmptyBtn.disabled = count === 0;
        if (recycleSelectAllBtn) recycleSelectAllBtn.disabled = count === 0;
    }

    function updateRecycleSelection() {
        if (!recycleList) return;
        const items = recycleList.querySelectorAll('.recycle-item');
        items.forEach(function (item) {
            const selected = recycleSelectedIds.has(String(item.dataset.binId));
            item.setAttribute('aria-selected', String(selected));
        });

        const hasSelection = recycleSelectedIds.size > 0;
        if (recycleRestoreBtn) recycleRestoreBtn.disabled = !hasSelection;
        if (recyclePurgeBtn) recyclePurgeBtn.disabled = !hasSelection;

        if (recycleSelectAllBtn) {
            const total = recycleBin.items.length;
            const allSelected = total > 0 && recycleSelectedIds.size === total;
            recycleSelectAllBtn.textContent = allSelected ? 'Deseleccionar todo' : 'Seleccionar todo';
        }
    }

    function renderRecycleList() {
        if (!recycleList) return;
        recycleList.innerHTML = '';
        refreshRecycleBinUI();

        const validIds = new Set(recycleBin.items.map(function (item) {
            return String(item.id);
        }));
        Array.from(recycleSelectedIds).forEach(function (id) {
            if (!validIds.has(String(id))) recycleSelectedIds.delete(String(id));
        });

        if (!recycleBin.items.length) {
            const empty = document.createElement('p');
            empty.className = 'recycle-empty';
            empty.textContent = 'La papelera está vacía.';
            recycleList.appendChild(empty);
            recycleSelectedIds.clear();
            updateRecycleSelection();
            return;
        }

        recycleBin.items.forEach(function (item) {
            const row = document.createElement('button');
            row.type = 'button';
            row.className = 'recycle-item';
            row.dataset.binId = String(item.id);
            row.setAttribute('role', 'option');
            row.setAttribute('aria-selected', String(recycleSelectedIds.has(String(item.id))));

            const icon = document.createElement('span');
            icon.className = 'recycle-item-icon';
            icon.setAttribute('aria-hidden', 'true');
            icon.textContent = '📄';

            const info = document.createElement('span');
            info.className = 'recycle-item-info';

            const name = document.createElement('strong');
            name.textContent = item.name || 'Tarea sin nombre';

            const description = document.createElement('span');
            description.className = 'recycle-item-desc';
            description.textContent = item.description || 'Sin contenido';

            info.appendChild(name);
            info.appendChild(description);

            const date = document.createElement('span');
            date.className = 'recycle-item-date';
            date.textContent = formatDeletedAt(item.deletedAt);

            row.appendChild(icon);
            row.appendChild(info);
            row.appendChild(date);

            row.addEventListener('click', function () {
                const id = String(item.id);
                if (recycleSelectedIds.has(id)) {
                    recycleSelectedIds.delete(id);
                } else {
                    recycleSelectedIds.add(id);
                }
                updateRecycleSelection();
            });

            recycleList.appendChild(row);
        });

        updateRecycleSelection();
    }

    function openRecycleBin() {
        const removed = recycleBin.autoClean();
        recycleSelectedIds.clear();
        renderRecycleList();
        const firstItem = recycleList ? recycleList.querySelector('.recycle-item') : null;
        openWindow(recycleBinOverlay, firstItem ? '.recycle-item' : '.win-titlebar-btn');

        if (removed > 0) {
            Win98UI.toast(`${removed} elemento(s) antiguo(s) se limpiaron automáticamente.`, 'info', 'Papelera');
        }
    }

    function restoreSelectedTask() {
        if (!recycleSelectedIds.size) return;
        const ids = Array.from(recycleSelectedIds);
        let restoredCount = 0;

        ids.forEach(function (id) {
            const restored = recycleBin.restore(id, taskManager);
            if (restored) restoredCount++;
        });

        if (!restoredCount) return;
        taskManager.save();
        taskManager.render();
        recycleSelectedIds.clear();
        renderRecycleList();
        Win98UI.toast(`${restoredCount} tarea(s) restaurada(s).`, 'success', 'Papelera');
        checkDueTasks();
    }

    function purgeSelectedTask() {
        if (!recycleSelectedIds.size) return;
        const ids = Array.from(recycleSelectedIds);
        const items = ids.map(function (id) { return recycleBin.find(id); }).filter(Boolean);
        if (!items.length) return;

        const message = items.length === 1
            ? `¿Eliminar "${items[0].name || 'esta tarea'}"? Esta acción no se puede deshacer.`
            : `¿Eliminar ${items.length} tareas seleccionadas? Esta acción no se puede deshacer.`;

        Win98UI.confirm(message, {
            title: 'Eliminar',
            icon: 'warning',
            okLabel: 'Eliminar',
            cancelLabel: 'Cancelar'
        }).then(function (confirmed) {
            if (!confirmed) return;
            items.forEach(function (item) { recycleBin.remove(item.id); });
            recycleSelectedIds.clear();
            renderRecycleList();
            Win98UI.toast(`${items.length} tarea(s) eliminada(s).`, 'warning', 'Papelera');
        });
    }

    function selectAllRecycleTasks() {
        if (!recycleBin.items.length) return;
        const allSelected = recycleBin.items.every(function (item) {
            return recycleSelectedIds.has(String(item.id));
        });

        if (allSelected) {
            recycleSelectedIds.clear();
        } else {
            recycleBin.items.forEach(function (item) {
                recycleSelectedIds.add(String(item.id));
            });
        }
        updateRecycleSelection();
    }

    function emptyRecycleBin() {
        if (!recycleBin.count) return;

        Win98UI.confirm(`¿Vaciar la papelera y eliminar permanentemente ${recycleBin.count} elemento(s)?`, {
            title: 'Vaciar papelera',
            icon: 'warning',
            okLabel: 'Vaciar',
            cancelLabel: 'Cancelar'
        }).then(function (confirmed) {
            if (!confirmed) return;
            const removed = recycleBin.empty();
            recycleSelectedIds.clear();
            renderRecycleList();
            Win98UI.toast(`${removed} elemento(s) eliminados permanentemente.`, 'warning', 'Papelera');
        });
    }

    function animateTaskToBin(card) {
        if (!card || !recycleBinBtn) return;
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        const from = card.getBoundingClientRect();
        const to = recycleBinBtn.getBoundingClientRect();
        const ghost = card.cloneNode(true);

        ghost.classList.add('task-flying');
        ghost.removeAttribute('data-task-id');
        ghost.setAttribute('aria-hidden', 'true');
        ghost.querySelectorAll('[id]').forEach(function (element) {
            element.removeAttribute('id');
        });
        ghost.style.left = `${from.left}px`;
        ghost.style.top = `${from.top}px`;
        ghost.style.width = `${from.width}px`;
        ghost.style.height = `${from.height}px`;
        document.body.appendChild(ghost);

        const deltaX = (to.left + (to.width / 2)) - (from.left + (from.width / 2));
        const deltaY = (to.top + (to.height / 2)) - (from.top + (from.height / 2));

        window.requestAnimationFrame(function () {
            ghost.style.transform = `translate(${deltaX}px, ${deltaY}px) scale(0.12)`;
            ghost.style.opacity = '0';
        });

        window.setTimeout(function () {
            ghost.remove();
        }, 520);
    }

    function moveTaskToBin(taskId, card) {
        const task = taskManager.getTaskById(taskId);
        if (!task) return;

        animateTaskToBin(card);
        recycleBin.add(task);
        taskManager.deleteTask(taskId);
        taskManager.save();
        taskManager.render();
        refreshRecycleBinUI();
        if (!recycleBinOverlay.hidden) renderRecycleList();

        Win98UI.toast(`"${task.name}" se movió a la papelera.`, 'info', 'Papelera');
    }

    // ============================================================
    // Inicialización y eventos
    // ============================================================

    function initApp() {
        initWeatherProgress();
        loadAlarms();
        loadTimerState();
        if (timerMinutesInput && timerState.duration > 0) {
            timerMinutesInput.value = String(Math.round(timerState.duration / 60000));
        }
        recycleBin.load();
        const autoCleaned = recycleBin.autoClean();

        loadQuote();
        initClock();
        initWeather();
        initCalendar();

        document.querySelectorAll('.win-overlay[data-window]').forEach(wireWindow);
        window.addEventListener('resize', function () {
            if (!recycleBinOverlay.hidden) renderRecycleList();
            document.querySelectorAll('.win-overlay:not([hidden])').forEach(function (overlay) {
                positionWindowOverCalendar(overlay);
            });
        });

        // ---------- Tareas guardadas ----------
        const hadStoredTasks = taskManager.load();
        if (!hadStoredTasks && taskList) {
            taskManager.seedFromStaticCards(Array.from(taskList.querySelectorAll('.task-card')));
            taskManager.save();
        }
        taskManager.render();
        refreshRecycleBinUI();
        resetTaskForm();

        if (autoCleaned > 0) {
            window.setTimeout(function () {
                Win98UI.toast(`${autoCleaned} elemento(s) de la papelera se limpiaron automáticamente.`, 'info', 'Papelera');
            }, 800);
        }

        // ---------- Lista de tareas ----------
        if (taskList) {
            taskList.addEventListener('click', function (event) {
                const target = event.target;
                if (!target || !target.closest) return;

                const editButton = target.closest('.edit-button');
                if (editButton) {
                    const parentTask = editButton.closest('[data-task-id]');
                    if (!parentTask) return;

                    const taskId = Number(parentTask.dataset.taskId);
                    if (Number.isNaN(taskId)) return;

                    if (editingTaskId === taskId && newTaskCollapse && newTaskCollapse.classList.contains('show')) {
                        resetTaskForm();
                        collapseTaskForm();
                    } else {
                        startTaskEdit(taskId);
                    }
                    return;
                }

                const deleteButton = target.closest('.delete-button');
                if (deleteButton) {
                    const parentTask = deleteButton.closest('[data-task-id]');
                    if (!parentTask) return;

                    const taskId = Number(parentTask.dataset.taskId);
                    if (Number.isNaN(taskId)) return;

                    moveTaskToBin(taskId, parentTask);
                    return;
                }

                const doneButton = target.closest('.done-button');
                if (doneButton) {
                    const parentTask = doneButton.closest('[data-task-id]');
                    if (!parentTask) return;

                    const taskId = Number(parentTask.dataset.taskId);
                    if (Number.isNaN(taskId)) return;

                    const task = taskManager.getTaskById(taskId);
                    if (!task) return;

                    if (isTaskDone(task)) {
                        task.status = task.previousStatus && task.previousStatus !== 'DONE'
                            ? task.previousStatus
                            : 'Pendiente';
                        delete task.previousStatus;
                        taskManager.save();
                        taskManager.render();
                        Win98UI.toast(`"${task.name}" reabierta.`, 'info', 'Tareas');
                    } else {
                        task.previousStatus = task.status;
                        task.status = 'DONE';
                        taskManager.save();
                        taskManager.render();
                        playDing();
                        Win98UI.toast(`"${task.name}" completada.`, 'success', 'Tareas');
                    }
                    checkDueTasks();
                }
            });

            taskList.addEventListener('change', function (event) {
                const target = event.target;
                if (!target || !target.classList || !target.classList.contains('task-status')) return;

                const newStatus = target.value;
                if (!newStatus) return;

                const card = target.closest('[data-task-id]');
                if (!card) return;

                const task = taskManager.getTaskById(Number(card.dataset.taskId));
                if (!task) return;

                task.status = newStatus;
                delete task.previousStatus;
                taskManager.save();
                taskManager.render();
                checkDueTasks();
            });
        }

        // ---------- Formulario nueva tarea ----------
        const toggleFormBtn = document.querySelector('.new-task-btn');
        if (toggleFormBtn) {
            toggleFormBtn.addEventListener('click', function () {
                refreshTaskDateMin();
                hideFormAlert();
                // Fallback si el CDN de Bootstrap no está disponible.
                if (!window.bootstrap && newTaskCollapse) {
                    newTaskCollapse.classList.toggle('show');
                    toggleFormBtn.setAttribute('aria-expanded', String(newTaskCollapse.classList.contains('show')));
                }
            });
        }
        if (newTaskCollapse) {
            newTaskCollapse.addEventListener('show.bs.collapse', refreshTaskDateMin);
            newTaskCollapse.addEventListener('hidden.bs.collapse', function () {
                // Si el usuario cierra el panel, salimos de modo edición para no confundir el flujo.
                if (editingTaskId) resetTaskForm();
            });
        }
        if (taskDateInput) {
            taskDateInput.addEventListener('focus', refreshTaskDateMin);
        }

        if (addTaskBtn) addTaskBtn.addEventListener('click', handleAddTask);

        const newTaskForm = document.querySelector('.new-task-form');
        if (newTaskForm) {
            newTaskForm.addEventListener('submit', function (event) {
                event.preventDefault();
                handleAddTask();
            });
        }

        if (cancelTaskBtn) {
            cancelTaskBtn.addEventListener('click', function () {
                resetTaskForm();
                collapseTaskForm();
            });
        }

        // ---------- Papelera ----------
        if (recycleBinBtn) {
            recycleBinBtn.addEventListener('click', openRecycleBin);
        }
        if (recycleSelectAllBtn) recycleSelectAllBtn.addEventListener('click', selectAllRecycleTasks);
        if (recycleRestoreBtn) recycleRestoreBtn.addEventListener('click', restoreSelectedTask);
        if (recyclePurgeBtn) recyclePurgeBtn.addEventListener('click', purgeSelectedTask);
        if (recycleEmptyBtn) recycleEmptyBtn.addEventListener('click', emptyRecycleBin);

        if (recycleList) {
            recycleList.addEventListener('keydown', function (event) {
                const rows = Array.from(recycleList.querySelectorAll('.recycle-item'));
                if (!rows.length) return;

                const currentIndex = rows.indexOf(document.activeElement);
                let nextIndex = null;

                if (event.key === 'ArrowDown') {
                    nextIndex = currentIndex < 0 ? 0 : Math.min(rows.length - 1, currentIndex + 1);
                } else if (event.key === 'ArrowUp') {
                    nextIndex = currentIndex < 0 ? rows.length - 1 : Math.max(0, currentIndex - 1);
                } else if (event.key === 'Home') {
                    nextIndex = 0;
                } else if (event.key === 'End') {
                    nextIndex = rows.length - 1;
                }

                if (nextIndex === null) return;
                event.preventDefault();
                rows[nextIndex].focus();
                const nextId = String(rows[nextIndex].dataset.binId);
                if (!event.shiftKey && !event.ctrlKey && !event.metaKey) {
                    recycleSelectedIds.clear();
                }
                recycleSelectedIds.add(nextId);
                updateRecycleSelection();
            });
        }

        if (recycleAutoDays) {
            recycleAutoDays.value = String(recycleBin.autoDays);
            if (!recycleAutoDays.value) recycleAutoDays.value = '30';
            recycleAutoDays.addEventListener('change', function () {
                recycleBin.setAutoDays(Number(recycleAutoDays.value));
                const removed = recycleBin.autoClean();
                renderRecycleList();
                Win98UI.toast(
                    removed > 0
                        ? `Auto-limpieza aplicada: ${removed} elemento(s) eliminados.`
                        : 'Preferencia de auto-limpieza guardada.',
                    'info',
                    'Papelera'
                );
            });
        }

        // ---------- Calendario ----------
        const addEventBtn = document.querySelector('#addEventBtn');
        if (addEventBtn) addEventBtn.addEventListener('click', openEventWindow);

        if (eventForm) {
            eventForm.addEventListener('submit', function (event) {
                event.preventDefault();
                saveEventFromForm();
            });
        }

        const deleteEventBtn = document.querySelector('#deleteEventBtn');
        if (deleteEventBtn) {
            deleteEventBtn.addEventListener('click', openDeleteEventDialog);
        }

        initDeleteEventDialog();

const upcomingBtn = document.querySelector('#upcomingBtn');

        if (upcomingBtn) upcomingBtn.addEventListener('click', showUpcoming);

        // ---------- Alarmas ----------
        const alarmsBtn = document.querySelector('#alarmsBtn');
        if (alarmsBtn) {
            alarmsBtn.addEventListener('click', function () {
                refreshEventMin();
                if (alarmDateInput && !alarmDateInput.value) {
                    alarmDateInput.value = localDateISO();
                }
                renderAlarms();
                openWindow(alarmsOverlay, '#alarmLabel');
            });
        }

        if (alarmForm) {
            alarmForm.addEventListener('submit', function (event) {
                event.preventDefault();
                const label = (alarmLabelInput ? alarmLabelInput.value : '').trim() || 'Alarma';
                const date = alarmDateInput ? alarmDateInput.value : '';
                const time = alarmTimeInput ? alarmTimeInput.value : '';

                if (!date || !time || !parseLocalDateISO(date)) {
                    Win98UI.alert('Escribe una fecha y una hora válidas para la alarma.', {
                        title: 'Alarma inválida',
                        icon: 'error'
                    });
                    return;
                }

                if (date < localDateISO()) {
                    Win98UI.alert('La fecha de la alarma no puede ser anterior a hoy.', {
                        title: 'Fecha inválida',
                        icon: 'error'
                    });
                    alarmDateInput.focus();
                    return;
                }

                const timeMatch = /^(\d{2}):(\d{2})$/.exec(time);
                if (!timeMatch) {
                    Win98UI.alert('La hora de la alarma no es válida.', {
                        title: 'Alarma inválida',
                        icon: 'error'
                    });
                    return;
                }

                const parsedDate = parseLocalDateISO(date);
                const when = new Date(
                    parsedDate.getFullYear(),
                    parsedDate.getMonth(),
                    parsedDate.getDate(),
                    Number(timeMatch[1]),
                    Number(timeMatch[2]),
                    0,
                    0
                );

                if (when.getTime() <= Date.now()) {
                    Win98UI.alert('La fecha y hora de la alarma ya pasaron. Elige un momento futuro.', {
                        title: 'Fecha inválida',
                        icon: 'error'
                    });
                    return;
                }

                alarms.push({
                    id: 'alarm-' + Date.now(),
                    label: label,
                    date: date,
                    time: time,
                    enabled: true,
                    lastFired: ''
                });
                saveAlarms();
                renderAlarms();
                if (alarmLabelInput) alarmLabelInput.value = '';
                if (alarmTimeInput) alarmTimeInput.value = '';
                Win98UI.toast(`Alarma "${label}" programada para ${date} ${time}.`, 'success', 'Alarmas');
            });
        }

        // ---------- Temporizador ----------
        const timerBtn = document.querySelector('#timerBtn');
        if (timerBtn) {
            timerBtn.addEventListener('click', function () {
                updateTimerDisplay();
                updateTimerControls();
                openWindow(timerOverlay, '#timerMinutes');
            });
        }
        if (timerStartBtn) timerStartBtn.addEventListener('click', startTimer);
        if (timerPauseBtn) timerPauseBtn.addEventListener('click', pauseTimer);
        if (timerResetBtn) timerResetBtn.addEventListener('click', resetTimer);

        // ---------- Cabecera, sonido y placeholders ----------
        if (notifyBtn) notifyBtn.addEventListener('click', configureNotifications);
        if (settingsBtn) {
            settingsBtn.addEventListener('click', function () {
                Win98UI.alert('La configuración estará disponible próximamente.', {
                    title: 'Configuración',
                    icon: 'info'
                });
            });
        }

        function updateSoundButton() {
            if (!soundToggleBtn) return;
            const muted = isSoundMuted();
            soundToggleBtn.textContent = muted ? '🔇' : '🔊';
            soundToggleBtn.title = muted ? 'Activar sonido' : 'Silenciar sonido';
            soundToggleBtn.setAttribute('aria-label', muted ? 'Activar sonido' : 'Silenciar sonido');
            soundToggleBtn.setAttribute('aria-pressed', String(muted));
        }

        if (soundToggleBtn) {
            updateSoundButton();
            soundToggleBtn.addEventListener('click', function () {
                const muted = !isSoundMuted();
                setSoundMuted(muted);
                updateSoundButton();
                if (!muted) playDing();
                Win98UI.toast(muted ? 'Sonido desactivado.' : 'Sonido activado.', 'info', 'Sonido');
            });
        }

        document.querySelectorAll('[data-coming-soon]').forEach(function (button) {
            button.addEventListener('click', function () {
                Win98UI.toast(`${button.dataset.comingSoon} estará disponible próximamente.`, 'info', 'TaskFlow');
            });
        });

        updateTimerDisplay();
        updateTimerControls();
        maybeAskNotifications();
        checkDueTasks();

        window.setInterval(checkDueTasks, 60 * 1000);
        window.setInterval(function () {
            const removed = recycleBin.autoClean();
            if (removed > 0) {
                refreshRecycleBinUI();
                if (!recycleBinOverlay.hidden) renderRecycleList();
            }
        }, 60 * 60 * 1000);

        if (timerExpiredOnLoad) {
            Win98UI.toast('El temporizador terminó mientras estabas fuera.', 'warning', 'Temporizador');
            timerExpiredOnLoad = false;
        }
    }

    document.addEventListener('DOMContentLoaded', initApp);











// ============================================================
// Papelera de eventos del calendario
// Los eventos eliminados se guardan aquí y pueden restaurarse o
// borrarse definitivamente desde el diálogo "Eliminar evento".
// ============================================================

const eventBin = {
    items: [],

    load: function () {
        try {
            const raw = localStorage.getItem(EVENT_BIN_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            this.items = Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            this.items = [];
        }
        return this.items;
    },

    save: function () {
        try {
            localStorage.setItem(EVENT_BIN_KEY, JSON.stringify(this.items));
        } catch (e) {
            console.warn('No se pudo guardar la papelera de eventos:', e);
        }
    },

    add: function (event) {
        if (!event) return;
        const copy = Object.assign({}, event, { deletedAt: new Date().toISOString() });
        this.items.unshift(copy);
        this.save();
    },

    remove: function (ids) {
        const set = new Set(ids.map(String));
        this.items = this.items.filter(function (item) {
            return !set.has(String(item.id));
        });
        if (!this.items.length) {
            try {
                localStorage.removeItem(EVENT_BIN_KEY);
            } catch (e) {
                console.warn('No se pudo limpiar la papelera de eventos:', e);
            }
        } else {
            this.save();
        }
    },

    empty: function () {
        const count = this.items.length;
        this.items = [];
        try {
            localStorage.removeItem(EVENT_BIN_KEY);
        } catch (e) {
            console.warn('No se pudo vaciar la papelera de eventos:', e);
        }
        return count;
    }
};

let activeEventSelectedIds = new Set();
let deletedEventSelectedIds = new Set();

function getDeleteEventControls() {
    return {
        overlay: document.getElementById('deleteEventOverlay'),
        activeList: document.getElementById('deleteEventActiveList'),
        binList: document.getElementById('deleteEventList'),
        confirmBtn: document.getElementById('deleteEventBtnConfirm'),
        restoreBtn: document.getElementById('restoreEventBtn'),
        binDeleteBtn: document.getElementById('deleteEventBinDeleteBtn'),
        purgeBtn: document.getElementById('deleteEventPurgeBtn'),
        emptyBtn: document.getElementById('deleteEventEmptyBtn'),
        countEl: document.getElementById('deleteEventCount')
    };
}

function openDeleteEventDialog() {
    const controls = getDeleteEventControls();
    if (!controls.overlay) return;

    eventBin.load();
    activeEventSelectedIds.clear();
    deletedEventSelectedIds.clear();
    renderActiveEventList();
    renderDeletedEventList();
    openWindow(controls.overlay, '#deleteEventBtnConfirm');
}

function buildEventRow(event, isSelected, onToggle) {
    const id = String(event.id);
    const item = document.createElement('div');
    item.className = 'delete-event-item' + (isSelected ? ' selected' : '');
    item.setAttribute('role', 'option');
    item.setAttribute('aria-selected', isSelected ? 'true' : 'false');

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = isSelected;
    checkbox.setAttribute('aria-label', 'Seleccionar evento ' + (event.title || 'sin título'));
    checkbox.addEventListener('change', function () {
        onToggle(id, checkbox.checked);
        item.classList.toggle('selected', checkbox.checked);
        item.setAttribute('aria-selected', String(checkbox.checked));
        updateDeleteEventUI();
    });
    item.addEventListener('click', function (e) {
        if (e.target === checkbox) return;
        checkbox.checked = !checkbox.checked;
        checkbox.dispatchEvent(new Event('change'));
    });

    const title = document.createElement('span');
    title.className = 'delete-event-title';
    title.textContent = event.title || '(sin título)';

    const start = String(event.start || '');
    const dateSpan = document.createElement('span');
    dateSpan.className = 'delete-event-date';
    dateSpan.textContent = start.slice(0, 10) || (event.deletedAt ? String(event.deletedAt).slice(0, 10) : '');

    item.appendChild(checkbox);
    item.appendChild(title);
    item.appendChild(dateSpan);
    return item;
}

function renderActiveEventList() {
    const controls = getDeleteEventControls();
    const listEl = controls.activeList;
    if (!listEl) return;

    listEl.innerHTML = '';
    const events = getEvents();

    if (!events.length) {
        const empty = document.createElement('div');
        empty.className = 'delete-event-empty';
        empty.textContent = 'No hay eventos en el calendario.';
        listEl.appendChild(empty);
    } else {
        events.forEach(function (event) {
            listEl.appendChild(buildEventRow(event, activeEventSelectedIds.has(String(event.id)), function (id, checked) {
                if (checked) activeEventSelectedIds.add(id);
                else activeEventSelectedIds.delete(id);
            }));
        });
    }
    updateDeleteEventUI();
}

function renderDeletedEventList() {
    const controls = getDeleteEventControls();
    const listEl = controls.binList;
    if (!listEl) return;

    listEl.innerHTML = '';

    if (!eventBin.items.length) {
        const empty = document.createElement('div');
        empty.className = 'delete-event-empty';
        empty.textContent = 'La papelera de eventos está vacía.';
        listEl.appendChild(empty);
    } else {
        eventBin.items.forEach(function (event) {
            listEl.appendChild(buildEventRow(event, deletedEventSelectedIds.has(String(event.id)), function (id, checked) {
                if (checked) deletedEventSelectedIds.add(id);
                else deletedEventSelectedIds.delete(id);
            }));
        });
    }
    updateDeleteEventUI();
}

function updateDeleteEventUI() {
    const controls = getDeleteEventControls();

    if (controls.confirmBtn) controls.confirmBtn.disabled = activeEventSelectedIds.size === 0;
    if (controls.restoreBtn) controls.restoreBtn.disabled = deletedEventSelectedIds.size === 0;
    if (controls.binDeleteBtn) controls.binDeleteBtn.disabled = deletedEventSelectedIds.size === 0;
    if (controls.countEl) {
        controls.countEl.textContent = deletedEventSelectedIds.size + ' seleccionado' + (deletedEventSelectedIds.size !== 1 ? 's' : '');
    }
}

// Pasa los eventos activos seleccionados a la papelera.
function moveSelectedEventsToBin() {
    if (!activeEventSelectedIds.size) return;

    const ids = Array.from(activeEventSelectedIds);
    const events = getEvents().filter(function (event) {
        return ids.includes(String(event.id));
    });
    if (!events.length) return;

    eventBin.load();
    events.forEach(function (event) {
        eventBin.add(event);
    });
    saveEvents(getEvents().filter(function (event) {
        return !ids.includes(String(event.id));
    }));

    ids.forEach(function (id) {
        if (calendar) {
            const calendarEvent = calendar.getEventById(id);
            if (calendarEvent) calendarEvent.remove();
        }
    });

    activeEventSelectedIds.clear();
    renderActiveEventList();
    renderDeletedEventList();
    Win98UI.toast(`${events.length} evento(s) movido(s) a la papelera.`, 'info', 'Calendario');
}

function purgeSelectedEvents() {
    if (!deletedEventSelectedIds.size) return;
    const ids = Array.from(deletedEventSelectedIds);

    Win98UI.confirm(`¿Eliminar permanentemente ${ids.length} evento(s)? Esta acción no se puede deshacer.`, {
        title: 'Eliminar permanentemente',
        icon: 'warning',
        okLabel: 'Eliminar',
        cancelLabel: 'Cancelar'
    }).then(function (confirmed) {
        if (!confirmed) return;
        eventBin.remove(ids);
        deletedEventSelectedIds.clear();
        renderDeletedEventList();
        Win98UI.toast('Evento(s) eliminado(s) permanentemente.', 'warning', 'Calendario');
    });
}

function emptyEventBin() {
    if (!eventBin.items.length) return;

    Win98UI.confirm(`¿Borrar todos los ${eventBin.items.length} evento(s) eliminados? Esta acción no se puede deshacer.`, {
        title: 'Borrar todo',
        icon: 'warning',
        okLabel: 'Borrar todo',
        cancelLabel: 'Cancelar'
    }).then(function (confirmed) {
        if (!confirmed) return;
        const removed = eventBin.empty();
        deletedEventSelectedIds.clear();
        renderDeletedEventList();
        Win98UI.toast(`${removed} evento(s) borrados.`, 'warning', 'Calendario');
    });
}

function purgeSelectedEventsFromBin() {
    if (!deletedEventSelectedIds.size) return;
    const ids = Array.from(deletedEventSelectedIds);

    Win98UI.confirm(`¿Eliminar permanentemente ${ids.length} evento(s) de la papelera? Esta acción no se puede deshacer.`, {
        title: 'Eliminar permanentemente',
        icon: 'warning',
        okLabel: 'Eliminar',
        cancelLabel: 'Cancelar'
    }).then(function (confirmed) {
        if (!confirmed) return;
        eventBin.remove(ids);
        deletedEventSelectedIds.clear();
        renderDeletedEventList();
        Win98UI.toast(`${ids.length} evento(s) eliminados de la papelera.`, 'warning', 'Calendario');
    });
}

function restoreSelectedEvents() {
    if (!deletedEventSelectedIds.size) return;
    const ids = Array.from(deletedEventSelectedIds);
    const events = eventBin.items.filter(function (event) {
        return ids.includes(String(event.id));
    });
    if (!events.length) return;

    // Restore each event: remove deletedAt and add back to calendar events
    const currentEvents = getEvents();
    events.forEach(function (event) {
        // Create a restored event without the deletedAt timestamp
        const restored = {
            id: event.id,
            title: event.title,
            start: event.start,
            allDay: event.allDay
        };
        currentEvents.push(restored);
        // Remove from bin
        eventBin.remove([event.id]);
    });
    saveEvents(currentEvents);

    // Refresh UIs
    activeEventSelectedIds.clear();
    renderActiveEventList();
    renderDeletedEventList();
    if (calendar) calendar.addEvent(events[0]); // Add first restored event to calendar
    // Re-render the calendar
    if (calendar) calendar.render();

    Win98UI.toast(`${events.length} evento(s) restaurado(s) al calendario.`, 'success', 'Calendario');
}

function initDeleteEventDialog() {
    const controls = getDeleteEventControls();
    const overlay = controls.overlay;
    if (!overlay) return;

    eventBin.load();

    overlay.querySelectorAll('[data-close-window]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            overlay.hidden = true;
        });
    });

    overlay.addEventListener('click', function (e) {
        if (e.target === overlay) overlay.hidden = true;
    });

    if (controls.confirmBtn) controls.confirmBtn.addEventListener('click', moveSelectedEventsToBin);
    if (controls.restoreBtn) controls.restoreBtn.addEventListener('click', restoreSelectedEvents);
    if (controls.binDeleteBtn) controls.binDeleteBtn.addEventListener('click', purgeSelectedEventsFromBin);
    // Purge and empty buttons are removed from UI, but keep references for safety
    if (controls.purgeBtn) controls.purgeBtn.addEventListener('click', function () { Win98UI.toast('Esta acción ha sido eliminada de la interfaz.', 'info', 'Calendario'); });
    if (controls.emptyBtn) controls.emptyBtn.addEventListener('click', function () { Win98UI.toast('Esta acción ha sido eliminada de la interfaz.', 'info', 'Calendario'); });

    const selectAllActive = document.getElementById('deleteEventSelectAllActiveBtn');
    if (selectAllActive) {
        selectAllActive.addEventListener('click', function () {
            getEvents().forEach(function (event) {
                activeEventSelectedIds.add(String(event.id));
            });
            renderActiveEventList();
        });
    }

    const selectNoneActive = document.getElementById('deleteEventSelectNoneActiveBtn');
    if (selectNoneActive) {
        selectNoneActive.addEventListener('click', function () {
            activeEventSelectedIds.clear();
            renderActiveEventList();
        });
    }

    const selectAll = document.getElementById('deleteEventSelectAllBtn');
    if (selectAll) {
        selectAll.addEventListener('click', function () {
            eventBin.items.forEach(function (event) {
                deletedEventSelectedIds.add(String(event.id));
            });
            renderDeletedEventList();
        });
    }

    const selectNone = document.getElementById('deleteEventSelectNoneBtn');
    if (selectNone) {
        selectNone.addEventListener('click', function () {
            deletedEventSelectedIds.clear();
            renderDeletedEventList();
        });
    }
}
})();
