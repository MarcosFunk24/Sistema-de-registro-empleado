const STORAGE_KEY = 'jornada-asistencia-v1';
const form = document.querySelector('#attendance-form');
const nameInput = document.querySelector('#employee-name');
const cdiInput = document.querySelector('#employee-cdi');
const actionButton = document.querySelector('#attendance-action');
const actionLabel = document.querySelector('#action-label');
const formMessage = document.querySelector('#form-message');
const attendanceBody = document.querySelector('#attendance-body');
const emptyState = document.querySelector('#empty-state');
const searchInput = document.querySelector('#search-input');
const batchForm = document.querySelector('#batch-form');
const batchRows = document.querySelector('#batch-rows');
const batchCount = document.querySelector('#batch-count');
const batchSubmit = document.querySelector('#batch-submit');
const batchMessage = document.querySelector('#batch-message');

let records = [];
let storageReady = true;
let displayedDate = localDateKey(new Date());

function localDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatDate(dateKey) {
    const [year, month, day] = dateKey.split('-').map(Number);
    return new Intl.DateTimeFormat('es-PY', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    }).format(new Date(year, month - 1, day));
}

function formatTime(date) {
    return new Intl.DateTimeFormat('es-PY', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    }).format(date);
}

function isRecord(value) {
    return value !== null
        && typeof value === 'object'
        && typeof value.name === 'string'
        && typeof value.cdi === 'string'
        && /^\d{4}-\d{2}-\d{2}$/.test(value.date)
        && /^\d{2}:\d{2}$/.test(value.entry)
        && (value.exit === null || typeof value.exit === 'string');
}

function readRecords(value) {
    if (value === null) {
        return [];
    }

    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed) || !parsed.every(isRecord)) {
        throw new Error('Los datos guardados tienen un formato inválido.');
    }
    return parsed;
}

function setMessage(message, isError) {
    formMessage.textContent = message;
    formMessage.classList.toggle('error', Boolean(isError));
}

function setBatchMessage(message, isError) {
    batchMessage.textContent = message;
    batchMessage.classList.toggle('error', Boolean(isError));
}

function setStorageError(error) {
    storageReady = false;
    actionButton.disabled = true;
    batchSubmit.disabled = true;
    const message = `No se pudo acceder al almacenamiento local: ${error.message}`;
    setMessage(message, true);
    setBatchMessage(message, true);
}

function saveRecords(nextRecords) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextRecords));
    } catch (error) {
        const message = `No se pudo guardar el registro: ${error.message}`;
        setMessage(message, true);
        setBatchMessage(message, true);
        return false;
    }
    records = nextRecords;
    return true;
}

function currentEmployeeRecord(cdi) {
    const normalizedCdi = cdi.trim().toUpperCase();
    return records.find(record => record.date === localDateKey(new Date())
        && record.cdi.toUpperCase() === normalizedCdi);
}

function updateBatchCount() {
    const rows = Array.from(batchRows.querySelectorAll('.batch-row'));
    const count = rows.length;
    rows.forEach((row, index) => {
        const employeeNumber = index + 1;
        const inputs = row.querySelectorAll('input');
        inputs[0].setAttribute('aria-label', `Empleado ${employeeNumber}: nombre y apellido`);
        inputs[1].setAttribute('aria-label', `Empleado ${employeeNumber}: número de CDI`);
        const remove = row.querySelector('.remove-employee-button');
        remove.setAttribute('aria-label', `Quitar empleado ${employeeNumber}`);
    });
    batchCount.textContent = `${count} ${count === 1 ? 'empleado' : 'empleados'}`;
}

