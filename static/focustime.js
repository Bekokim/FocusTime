(() => {
    const app = JSON.parse(document.querySelector('#app-state').textContent);
    const guest = app.owner === 'guest';
    const storagePrefix = 'focustime:v1:' + app.owner + ':';
    const fallback = new Map();
    const modes = {
        focus: { minutes: 'focus_minutes', start: 'Начать фокус', active: 'Фокус' },
        short: { minutes: 'short_break_minutes', start: 'Начать перерыв', active: 'Короткий перерыв' },
        long: { minutes: 'long_break_minutes', start: 'Начать перерыв', active: 'Длинный перерыв' },
    };

    function read(name, defaultValue) {
        if (fallback.has(name)) return fallback.get(name);
        try {
            return JSON.parse(localStorage.getItem(storagePrefix + name)) ?? defaultValue;
        } catch {
            return defaultValue;
        }
    }

    function write(name, value) {
        try {
            localStorage.setItem(storagePrefix + name, JSON.stringify(value));
            fallback.delete(name);
            return true;
        } catch {
            fallback.set(name, value);
            return false;
        }
    }

    function text(element, value) {
        const next = String(value);
        if (element.textContent !== next) element.textContent = next;
    }

    function readPreferences() {
        return guest ? { ...app.preferences, ...read('preferences', {}) } : app.preferences;
    }

    let preferences = readPreferences();
    function applyTheme() {
        document.documentElement.dataset.theme = preferences.theme;
    }
    applyTheme();

    function readyTimer(mode = 'focus', task = '') {
        const duration = preferences[modes[mode].minutes] * 60_000;
        return { mode, task, duration, remaining: duration, status: 'ready', endsAt: null, id: null };
    }

    let timer = read('timer', readyTimer());
    if (timer.status === 'ready') timer = readyTimer(timer.mode, timer.task);

    let audio;
    function enableAudio() {
        if (!preferences.sound || !window.AudioContext) return;
        try {
            audio ??= new AudioContext();
            void audio.resume().catch(() => {});
        } catch {
            // Audio is optional on devices that restrict playback.
        }
    }

    function chime() {
        if (!preferences.sound || audio?.state !== 'running') return;

        const start = audio.currentTime;
        [523, 659, 784].forEach((frequency, index) => {
            const at = start + index * 0.12;
            const tone = audio.createOscillator();
            const volume = audio.createGain();
            tone.type = 'sine';
            tone.frequency.value = frequency;
            volume.gain.setValueAtTime(0.001, at);
            volume.gain.exponentialRampToValueAtTime(0.09, at + 0.04);
            volume.gain.exponentialRampToValueAtTime(0.001, at + 0.4);
            tone.connect(volume).connect(audio.destination);
            tone.start(at);
            tone.stop(at + 0.4);
        });
    }

    const query = (selector) => document.querySelector(selector);
    const timerCard = query('[data-timer]');
    const time = query('[data-time]');
    const timerStatus = query('[data-timer-status]');
    const focusScene = query('[data-focus-scene]');
    const toggleLabel = query('[data-toggle-label]');
    const resetButton = query('[data-reset]');
    const modeButtons = document.querySelectorAll('[data-mode]');
    const taskField = query('[data-task-field]');
    const taskInput = query('[data-task]');
    const csrfForm = query('#session-form');
    const table = query('[data-session-table]');
    const list = query('[data-session-list]');
    const emptyHistory = query('[data-empty-history]');
    const moreHistory = query('[data-more-history]');
    const todayLabel = query('[data-current-date]');
    const weekChart = query('[data-week-chart]');
    const goalProgress = query('[data-goal-progress]');
    const todayTotal = query('[data-today-total]');
    const dailyGoal = query('[data-daily-goal]');
    const goalPercent = query('[data-goal-percent]');
    const weekTotal = query('[data-week-total]');
    const dateFormat = new Intl.DateTimeFormat('ru', { dateStyle: 'medium', timeStyle: 'short' });
    const headerDateFormat = new Intl.DateTimeFormat('ru', { weekday: 'long', day: 'numeric', month: 'long' });
    const weekdayFormat = new Intl.DateTimeFormat('ru', { weekday: 'short' });
    const dayFormat = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long' });
    let historyLimit = Number(list?.dataset.limit);
    const serverRecords = new Map((app.sessions ?? []).map((record) => [record.id, record]));
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let modeAnimation;

    function renderTimer() {
        if (!timerCard) return;

        const running = timer.status === 'running';
        const active = running || timer.status === 'paused';
        const remaining = running ? Math.max(0, timer.endsAt - Date.now()) : timer.remaining;
        const seconds = Math.ceil(remaining / 1000);
        const display = [Math.floor(seconds / 60), seconds % 60]
            .map((value) => String(value).padStart(2, '0')).join(':');
        text(time, display);
        document.title = running ? display + ' · FocusTime' : 'Таймер · FocusTime';
        timerCard.style.setProperty('--remaining', Math.min(1, remaining / timer.duration));
        if (focusScene.dataset.scene !== preferences.focus_scene) focusScene.dataset.scene = preferences.focus_scene;

        const mode = modes[timer.mode];
        const statuses = { ready: 'Готов к старту', running: mode.active, paused: 'На паузе', done: 'Завершено' };
        const labels = {
            ready: mode.start,
            running: 'Пауза',
            paused: 'Продолжить',
            done: timer.mode === 'focus' ? 'Начать перерыв' : 'Начать фокус',
        };
        text(timerStatus, statuses[timer.status]);
        text(toggleLabel, labels[timer.status]);
        resetButton.disabled = timer.status === 'ready';
        if (timerCard.dataset.timerState !== timer.status) timerCard.dataset.timerState = timer.status;
        if (timerCard.dataset.modeActive !== timer.mode) {
            const previousMode = timerCard.dataset.modeActive;
            timerCard.dataset.modeActive = timer.mode;
            if (previousMode && !reducedMotion.matches) {
                modeAnimation?.cancel();
                modeAnimation = time.animate(
                    [{ opacity: 0.45, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
                    { duration: 220, easing: 'ease-out' },
                );
            }
        }
        for (const button of modeButtons) {
            const selected = button.dataset.mode === timer.mode;
            button.setAttribute('aria-pressed', String(selected));
            button.disabled = active && !selected;
        }
        taskField.classList.toggle('is-hidden-mode', timer.mode !== 'focus');
        taskInput.readOnly = active || timer.status === 'done';
        if (taskInput.value !== timer.task) taskInput.value = timer.task;
    }

    function saveTimer() {
        write('timer', timer);
        renderTimer();
    }

    function localRecords() {
        return read('sessions', []);
    }

    function allRecords() {
        if (guest) return localRecords();
        if (app.history_page > 1) return [...serverRecords.values()];
        const records = new Map(localRecords().map((record) => [record.id, record]));
        for (const [id, record] of serverRecords) records.set(id, record);
        return [...records.values()];
    }

    function renderHistory(records) {
        if (!list) return;
        const sorted = [...records].sort((a, b) => Date.parse(b.finished_at) - Date.parse(a.finished_at));
        const rows = sorted.slice(0, historyLimit).map((record) => {
            const row = document.createElement('tr');
            row.insertCell().textContent = record.task || 'Сессия фокуса';
            row.insertCell().textContent = dateFormat.format(new Date(record.finished_at));
            row.insertCell().textContent = record.minutes + ' мин';
            return row;
        });
        list.replaceChildren(...rows);
        table.hidden = !rows.length;
        emptyHistory.hidden = Boolean(rows.length);
        if (moreHistory) moreHistory.hidden = sorted.length <= historyLimit;
    }

    function localDateKey(date) {
        return [date.getFullYear(), date.getMonth(), date.getDate()].join('-');
    }

    function renderProgress(records, now) {
        if (!weekChart) return;
        const minutesByDay = new Map();
        for (const record of records) {
            const key = localDateKey(new Date(record.finished_at));
            minutesByDay.set(key, (minutesByDay.get(key) ?? 0) + record.minutes);
        }

        const days = Array.from({ length: 7 }, (_, index) => {
            const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + index);
            return { date, minutes: minutesByDay.get(localDateKey(date)) ?? 0 };
        });
        const goal = preferences.daily_goal_minutes;
        const today = days[6].minutes;
        const scale = Math.max(goal, ...days.map((day) => day.minutes));
        text(todayLabel, headerDateFormat.format(now));
        text(todayTotal, today);
        text(dailyGoal, goal);
        text(goalPercent, Math.round(today / goal * 100) + '%');
        text(weekTotal, days.reduce((sum, day) => sum + day.minutes, 0));
        goalProgress.max = goal;
        goalProgress.value = today;

        const columns = days.map(({ date, minutes }, index) => {
            const column = document.createElement('div');
            const summary = dayFormat.format(date) + ' · ' + minutes + ' мин';
            column.className = index === 6 ? 'week-day today' : 'week-day';
            column.setAttribute('role', 'listitem');
            column.setAttribute('aria-label', summary);
            column.title = summary;

            const track = document.createElement('span');
            track.className = 'bar-track';
            track.setAttribute('aria-hidden', 'true');
            if (minutes) {
                const bar = document.createElement('span');
                bar.className = 'bar-value';
                bar.style.height = minutes / scale * 100 + '%';
                track.append(bar);
            }
            const label = document.createElement('span');
            label.textContent = weekdayFormat.format(date);
            label.setAttribute('aria-hidden', 'true');
            column.append(track, label);
            return column;
        });
        weekChart.replaceChildren(...columns);
    }

    let renderedDay;
    function renderRecords() {
        const records = allRecords();
        const now = new Date();
        renderedDay = localDateKey(now);
        renderHistory(records);
        renderProgress(records, now);
    }

    let syncing = false;
    async function syncSessions() {
        if (guest || syncing || !navigator.onLine) return;
        syncing = true;
        try {
            for (const record of localRecords()) {
                const response = await fetch(csrfForm.action, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRFToken': csrfForm.elements.csrfmiddlewaretoken.value,
                    },
                    body: JSON.stringify({ ...record, owner: app.owner }),
                    signal: AbortSignal.timeout(8000),
                });
                if (!response.ok) break;
                const saved = await response.json();
                if (!(app.history_page > 1)) serverRecords.set(saved.id, saved);
                write('sessions', localRecords().filter((item) => item.id !== saved.id));
                renderRecords();
            }
        } catch {
            // Keep the local queue so it can retry after a transient failure.
        } finally {
            syncing = false;
        }
    }

    function completeTimer() {
        const current = read('timer', timer);
        if (current.status !== 'running' || current.endsAt > Date.now()) {
            timer = current;
            return;
        }

        timer = current;
        if (timer.mode === 'focus') {
            const record = {
                id: timer.id,
                task: timer.task.trim(),
                minutes: timer.duration / 60_000,
                finished_at: new Date(timer.endsAt).toISOString(),
            };
            const records = localRecords();
            if (!records.some((item) => item.id === record.id)) write('sessions', [...records, record]);
        }
        timer = { ...timer, status: 'done', endsAt: null, remaining: 0 };
        saveTimer();
        chime();
        renderRecords();
        void syncSessions();
    }

    function tick() {
        if (timer.status === 'running' && Date.now() >= timer.endsAt) completeTimer();
        renderTimer();
        if (weekChart && renderedDay !== localDateKey(new Date())) renderRecords();
    }

    function timerId() {
        const values = crypto.getRandomValues(new Uint8Array(16));
        values[6] = (values[6] & 0x0f) | 0x40;
        values[8] = (values[8] & 0x3f) | 0x80;
        const id = Array.from(values, (part) => part.toString(16).padStart(2, '0')).join('');
        return [id.slice(0, 8), id.slice(8, 12), id.slice(12, 16), id.slice(16, 20), id.slice(20)].join('-');
    }

    if (timerCard) {
        query('[data-toggle]').addEventListener('click', () => {
            enableAudio();
            if (timer.status === 'running') {
                const remaining = timer.endsAt - Date.now();
                if (remaining <= 0) {
                    completeTimer();
                    return;
                }
                timer = { ...timer, status: 'paused', endsAt: null, remaining };
            } else {
                if (timer.status === 'done') timer = readyTimer(timer.mode === 'focus' ? 'short' : 'focus', timer.task);
                timer = { ...timer, status: 'running', endsAt: Date.now() + timer.remaining, id: timer.id ?? timerId() };
            }
            saveTimer();
        });
        resetButton.addEventListener('click', () => {
            tick();
            timer = readyTimer(timer.mode, timer.task);
            saveTimer();
        });
        for (const button of modeButtons) {
            button.addEventListener('click', () => {
                if (button.dataset.mode === timer.mode) return;
                timer = readyTimer(button.dataset.mode, timer.task);
                saveTimer();
            });
        }
        taskInput.addEventListener('input', () => {
            timer.task = taskInput.value;
            write('timer', timer);
        });
    }

    const settingsForm = query('[data-preferences-form]');
    if (guest && settingsForm) {
        for (const [key, value] of Object.entries(preferences)) {
            const input = settingsForm.elements[key];
            if (input.type === 'checkbox') input.checked = value;
            else input.value = value;
        }
        settingsForm.addEventListener('submit', (event) => {
            event.preventDefault();
            for (const key of Object.keys(preferences)) {
                const input = settingsForm.elements[key];
                if (input.type === 'checkbox') preferences[key] = input.checked;
                else if (input.type === 'number') preferences[key] = input.valueAsNumber;
                else preferences[key] = input.value;
            }
            const persisted = write('preferences', preferences);
            applyTheme();
            if (persisted) document.cookie = 'focustime_theme=' + preferences.theme + '; Path=/; Max-Age=31536000; SameSite=Lax';
            text(query('[data-preferences-status]'), persisted ? 'Настройки сохранены.' : 'Браузер не разрешил сохранить настройки.');
        });
    }

    moreHistory?.querySelector('button').addEventListener('click', () => {
        historyLimit += Number(list.dataset.limit);
        renderRecords();
    });

    window.addEventListener('storage', (event) => {
        if (event.key === storagePrefix + 'timer') {
            timer = read('timer', readyTimer());
            if (timer.status === 'ready') timer = readyTimer(timer.mode, timer.task);
            tick();
        }
        if (event.key === storagePrefix + 'sessions') {
            if (!guest && event.newValue && !(app.history_page > 1)) {
                for (const record of JSON.parse(event.newValue)) serverRecords.set(record.id, record);
            }
            renderRecords();
            void syncSessions();
        }
        if (guest && event.key === storagePrefix + 'preferences') {
            preferences = readPreferences();
            applyTheme();
            if (timer.status === 'ready') timer = readyTimer(timer.mode, timer.task);
            renderRecords();
            renderTimer();
        }
    });
    window.addEventListener('online', syncSessions);
    window.addEventListener('pageshow', (event) => {
        if (event.persisted) {
            timer = read('timer', readyTimer());
            preferences = readPreferences();
            applyTheme();
            if (timer.status === 'ready') timer = readyTimer(timer.mode, timer.task);
        }
        tick();
        renderRecords();
        void syncSessions();
    });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            tick();
            void syncSessions();
        }
    });
    setInterval(tick, 250);
    if (!guest) setInterval(syncSessions, 30_000);
    tick();
    renderRecords();
})();
