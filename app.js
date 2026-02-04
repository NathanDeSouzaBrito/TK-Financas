// Organizador de Despesas Mensais
// Armazenamento local: salários por mês + despesas (única, parcelada, recorrente)

(function () {
  const LS_KEY = 'financeData.v1';
  const THEME_KEY = 'financeTheme.v1';

  const el = {
    monthPicker: document.getElementById('monthPicker'),
    salaryInput: document.getElementById('salaryInput'),
    saveSalaryBtn: document.getElementById('saveSalaryBtn'),
    applyForward: document.getElementById('applyForward'),
    salaryNote: document.getElementById('salaryNote'),

    expenseForm: document.getElementById('expenseForm'),
    expenseDesc: document.getElementById('expenseDesc'),
    expenseCategory: document.getElementById('expenseCategory'),
    expenseType: document.getElementById('expenseType'),
    expenseValue: document.getElementById('expenseValue'),
    installmentsField: document.getElementById('installmentsField'),
    installmentsCount: document.getElementById('installmentsCount'),
    recurringEndField: document.getElementById('recurringEndField'),
    recurringEnd: document.getElementById('recurringEnd'),
    expenseSubmitBtn: document.querySelector('#expenseForm .actions button[type="submit"]'),

    sumSalary: document.getElementById('sumSalary'),
    sumExpenses: document.getElementById('sumExpenses'),
    sumRemaining: document.getElementById('sumRemaining'),

    expensesTableBody: document.querySelector('#expensesTable tbody'),
    themeToggle: document.getElementById('themeToggle'),
    currentDate: document.getElementById('currentDate'),
    currentTime: document.getElementById('currentTime'),
    calendarGrid: document.getElementById('calendarGrid'),
    eventModal: document.getElementById('eventModal'),
    closeEventModal: document.getElementById('closeEventModal'),
    eventModalDate: document.getElementById('eventModalDate'),
    eventList: document.getElementById('eventList'),
    eventForm: document.getElementById('eventForm'),
    eventTitle: document.getElementById('eventTitle'),
    eventCategory: document.getElementById('eventCategory'),
    eventTime: document.getElementById('eventTime'),
    eventNote: document.getElementById('eventNote'),
    exportDataBtn: document.getElementById('exportDataBtn'),
    importFileInput: document.getElementById('importFileInput'),
  };

  // Chart.js
  let chart;
  const chartEl = document.getElementById('summaryChart');
  let categoryChart;
  const categoryChartEl = document.getElementById('categoryChart');

  // Utilitários
  const fmtBRL = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const clampNum = (n) => isNaN(n) ? 0 : Math.max(0, Number(n));
  const monthStr = (date = new Date()) => {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    return `${yyyy}-${mm}`;
  };
  const addMonths = (yyyyMM, delta) => {
    const [y, m] = yyyyMM.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${yy}-${mm}`;
  };
  const compareMonths = (a, b) => { // a < b => -1, a==b => 0, a > b => 1
    const [ay, am] = a.split('-').map(Number);
    const [by, bm] = b.split('-').map(Number);
    if (ay !== by) return ay < by ? -1 : 1;
    if (am !== bm) return am < bm ? -1 : (am > bm ? 1 : 0);
    return 0;
  };

  // Storage
  function getData() {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return { salaries: {}, expenses: [], events: {}, payments: {} };
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return { salaries: {}, expenses: [], events: {}, payments: {} };
      return {
        salaries: parsed.salaries || {},
        expenses: parsed.expenses || [],
        events: parsed.events || {},
        payments: parsed.payments || {},
      };
    } catch {
      return { salaries: {}, expenses: [], events: {}, payments: {} };
    }
  }
  function setData(data) { localStorage.setItem(LS_KEY, JSON.stringify(data)); }

  // Tema
  function getTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
  }
  function setTheme(theme) {
    localStorage.setItem(THEME_KEY, theme);
    applyTheme(theme);
  }
  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    if (el.themeToggle) el.themeToggle.checked = isDark;
  }

  // Salários
  function getSalary(month) {
    const { salaries } = getData();
    return clampNum(salaries[month] ?? 0);
  }
  function setSalary(month, amount, applyToNext12 = false) {
    const data = getData();
    data.salaries[month] = clampNum(amount);
    if (applyToNext12) {
      for (let i = 1; i <= 12; i++) {
        const m = addMonths(month, i);
        data.salaries[m] = clampNum(amount);
      }
    }
    setData(data);
  }

  // Despesas
  // Tipos:
  // - única: {type:'unica', description, category, amount, month}
  // - parcelada: {type:'parcelada', description, category, monthlyAmount, count, startMonth}
  // - recorrente: {type:'recorrente', description, category, monthlyAmount, startMonth, endMonth?}

  function addExpense(entry) {
    const data = getData();
    // id simples
    entry.id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    data.expenses.push(entry);
    setData(data);
  }
  function removeExpense(id) {
    const data = getData();
    data.expenses = data.expenses.filter(e => e.id !== id);
    setData(data);
  }

  function listExpensesForMonth(month) {
    const { expenses } = getData();
    const result = [];
    for (const e of expenses) {
      if (e.type === 'unica') {
        if (e.month === month) result.push({ ...e, displayAmount: e.amount });
      } else if (e.type === 'parcelada') {
        const start = e.startMonth;
        const idx = monthsBetween(start, month);
        if (idx >= 0 && idx < e.count) {
          result.push({ ...e, displayAmount: e.monthlyAmount });
        }
      } else if (e.type === 'recorrente') {
        const afterStart = compareMonths(month, e.startMonth) >= 0;
        const beforeEnd = !e.endMonth || compareMonths(month, e.endMonth) <= 0;
        if (afterStart && beforeEnd) {
          result.push({ ...e, displayAmount: e.monthlyAmount });
        }
      }
    }
    return result;
  }

  function monthsBetween(a, b) {
    const [ay, am] = a.split('-').map(Number);
    const [by, bm] = b.split('-').map(Number);
    return (by - ay) * 12 + (bm - am);
  }

  function sumExpensesForMonth(month) {
    return listExpensesForMonth(month).reduce((acc, e) => acc + clampNum(e.displayAmount), 0);
  }

  // Renderização
  function renderAll() {
    const month = el.monthPicker.value;
    const salary = getSalary(month);
    const expenses = sumExpensesForMonth(month);
    const remaining = salary - expenses;

    el.sumSalary.textContent = fmtBRL(salary);
    el.sumExpenses.textContent = fmtBRL(expenses);
    el.sumRemaining.textContent = fmtBRL(remaining);

    // Nota do salário
    el.salaryNote.textContent = salary > 0 ? `Salário definido para ${month}` : `Nenhum salário definido para ${month}`;

    // Preenche input salário com o valor do mês
    el.salaryInput.value = salary ? String(salary) : '';

    // Tabela
    renderTable(month);

    // Gráfico
    renderChart(salary, expenses, remaining);
    renderCategoryChart(month);

    // Calendário
    renderCalendar(month);
  }

  function renderTable(month) {
    const rows = listExpensesForMonth(month);
    el.expensesTableBody.innerHTML = '';
    for (const e of rows) {
      const tr = document.createElement('tr');
      const typeLabel = e.type === 'unica' ? 'Única' : e.type === 'parcelada' ? `Parcelada (${e.count}x)` : 'Recorrente';
      const paid = isPaid(month, e.id);
      if (paid) tr.classList.add('paid');
      tr.innerHTML = `
        <td>${escapeHtml(e.description)}</td>
        <td>${labelCategory(normalizeCategory(e.category))}</td>
        <td>${typeLabel}</td>
        <td>${fmtBRL(e.displayAmount)}</td>
        <td>
          <div class="row-actions">
            <button class="btn ${paid ? 'success' : 'mark-paid'}" data-paid-id="${e.id}" aria-pressed="${paid}">${paid ? 'Pago ✓' : 'Marcar pago'}</button>
            <button class="btn edit" data-edit-id="${e.id}">Editar</button>
            <button class="btn danger" data-id="${e.id}">Excluir</button>
          </div>
        </td>
      `;
      // Tornar a tabela responsiva: adicionar labels nas células para uso em CSS (mobile)
      try {
        const labels = ['Descrição', 'Categoria', 'Tipo', 'Valor', 'Ações'];
        const tds = tr.querySelectorAll('td');
        tds.forEach((td, i) => {
          td.setAttribute('data-label', labels[i] || '');
        });
      } catch (err) {
        // não bloquear renderização em caso de erro
      }
      const btnDel = tr.querySelector('button.btn.danger');
      const btnEdit = tr.querySelector('button[data-edit-id]');
      const btnPaid = tr.querySelector('button[data-paid-id]');
      if (btnDel) {
        btnDel.addEventListener('click', () => {
          removeExpense(e.id);
          renderAll();
        });
      }
      if (btnEdit) {
        btnEdit.addEventListener('click', () => {
          startEditExpense(e);
        });
      }
      if (btnPaid) {
        btnPaid.addEventListener('click', () => {
          const currentlyPaid = isPaid(month, e.id);
          setPaid(month, e.id, !currentlyPaid);
          renderAll();
        });
      }
      el.expensesTableBody.appendChild(tr);
    }
  }
  // Estado de edição
  let currentEditingId = null;
  let currentEditingMeta = { month: null, startMonth: null };

  function startEditExpense(entry) {
    currentEditingId = entry.id;
    currentEditingMeta = {
      month: entry.type === 'unica' ? entry.month : null,
      startMonth: entry.type !== 'unica' ? entry.startMonth : null,
    };
    // Preenche formulário
    el.expenseDesc.value = entry.description || '';
    el.expenseCategory.value = normalizeCategory(entry.category);
    el.expenseType.value = entry.type;
    toggleTypeFields(entry.type);
    if (entry.type === 'unica') {
      el.expenseValue.value = String(clampNum(entry.amount || entry.displayAmount || 0));
    } else if (entry.type === 'parcelada') {
      el.expenseValue.value = String(clampNum(entry.monthlyAmount || entry.displayAmount || 0));
      el.installmentsCount.value = entry.count || '';
    } else {
      el.expenseValue.value = String(clampNum(entry.monthlyAmount || entry.displayAmount || 0));
      el.recurringEnd.value = entry.endMonth || '';
    }
    if (el.expenseSubmitBtn) el.expenseSubmitBtn.textContent = 'Salvar alterações';
    // Foca no primeiro campo
    el.expenseDesc.focus();
  }


  // Eventos por dia (CRUD)
  function listEvents(dateStr) {
    const { events } = getData();
    return Array.isArray(events[dateStr]) ? events[dateStr] : [];
  }
  function addEvent(dateStr, ev) {
    const data = getData();
    const list = Array.isArray(data.events[dateStr]) ? data.events[dateStr] : [];
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    list.push({ id, ...ev });
    data.events[dateStr] = list;
    setData(data);
    return id;
  }
  function removeEvent(dateStr, id) {
    const data = getData();
    const list = Array.isArray(data.events[dateStr]) ? data.events[dateStr] : [];
    data.events[dateStr] = list.filter(e => e.id !== id);
    setData(data);
  }
  function formatDateISO(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth()+1).padStart(2,'0');
    const day = String(d.getDate()).padStart(2,'0');
    return `${y}-${m}-${day}`;
  }

  function renderChart(salary, expenses, remaining) {
    const data = {
      labels: ['Salário', 'Gastos', 'Sobra'],
      datasets: [{
        label: 'Resumo',
        data: [salary, expenses, Math.max(0, remaining)],
        backgroundColor: [
          'rgba(10, 95, 179, 0.6)',
          'rgba(185, 28, 28, 0.6)',
          'rgba(15, 118, 110, 0.6)'
        ],
        borderRadius: 8,
      }]
    };
    const options = {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { callback: (v) => fmtBRL(v) } },
      }
    };

    if (!chart) {
      chart = new Chart(chartEl, { type: 'bar', data, options });
    } else {
      chart.data = data;
      chart.options = options;
      chart.update();
    }
  }

  function renderCategoryChart(month) {
    if (!categoryChartEl) return;
    const totals = categoryTotalsForMonth(month);
    const cats = Object.keys(totals);
    const labels = cats.map(labelCategory);
    const values = cats.map(k => totals[k]);
    const colors = cats.map(categoryColor);

    const data = {
      labels,
      datasets: [{
        data: values,
        backgroundColor: colors,
        borderWidth: 0,
      }]
    };
    const options = { plugins: { legend: { position: 'bottom' } } };

    if (!categoryChart) {
      categoryChart = new Chart(categoryChartEl, { type: 'doughnut', data, options });
    } else {
      categoryChart.data = data;
      categoryChart.options = options;
      categoryChart.update();
    }
  }

  function normalizeCategory(cat) {
    return cat === 'poupanca' ? 'cartao_credito' : cat;
  }

  function categoryTotalsForMonth(month) {
    const rows = listExpensesForMonth(month);
    const totals = { contas: 0, lazer: 0, cartao_credito: 0, investimentos: 0, trabalho: 0, familia: 0, outros: 0 };
    for (const e of rows) {
      const catNorm = normalizeCategory(e.category);
      const valid = ['contas','lazer','cartao_credito','investimentos','trabalho','familia'];
      const key = valid.includes(catNorm) ? catNorm : 'outros';
      totals[key] += clampNum(e.displayAmount);
    }
    return totals;
  }

  function labelCategory(cat) {
    switch (cat) {
      case 'contas': return 'Contas';
      case 'lazer': return 'Lazer';
      case 'cartao_credito': return 'Cartão de Crédito';
      case 'poupanca': return 'Cartão de Crédito';
      case 'investimentos': return 'Investimentos';
      case 'trabalho': return 'Trabalho';
      case 'familia': return 'Família';
      default: return 'Outros';
    }
  }

  function categoryColor(cat) {
    switch (cat) {
      case 'contas': return 'rgba(10, 95, 179, 0.6)';       // azul
      case 'lazer': return 'rgba(234, 179, 8, 0.6)';        // âmbar
      case 'cartao_credito': return 'rgba(99, 102, 241, 0.6)';    // índigo
      case 'poupanca': return 'rgba(99, 102, 241, 0.6)';    // compatível
      case 'investimentos': return 'rgba(34, 197, 94, 0.6)';// verde
      case 'trabalho': return 'rgba(168, 85, 247, 0.6)';    // roxo
      case 'familia': return 'rgba(236, 72, 153, 0.6)';     // rosa
      default: return 'rgba(107, 114, 128, 0.6)';           // cinza
    }
  }

  // Pagamentos (por mês)
  function isPaid(month, id) {
    const { payments } = getData();
    const list = payments[month];
    return Array.isArray(list) ? list.includes(id) : false;
  }
  function setPaid(month, id, state) {
    const data = getData();
    if (!Array.isArray(data.payments[month])) data.payments[month] = [];
    const list = data.payments[month];
    const idx = list.indexOf(id);
    if (state) {
      if (idx === -1) list.push(id);
    } else {
      if (idx !== -1) list.splice(idx, 1);
    }
    setData(data);
  }

  function escapeHtml(s) {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(s).replace(/[&<>"']/g, c => map[c]);
  }

  // Export / Import JSON (backup)
  function isValidBackup(obj) {
    return obj && typeof obj === 'object' && ('salaries' in obj) && ('expenses' in obj) && ('events' in obj) && ('payments' in obj);
  }

  function exportData() {
    try {
      const data = getData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const now = new Date();
      const stamp = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;
      a.href = url;
      a.download = `finance-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert('Erro ao exportar dados: ' + (err && err.message ? err.message : String(err)));
    }
  }

  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(reader.result);
        if (!isValidBackup(parsed)) return alert('Arquivo inválido: formato de backup não reconhecido.');
        // Override storage
        setData(parsed);
        renderAll();
        alert('Importação concluída com sucesso.');
      } catch (err) {
        alert('Erro ao ler arquivo JSON: ' + (err && err.message ? err.message : String(err)));
      }
    };
    reader.onerror = function () { alert('Erro ao ler o arquivo.'); };
    reader.readAsText(file);
  }

  // Eventos
  el.monthPicker.addEventListener('change', renderAll);

  el.saveSalaryBtn.addEventListener('click', () => {
    const month = el.monthPicker.value;
    const amount = clampNum(parseFloat(el.salaryInput.value));
    setSalary(month, amount, el.applyForward.checked);
    renderAll();
  });

  el.expenseType.addEventListener('change', () => {
    const t = el.expenseType.value;
    toggleTypeFields(t);
  });

  el.expenseForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const month = el.monthPicker.value;

    const description = el.expenseDesc.value.trim();
    const category = el.expenseCategory.value;
    const type = el.expenseType.value;
    const value = clampNum(parseFloat(el.expenseValue.value));

    if (!description || !value) return;

    if (!currentEditingId) {
      // Adição normal
      if (type === 'unica') {
        addExpense({ type, description, category, amount: value, month });
      } else if (type === 'parcelada') {
        const count = parseInt(el.installmentsCount.value, 10);
        if (!count || count < 2) return alert('Informe o número de parcelas (mínimo 2).');
        addExpense({ type, description, category, monthlyAmount: value, count, startMonth: month });
      } else if (type === 'recorrente') {
        const endMonth = el.recurringEnd.value || null;
        if (endMonth && compareMonths(endMonth, month) < 0) return alert('O fim não pode ser anterior ao início.');
        addExpense({ type, description, category, monthlyAmount: value, startMonth: month, endMonth });
      }
    } else {
      // Edição
      const data = getData();
      const idx = data.expenses.findIndex(x => x.id === currentEditingId);
      if (idx === -1) return;
      const id = currentEditingId;
      if (type === 'unica') {
        const monthOrig = currentEditingMeta.month || month;
        data.expenses[idx] = { id, type, description, category, amount: value, month: monthOrig };
      } else if (type === 'parcelada') {
        const count = parseInt(el.installmentsCount.value, 10);
        if (!count || count < 2) return alert('Informe o número de parcelas (mínimo 2).');
        const start = currentEditingMeta.startMonth || month;
        data.expenses[idx] = { id, type, description, category, monthlyAmount: value, count, startMonth: start };
      } else if (type === 'recorrente') {
        const endMonth = el.recurringEnd.value || null;
        const start = currentEditingMeta.startMonth || month;
        if (endMonth && compareMonths(endMonth, start) < 0) return alert('O fim não pode ser anterior ao início.');
        data.expenses[idx] = { id, type, description, category, monthlyAmount: value, startMonth: start, endMonth };
      }
      setData(data);
    }

    // Limpa / finaliza
    currentEditingId = null;
    currentEditingMeta = { month: null, startMonth: null };
    if (el.expenseSubmitBtn) el.expenseSubmitBtn.textContent = 'Adicionar';
    el.expenseForm.reset();
    toggleTypeFields('unica');
    renderAll();
  });

  // Toggle de tema
  if (el.themeToggle) {
    el.themeToggle.addEventListener('change', () => {
      setTheme(el.themeToggle.checked ? 'dark' : 'light');
    });
  }

  // Ações do modal
  if (el.closeEventModal) {
    el.closeEventModal.addEventListener('click', closeEventModal);
  }
  if (el.eventModal) {
    const backdrop = el.eventModal.querySelector('.modal-backdrop');
    if (backdrop) backdrop.addEventListener('click', closeEventModal);
  }
  if (el.eventForm) {
    el.eventForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!currentEventDate) return;
      const title = el.eventTitle.value.trim();
      const category = el.eventCategory.value;
      const time = el.eventTime.value || null;
      const note = el.eventNote.value.trim() || null;
      if (!title) return;
      addEvent(currentEventDate, { title, category, time, note });
      el.eventForm.reset();
      renderEventList(currentEventDate);
      renderCalendar(el.monthPicker.value);
    });
  }

  // (Voz removida a pedido do usuário)

  // Boas-vindas: dispensar card
  (function () {
    const welcomeCard = document.getElementById('welcomeCard');
    const dismissWelcome = document.getElementById('dismissWelcome');
    if (welcomeCard && dismissWelcome) {
      dismissWelcome.addEventListener('click', () => {
        welcomeCard.classList.add('hidden');
      });
    }
  })();

  // Relógio em tempo real
  let lastClockDay = null;
  function renderClock() {
    const now = new Date();
    const dateStr = now.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
    const dateNice = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
    const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    if (el.currentDate) el.currentDate.textContent = dateNice;
    if (el.currentTime) el.currentTime.textContent = timeStr;
    const d = now.getDate();
    if (lastClockDay !== d) {
      lastClockDay = d;
      // Em virada de dia, re-renderiza calendário
      renderCalendar(el.monthPicker.value);
    }
  }

  function renderCalendar(month) {
    if (!el.calendarGrid) return;
    const [y, m] = month.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const startDow = first.getDay(); // 0=Dom ... 6=Sáb
    const startDate = new Date(y, m - 1, 1 - startDow);
    const days = [];
    for (let i = 0; i < 42; i++) { // 6 semanas
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      const inMonth = d.getMonth() === (m - 1);
      const today = isSameDay(d, new Date());
      const dateStr = formatDateISO(d);
      const evCount = listEvents(dateStr).length;
      days.push({ d, inMonth, today, dateStr, evCount });
    }
    el.calendarGrid.innerHTML = '';
    for (const { d, inMonth, today, dateStr, evCount } of days) {
      const cell = document.createElement('div');
      cell.className = 'calendar-day' + (inMonth ? '' : ' outside') + (today ? ' today' : '') + (evCount ? ' has-events' : '');
      cell.textContent = String(d.getDate());
      if (evCount) {
        const count = document.createElement('span');
        count.className = 'event-count';
        count.textContent = String(evCount);
        cell.appendChild(count);
      }
      cell.title = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
      cell.addEventListener('click', () => openEventModal(dateStr));
      el.calendarGrid.appendChild(cell);
    }
  }

  function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  // Modal de eventos
  let currentEventDate = null;
  function openEventModal(dateStr) {
    currentEventDate = dateStr;
    if (!el.eventModal) return;
    el.eventModalDate.textContent = new Date(dateStr + 'T00:00:00').toLocaleDateString('pt-BR', { weekday:'long', day:'2-digit', month:'long', year:'numeric' });
    renderEventList(dateStr);
    el.eventModal.classList.remove('hidden');
    el.eventModal.setAttribute('aria-hidden','false');
  }
  function closeEventModal() {
    if (!el.eventModal) return;
    el.eventModal.classList.add('hidden');
    el.eventModal.setAttribute('aria-hidden','true');
    currentEventDate = null;
    if (el.eventForm) el.eventForm.reset();
  }
  function renderEventList(dateStr) {
    if (!el.eventList) return;
    const items = listEvents(dateStr);
    if (!items.length) {
      el.eventList.innerHTML = '<div class="event-item"><span class="event-meta">Nenhum evento para este dia.</span></div>';
      return;
    }
    el.eventList.innerHTML = '';
    for (const e of items) {
      const row = document.createElement('div');
      row.className = 'event-item';
      const timeText = e.time ? ` • ${e.time}` : '';
      const noteText = e.note ? ` — ${escapeHtml(e.note)}` : '';
      row.innerHTML = `
        <div>
          <strong>${escapeHtml(e.title)}</strong>
          <span class="event-meta"> (${labelEventCategory(e.category)}${timeText})${noteText}</span>
        </div>
        <div class="event-actions">
          <button class="btn danger" data-id="${e.id}">Excluir</button>
        </div>
      `;
      row.querySelector('button').addEventListener('click', () => {
        removeEvent(dateStr, e.id);
        renderEventList(dateStr);
        renderCalendar(el.monthPicker.value);
      });
      el.eventList.appendChild(row);
    }
  }
  function labelEventCategory(cat) {
    switch (cat) {
      case 'conta': return 'Conta';
      case 'vencimento': return 'Vencimento';
      default: return 'Nota';
    }
  }

  function toggleTypeFields(t) {
    if (t === 'parcelada') {
      el.installmentsField.classList.remove('hidden');
      el.recurringEndField.classList.add('hidden');
    } else if (t === 'recorrente') {
      el.installmentsField.classList.add('hidden');
      el.recurringEndField.classList.remove('hidden');
    } else {
      el.installmentsField.classList.add('hidden');
      el.recurringEndField.classList.add('hidden');
    }
  }

  // Inicialização
  function init() {
    el.monthPicker.value = monthStr(new Date());
    applyTheme(getTheme());
    toggleTypeFields(el.expenseType.value);
    renderAll();
    // Inicia relógio
    renderClock();
    setInterval(renderClock, 1000);

    // Export / Import handlers
    if (el.exportDataBtn) {
      el.exportDataBtn.addEventListener('click', exportData);
    }
    if (el.importFileInput) {
      el.importFileInput.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (f) handleImportFile(f);
        // reset input so same file can be chosen again
        e.target.value = '';
      });
    }
  }

  init();
})();