function addBatchRow(focusName) {
    const rowNumber = batchRows.children.length + 1;
    const row = document.createElement('div');
    const name = document.createElement('input');
    const cdi = document.createElement('input');
    const remove = document.createElement('button');

    row.className = 'batch-row';
    name.type = 'text';
    name.placeholder = 'Nombre y apellido';
    name.maxLength = 80;
    name.required = true;
    name.setAttribute('aria-label', `Empleado ${rowNumber}: nombre y apellido`);
    cdi.type = 'text';
    cdi.placeholder = 'Número de CDI';
    cdi.maxLength = 30;
    cdi.required = true;
    cdi.setAttribute('aria-label', `Empleado ${rowNumber}: número de CDI`);
    remove.type = 'button';
    remove.className = 'remove-employee-button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Quitar empleado ${rowNumber}`);
    remove.title = 'Quitar empleado';

    row.append(name, cdi, remove);
    batchRows.append(row);
    updateBatchCount();
    if (focusName) {
        name.focus();
    }
}

function updateActionButton() {
    if (!storageReady) {
        actionButton.disabled = true;
        return;
    }

    const cdi = cdiInput.value.trim();
    const existingRecord = cdi ? currentEmployeeRecord(cdi) : null;
    actionButton.disabled = Boolean(existingRecord && existingRecord.exit);
    actionLabel.textContent = existingRecord
        ? (existingRecord.exit ? 'Jornada completa' : 'Registrar salida')
        : 'Registrar entrada';
}

function makeCell(text, className) {
    const cell = document.createElement('td');
    cell.textContent = text;
    if (className) {
        cell.className = className;
    }
    return cell;
}

function renderRecord(record) {
    const row = document.createElement('tr');
    const employeeCell = document.createElement('td');
    const employee = document.createElement('div');
    const avatar = document.createElement('span');
    const name = document.createElement('span');
    const initials = record.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('');

    employee.className = 'employee-cell';
    avatar.className = 'employee-avatar';
    avatar.textContent = initials.toUpperCase();
    name.textContent = record.name;
    employee.append(avatar, name);
    employeeCell.append(employee);
    row.append(employeeCell);
    row.append(makeCell(record.cdi, 'cdi-value'));
    row.append(makeCell(formatDate(record.date)));
    row.append(makeCell(record.entry, 'time-value'));
    row.append(makeCell(record.exit || '—', 'time-value'));

    const statusCell = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = `status-badge ${record.exit ? 'status-complete' : 'status-active'}`;
    badge.textContent = record.exit ? 'Completa' : 'En jornada';
    statusCell.append(badge);
    row.append(statusCell);
    return row;
}

function render() {
    const today = localDateKey(new Date());
    const todayRecords = records.filter(record => record.date === today);
    document.querySelector('#today-count').textContent = String(todayRecords.length);
    document.querySelector('#active-count').textContent = String(todayRecords.filter(record => !record.exit).length);
    document.querySelector('#completed-count').textContent = String(todayRecords.filter(record => record.exit).length);

    const query = searchInput.value.trim().toLocaleLowerCase();
    const visibleRecords = records
        .filter(record => `${record.name} ${record.cdi}`.toLocaleLowerCase().includes(query))
        .sort((first, second) => second.date.localeCompare(first.date) || second.entry.localeCompare(first.entry));

    attendanceBody.replaceChildren(...visibleRecords.map(renderRecord));
    emptyState.hidden = visibleRecords.length > 0;
    document.querySelector('#empty-title').textContent = records.length === 0
        ? 'Todavía no hay registros'
        : 'No encontramos coincidencias';
    document.querySelector('#empty-description').textContent = records.length === 0
        ? 'Cuando registres una entrada, aparecerá aquí.'
        : 'Probá buscar con otro nombre o número de CDI.';
    document.querySelector('#record-count').textContent = `${visibleRecords.length} ${visibleRecords.length === 1 ? 'registro' : 'registros'}`;
    updateActionButton();
}

function updateDateAndClock() {
    const now = new Date();
    document.querySelector('#current-time').textContent = new Intl.DateTimeFormat('es-PY', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    }).format(now);
    document.querySelector('#current-date').textContent = new Intl.DateTimeFormat('es-PY', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    }).format(now);

    const newDate = localDateKey(now);
    if (newDate !== displayedDate) {
        displayedDate = newDate;
        setMessage('', false);
        render();
    }
}

form.addEventListener('submit', event => {
    event.preventDefault();
    setMessage('', false);

    if (!form.reportValidity()) {
        return;
    }

    const name = nameInput.value.trim();
    const cdi = cdiInput.value.trim().toUpperCase();
    if (!name || !cdi) {
        setMessage('Completá tu nombre y número de CDI para continuar.', true);
        return;
    }

    const existingRecord = currentEmployeeRecord(cdi);
    if (existingRecord && existingRecord.exit) {
        setMessage('Este CDI ya tiene una jornada completa registrada hoy.', true);
        updateActionButton();
        return;
    }

    const time = formatTime(new Date());
    let nextRecords;
    let successMessage;

    if (existingRecord) {
        nextRecords = records.map(record => record === existingRecord ? { ...record, exit: time } : record);
        successMessage = `Salida registrada a las ${time}. ¡Que tengas un buen descanso!`;
    } else {
        nextRecords = [...records, {
            name,
            cdi,
            date: localDateKey(new Date()),
            entry: time,
            exit: null
        }];
        successMessage = `Entrada registrada a las ${time}. ¡Buen comienzo!`;
    }

    if (saveRecords(nextRecords)) {
        render();
        setMessage(successMessage, false);
    }
});

batchForm.addEventListener('submit', event => {
    event.preventDefault();
    setBatchMessage('', false);

    if (!storageReady || !batchForm.reportValidity()) {
        return;
    }

    const employees = Array.from(batchRows.querySelectorAll('.batch-row')).map(row => {
        const inputs = row.querySelectorAll('input');
        return {
            name: inputs[0].value.trim(),
            cdi: inputs[1].value.trim().toUpperCase()
        };
    });

    if (employees.some(employee => !employee.name || !employee.cdi)) {
        setBatchMessage('Completá el nombre y el CDI de cada empleado.', true);
        return;
    }

    const date = localDateKey(new Date());
    const seenCdis = new Set();
    const errors = [];
    employees.forEach(employee => {
        if (seenCdis.has(employee.cdi)) {
            errors.push(`El CDI ${employee.cdi} está repetido en la carga.`);
        }
        seenCdis.add(employee.cdi);

        if (records.some(record => record.date === date && record.cdi.toUpperCase() === employee.cdi)) {
            errors.push(`El CDI ${employee.cdi} ya tiene un registro de hoy.`);
        }
    });

    if (errors.length > 0) {
        setBatchMessage(errors.join(' '), true);
        return;
    }

    const time = formatTime(new Date());
    const newRecords = employees.map(employee => ({
        ...employee,
        date,
        entry: time,
        exit: null
    }));

    if (saveRecords([...records, ...newRecords])) {
        render();
        setBatchMessage(`${employees.length} ${employees.length === 1 ? 'entrada registrada' : 'entradas registradas'} para hoy.`, false);
        batchRows.replaceChildren();
        addBatchRow();
        addBatchRow();
    }
});

document.querySelector('#add-employee').addEventListener('click', () => {
    setBatchMessage('', false);
    addBatchRow(true);
});

batchRows.addEventListener('click', event => {
    const removeButton = event.target.closest('.remove-employee-button');
    if (!removeButton) {
        return;
    }

    if (batchRows.children.length === 1) {
        setBatchMessage('Debe quedar al menos un empleado en la carga.', true);
        return;
    }

    removeButton.closest('.batch-row').remove();
    updateBatchCount();
    setBatchMessage('', false);
});

batchRows.addEventListener('input', () => setBatchMessage('', false));

nameInput.addEventListener('input', () => setMessage('', false));
cdiInput.addEventListener('input', () => {
    setMessage('', false);
    updateActionButton();
});
searchInput.addEventListener('input', render);

window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY) {
        return;
    }

    try {
        records = readRecords(event.newValue);
        storageReady = true;
        batchSubmit.disabled = false;
        setMessage('Los registros se actualizaron en otra pestaña.', false);
        render();
    } catch (error) {
        setStorageError(error);
    }
});

try {
    records = readRecords(localStorage.getItem(STORAGE_KEY));
    render();
} catch (error) {
    setStorageError(error);
}

addBatchRow();
addBatchRow();
updateDateAndClock();
window.setInterval(updateDateAndClock, 1000);
