
/* =========================================
   BANKTOUR — MAIN APPLICATION
   Excursion catalogue
   User cabinet
   Admin panel
   Email sending
========================================= */

if (!window.supabase || !window.BANKTOUR_CONFIG) {
  throw new Error('BankTour: Supabase или config.js не подключены.');
}

const { createClient } = window.supabase;
const config = window.BANKTOUR_CONFIG;

if (!config.SUPABASE_URL || !config.SUPABASE_ANON_KEY) {
  throw new Error('BankTour: проверьте настройки Supabase в config.js.');
}

const client = createClient(
  config.SUPABASE_URL,
  config.SUPABASE_ANON_KEY
);

/* =========================================
   DOM ELEMENTS
========================================= */

const authArea = document.getElementById('authArea');
const requestArea = document.getElementById('requestArea');
const cabinetSection = document.getElementById('cabinetSection');
const requestsList = document.getElementById('requestsList');
const message = document.getElementById('result');

const dateInput = document.getElementById('preferredDate');
const timeInput = document.getElementById('preferredTime');

const configNotice = document.getElementById('configNotice');

const excursionSelect = document.getElementById('excursionSelect');
const excursionDescription = document.getElementById('excursionDescription');
const officialExcursionLink = document.getElementById('officialExcursionLink');
const excursionsCatalog = document.getElementById('excursionsCatalog');

if (configNotice) {
  configNotice.hidden = true;
}

/* =========================================
   APPLICATION STATE
========================================= */

let authMode = 'signup';
let currentUser = null;
let isAdmin = false;

let adminSection = null;
let adminRequestsList = null;
let adminMessage = null;

let excursions = [];
let excursionsLoaded = false;

const excursionMap = new Map();

/* =========================================
   STATUSES
========================================= */

const statusInfo = {
  saved: {
    text: 'Сохранена · ожидает отправки',
    color: 'yellow'
  },
  email_sent: {
    text: 'Отправлена в музей',
    color: 'yellow'
  },
  awaiting_reply: {
    text: 'На рассмотрении',
    color: 'yellow'
  },
  confirmed: {
    text: 'Одобрена',
    color: 'green'
  },
  declined: {
    text: 'Отклонена',
    color: 'red'
  },
  error: {
    text: 'Ошибка отправки',
    color: 'red'
  }
};

const availableStatuses = [
  'saved',
  'email_sent',
  'awaiting_reply',
  'confirmed',
  'declined',
  'error'
];

/* =========================================
   MESSAGES
========================================= */

function showMessage(text, success = false) {
  if (!message) return;

  message.hidden = false;
  message.textContent = text;

  message.className = success
    ? 'notice notice-success'
    : 'notice notice-warn';
}

function showAdminMessage(text, success = false) {
  if (!adminMessage) return;

  adminMessage.hidden = false;
  adminMessage.textContent = text;

  adminMessage.className = success
    ? 'notice notice-success'
    : 'notice notice-warn';
}

/* =========================================
   DATE
========================================= */

function updateMinimumDate() {
  if (!dateInput) return;

  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  dateInput.min = `${year}-${month}-${day}`;
}

function formatDate(value) {
  if (!value) return 'Не указана';

  const parts = value.split('-');

  if (parts.length !== 3) return value;

  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

function formatDateTime(value) {
  if (!value) return 'Не указано';

  return new Date(value).toLocaleString('ru-RU');
}

/* =========================================
   EXCURSION CATALOGUE
========================================= */

function getExcursionName(excursionId) {
  if (!excursionId) return 'Экскурсия не указана';

  const excursion = excursionMap.get(excursionId);

  return excursion?.name || 'Экскурсия';
}

function renderExcursionDetails() {
  if (!excursionSelect) return;

  const selectedId = excursionSelect.value;
  const excursion = excursionMap.get(selectedId);

  if (!excursion) {
    if (excursionDescription) {
      excursionDescription.textContent =
        'Выберите программу, чтобы увидеть подробности.';
    }

    if (officialExcursionLink) {
      officialExcursionLink.hidden = true;
    }

    return;
  }

  if (excursionDescription) {
    excursionDescription.textContent =
      `Продолжительность: ${excursion.duration_minutes} минут. ` +
      `Аудитория: ${excursion.audience}.`;
  }

  if (officialExcursionLink) {
    officialExcursionLink.href = excursion.official_url;
    officialExcursionLink.hidden = false;
  }
}

function renderExcursionsCatalog() {
  if (!excursionsCatalog) return;

  excursionsCatalog.replaceChildren();

  if (!excursions.length) {
    const empty = document.createElement('p');
    empty.className = 'catalog-loading';
    empty.textContent = 'Сейчас нет доступных экскурсий.';
    excursionsCatalog.appendChild(empty);
    return;
  }

  excursions.forEach((excursion) => {
    const card = document.createElement('article');
    card.className = 'excursion-card';

    const icon = document.createElement('div');
    icon.className = 'excursion-card-icon';
    icon.textContent = '₽';

    const title = document.createElement('h3');
    title.textContent = excursion.name;

    const duration = document.createElement('p');
    duration.textContent =
      `Продолжительность: ${excursion.duration_minutes} минут`;

    const audience = document.createElement('p');
    audience.textContent =
      `Аудитория: ${excursion.audience}`;

    const link = document.createElement('a');
    link.className = 'official-link';
    link.href = excursion.official_url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Подробнее на сайте музея ↗';

    const chooseButton = document.createElement('button');
    chooseButton.type = 'button';
    chooseButton.className = 'button button-primary';
    chooseButton.textContent = 'Выбрать экскурсию';

    chooseButton.addEventListener('click', () => {
      if (!excursionSelect) return;

      excursionSelect.value = excursion.id;
      renderExcursionDetails();

      document.getElementById('request')?.scrollIntoView({
        behavior: 'smooth'
      });

      excursionSelect.focus();
    });

    card.append(
      icon,
      title,
      duration,
      audience,
      link,
      chooseButton
    );

    excursionsCatalog.appendChild(card);
  });
}

async function loadExcursions() {
  if (!excursionSelect) return;

  excursionSelect.innerHTML =
    '<option value="">Загружаем каталог...</option>';

  if (excursionsCatalog) {
    excursionsCatalog.textContent = 'Загружаем каталог экскурсий...';
  }

  const { data, error } = await client
    .from('excursions')
    .select(
      'id, slug, name, duration_minutes, audience, official_url, is_active'
    )
    .eq('is_active', true)
    .order('name', { ascending: true });

  if (error) {
    console.error('Ошибка загрузки каталога:', error);

    excursionSelect.innerHTML =
      '<option value="">Каталог временно недоступен</option>';

    if (excursionDescription) {
      excursionDescription.textContent =
        'Не удалось загрузить каталог. Проверьте, выполнена ли SQL-миграция таблицы excursions.';
    }

    if (excursionsCatalog) {
      excursionsCatalog.textContent =
        'Каталог пока недоступен. Необходимо выполнить SQL-миграцию в Supabase.';
    }

    excursionsLoaded = false;
    return;
  }

  excursions = data || [];
  excursionMap.clear();

  excursions.forEach((excursion) => {
    excursionMap.set(excursion.id, excursion);
  });

  excursionSelect.replaceChildren();

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Выберите экскурсию';
  excursionSelect.appendChild(placeholder);

  excursions.forEach((excursion) => {
    const option = document.createElement('option');
    option.value = excursion.id;
    option.textContent = excursion.name;

    excursionSelect.appendChild(option);
  });

  excursionsLoaded = true;

  renderExcursionsCatalog();
  renderExcursionDetails();
}

/* =========================================
   AUTH TABS
========================================= */

function setAuthMode(mode) {
  authMode = mode;

  document.querySelectorAll('.tab').forEach((tab) => {
    tab.classList.toggle(
      'active',
      tab.dataset.mode === mode
    );
  });

  const submitButton = document.getElementById('authSubmit');
  const passwordInput = document.getElementById('authPassword');

  if (submitButton) {
    submitButton.textContent =
      mode === 'signup' ? 'Создать аккаунт' : 'Войти';
  }

  if (passwordInput) {
    passwordInput.autocomplete =
      mode === 'signup' ? 'new-password' : 'current-password';
  }
}

/* =========================================
   RETRY SENDING EXISTING REQUEST
========================================= */

async function retryRequestEmail(requestId, button) {
  if (!currentUser) {
    showMessage('Сначала войдите в аккаунт.');
    return;
  }

  button.disabled = true;
  button.textContent = 'Отправляем...';

  try {
    const { data, error } = await client.functions.invoke(
      'send-group-request',
      {
        body: {
          request_id: requestId
        }
      }
    );

    if (error) {
      console.error('Ошибка повторной отправки:', error);

      showMessage(
        'Не удалось подтвердить отправку. Проверьте журналы функции. Не повторяйте отправку до проверки.'
      );

      return;
    }

    if (data?.error) {
      console.error('Ошибка Edge Function:', data.error);

      if (data.email_accepted === true) {
        showMessage(
          'Письмо передано почтовому серверу, но статус заявки не обновился. Не отправляйте повторно.'
        );
      } else {
        showMessage(data.error);
      }

      return;
    }

    if (data?.success || data?.already_sent) {
      showMessage(
        data.already_sent
          ? 'Письмо по этой заявке уже отправлено.'
          : 'Письмо успешно передано почтовому серверу!',
        true
      );

      await loadRequests();

      if (isAdmin) {
        await loadAdminRequests();
      }

      return;
    }

    showMessage(
      'Не удалось подтвердить результат отправки. Не повторяйте попытку до проверки.'
    );

  } catch (error) {
    console.error('Ошибка отправки:', error);

    showMessage('Ошибка отправки: ' + error.message);

  } finally {
    button.disabled = false;
    button.textContent = 'Повторить отправку';
  }
}

/* =========================================
   USER REQUEST CARD
========================================= */

function createRequestCard(request) {
  const card = document.createElement('article');
  card.className = 'request-card';

  const top = document.createElement('div');
  top.className = 'request-card-top';

  const title = document.createElement('h3');
  title.textContent = getExcursionName(request.excursion_id);

  const status = statusInfo[request.status] || {
    text: request.status || 'Неизвестен',
    color: 'yellow'
  };

  const badge = document.createElement('span');
  badge.className = `status-badge status-${status.color}`;

  const dot = document.createElement('span');
  dot.className = 'status-dot';

  const statusText = document.createElement('span');
  statusText.textContent = status.text;

  badge.append(dot, statusText);
  top.append(title, badge);

  const details = document.createElement('div');
  details.className = 'request-details';

  const fields = [
    ['Дата экскурсии', formatDate(request.preferred_date)],
    ['Время', request.preferred_time || 'Не указано'],
    ['Количество человек', request.group_size ?? 'Не указано']
  ];

  fields.forEach(([label, value]) => {
    const item = document.createElement('div');
    item.className = 'request-detail';

    const caption = document.createElement('span');
    caption.textContent = label;

    const content = document.createElement('strong');
    content.textContent = String(value);

    item.append(caption, content);
    details.appendChild(item);
  });

  const number = document.createElement('small');
  number.className = 'request-number';
  number.textContent = `Номер заявки: ${request.id}`;

  card.append(top, details, number);

  if (['saved', 'error'].includes(request.status)) {
    const retryButton = document.createElement('button');

    retryButton.type = 'button';
    retryButton.className = 'btn btn-primary';
    retryButton.textContent = 'Повторить отправку';

    retryButton.addEventListener('click', () => {
      const confirmed = confirm(
        'Отправить эту заявку в музей? Письмо будет отправлено на настоящий адрес музея.'
      );

      if (confirmed) {
        retryRequestEmail(request.id, retryButton);
      }
    });

    card.appendChild(retryButton);
  }

  return card;
}

/* =========================================
   LOAD USER REQUESTS
========================================= */

async function loadRequests() {
  if (!requestsList || !currentUser) return;

  requestsList.replaceChildren();

  const loading = document.createElement('p');
  loading.className = 'requests-message';
  loading.textContent = 'Загружаем ваши заявки...';

  requestsList.appendChild(loading);

  const { data, error } = await client
    .from('group_requests')
    .select(
      'id, excursion_id, preferred_date, preferred_time, group_size, status, created_at'
    )
    .order('created_at', { ascending: false });

  if (error) {
    requestsList.textContent =
      'Не удалось загрузить заявки: ' + error.message;
    return;
  }

  requestsList.replaceChildren();

  if (!data || data.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'requests-message';
    empty.textContent = 'У вас пока нет сохранённых заявок.';

    requestsList.appendChild(empty);
    return;
  }

  data.forEach((request) => {
    requestsList.appendChild(createRequestCard(request));
  });
}

/* =========================================
   CREATE ADMIN PANEL
========================================= */

function createAdminPanel() {
  if (adminSection) return;

  adminSection = document.createElement('section');
  adminSection.id = 'adminSection';
  adminSection.className = 'panel cabinet-card';
  adminSection.hidden = true;

  const heading = document.createElement('div');
  heading.className = 'cabinet-heading';

  const titleBlock = document.createElement('div');

  const title = document.createElement('h2');
  title.textContent = 'Панель администратора';

  const subtitle = document.createElement('p');
  subtitle.textContent = 'Управление заявками BankTour';

  titleBlock.append(title, subtitle);

  const icon = document.createElement('div');
  icon.className = 'cabinet-icon';
  icon.textContent = '⚙';

  heading.append(titleBlock, icon);

  const toolbar = document.createElement('div');
  toolbar.className = 'cabinet-toolbar';

  const refreshButton = document.createElement('button');
  refreshButton.type = 'button';
  refreshButton.className = 'btn btn-secondary';
  refreshButton.textContent = 'Обновить заявки';

  refreshButton.addEventListener('click', loadAdminRequests);

  toolbar.appendChild(refreshButton);

  adminMessage = document.createElement('div');
  adminMessage.className = 'notice';
  adminMessage.hidden = true;

  adminRequestsList = document.createElement('div');
  adminRequestsList.id = 'adminRequestsList';

  adminSection.append(
    heading,
    toolbar,
    adminMessage,
    adminRequestsList
  );

  cabinetSection.insertAdjacentElement('afterend', adminSection);
}

/* =========================================
   ADMIN REQUEST CARD
========================================= */

function createAdminRequestCard(request) {
  const card = document.createElement('article');
  card.className = 'request-card admin-request-card';

  const top = document.createElement('div');
  top.className = 'request-card-top';

  const title = document.createElement('h3');
  title.textContent = getExcursionName(request.excursion_id);

  const status = statusInfo[request.status] || {
    text: request.status || 'Неизвестен',
    color: 'yellow'
  };

  const badge = document.createElement('span');
  badge.className = `status-badge status-${status.color}`;

  const dot = document.createElement('span');
  dot.className = 'status-dot';

  const statusText = document.createElement('span');
  statusText.textContent = status.text;

  badge.append(dot, statusText);
  top.append(title, badge);

  const details = document.createElement('div');
  details.className = 'request-details';

  const fields = [
    ['ФИО', request.full_name],
    ['Телефон', request.phone],
    ['Организация', request.organization],
    ['Email для связи', request.contact_email],
    ['Дата экскурсии', formatDate(request.preferred_date)],
    ['Время', request.preferred_time],
    ['Количество человек', request.group_size],
    ['Дата создания', formatDateTime(request.created_at)]
  ];

  fields.forEach(([label, value]) => {
    const item = document.createElement('div');
    item.className = 'request-detail';

    const caption = document.createElement('span');
    caption.textContent = label;

    const content = document.createElement('strong');
    content.textContent =
      value === null || value === undefined || value === ''
        ? 'Не указано'
        : String(value);

    item.append(caption, content);
    details.appendChild(item);
  });

  const number = document.createElement('small');
  number.className = 'request-number';
  number.textContent = `Номер заявки: ${request.id}`;

  const userId = document.createElement('small');
  userId.className = 'request-number';
  userId.textContent = `ID пользователя: ${request.user_id}`;

  const controls = document.createElement('div');
  controls.className = 'admin-status-controls';

  const label = document.createElement('label');
  label.textContent = 'Изменить статус:';

  const select = document.createElement('select');
  select.className = 'admin-status-select';

  availableStatuses.forEach((statusValue) => {
    const option = document.createElement('option');

    option.value = statusValue;
    option.textContent = statusInfo[statusValue].text;

    if (statusValue === request.status) {
      option.selected = true;
    }

    select.appendChild(option);
  });

  const saveButton = document.createElement('button');
  saveButton.type = 'button';
  saveButton.className = 'btn btn-primary';
  saveButton.textContent = 'Сохранить статус';

  saveButton.addEventListener('click', async () => {
    await updateRequestStatus(
      request.id,
      select.value,
      saveButton
    );
  });

  controls.append(label, select, saveButton);

  card.append(
    top,
    details,
    number,
    userId,
    controls
  );

  return card;
}

/* =========================================
   LOAD ALL ADMIN REQUESTS
========================================= */

async function loadAdminRequests() {
  if (!isAdmin || !adminRequestsList) return;

  adminRequestsList.replaceChildren();

  const loading = document.createElement('p');
  loading.className = 'requests-message';
  loading.textContent = 'Загружаем все заявки...';

  adminRequestsList.appendChild(loading);

  const { data, error } = await client
    .from('group_requests')
    .select(
      'id, user_id, excursion_id, full_name, phone, organization, contact_email, group_size, preferred_date, preferred_time, status, created_at'
    )
    .order('created_at', { ascending: false });

  if (error) {
    adminRequestsList.textContent =
      'Ошибка загрузки заявок: ' + error.message;

    showAdminMessage(
      'Не удалось загрузить заявки. Проверьте права Supabase.'
    );

    return;
  }

  adminRequestsList.replaceChildren();

  if (!data || data.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'requests-message';
    empty.textContent = 'Пока нет ни одной заявки.';

    adminRequestsList.appendChild(empty);
    return;
  }

  data.forEach((request) => {
    adminRequestsList.appendChild(
      createAdminRequestCard(request)
    );
  });

  showAdminMessage(
    `Всего заявок: ${data.length}`,
    true
  );
}

/* =========================================
   UPDATE REQUEST STATUS
========================================= */

async function updateRequestStatus(requestId, newStatus, button) {
  if (!isAdmin) {
    showAdminMessage('Недостаточно прав.');
    return;
  }

  if (!availableStatuses.includes(newStatus)) {
    showAdminMessage('Недопустимый статус.');
    return;
  }

  button.disabled = true;
  button.textContent = 'Сохраняем...';

  const { error } = await client
    .from('group_requests')
    .update({
      status: newStatus
    })
    .eq('id', requestId);

  button.disabled = false;
  button.textContent = 'Сохранить статус';

  if (error) {
    showAdminMessage(
      'Не удалось изменить статус: ' + error.message
    );
    return;
  }

  showAdminMessage('Статус заявки успешно изменён.', true);

  await loadAdminRequests();
  await loadRequests();
}

/* =========================================
   SHOW ADMIN PANEL
========================================= */

async function showAdminPanel() {
  createAdminPanel();

  adminSection.hidden = false;

  await loadAdminRequests();
}

/* =========================================
   CHECK USER AND ADMIN RIGHTS
========================================= */

async function checkUser() {
  const { data, error } = await client.auth.getSession();

  if (error) {
    showMessage('Ошибка проверки аккаунта: ' + error.message);
    return;
  }

  const user = data.session?.user || null;

  currentUser = user;
  isAdmin = false;

  authArea.hidden = Boolean(user);
  requestArea.hidden = !user;
  cabinetSection.hidden = !user;

  if (!user) {
    if (adminSection) {
      adminSection.hidden = true;
    }

    return;
  }

  const userEmail = document.getElementById('userEmail');

  if (userEmail) {
    userEmail.textContent = user.email;
  }

  await loadRequests();

  const { data: adminRecord, error: adminError } = await client
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (adminError) {
    console.error(
      'Ошибка проверки администратора:',
      adminError.message
    );

    if (adminSection) {
      adminSection.hidden = true;
    }

    return;
  }

  if (adminRecord) {
    isAdmin = true;
    await showAdminPanel();
  } else if (adminSection) {
    adminSection.hidden = true;
  }
}

/* =========================================
   INITIALIZATION
========================================= */

updateMinimumDate();

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    setAuthMode(tab.dataset.mode);
  });
});

if (excursionSelect) {
  excursionSelect.addEventListener('change', renderExcursionDetails);
}

/* =========================================
   REGISTRATION AND LOGIN
========================================= */

document.getElementById('authForm').addEventListener(
  'submit',
  async (event) => {
    event.preventDefault();

    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;
    const button = document.getElementById('authSubmit');

    button.disabled = true;

    try {
      if (authMode === 'signup') {
        const { data, error } = await client.auth.signUp({
          email,
          password
        });

        if (error) throw error;

        if (data.session) {
          showMessage('Регистрация успешна!', true);
          await checkUser();
        } else {
          showMessage(
            'Регистрация успешна! Подтвердите почту, затем войдите.',
            true
          );
        }
      } else {
        const { error } = await client.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;

        showMessage('Вы успешно вошли!', true);
        await checkUser();
      }
    } catch (error) {
      showMessage('Ошибка: ' + error.message);
    } finally {
      button.disabled = false;
    }
  }
);

/* =========================================
   LOGOUT
========================================= */

document.getElementById('logoutBtn').addEventListener(
  'click',
  async () => {
    const { error } = await client.auth.signOut();

    if (error) {
      showMessage('Ошибка выхода: ' + error.message);
      return;
    }

    currentUser = null;
    isAdmin = false;

    await checkUser();

    showMessage('Вы вышли из аккаунта.', true);
  }
);

/* =========================================
   CREATE GROUP REQUEST + SEND EMAIL
========================================= */

document.getElementById('requestForm').addEventListener(
  'submit',
  async (event) => {
    event.preventDefault();

    const { data: sessionData } = await client.auth.getSession();
    const user = sessionData.session?.user;

    if (!user) {
      showMessage('Сначала войдите в аккаунт.');
      return;
    }

    if (!excursionsLoaded) {
      showMessage(
        'Каталог экскурсий пока недоступен. Попробуйте позже.'
      );
      return;
    }

    const selectedExcursionId = excursionSelect?.value;

    if (!selectedExcursionId || !excursionMap.has(selectedExcursionId)) {
      showMessage('Сначала выберите экскурсию.');
      excursionSelect?.focus();
      return;
    }

    const selectedDate = dateInput.value;
    const selectedTime = timeInput.value;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
      showMessage('Выберите корректную дату.');
      return;
    }

    const [year, month, day] = selectedDate.split('-').map(Number);
    const parsedDate = new Date(year, month - 1, day);

    if (
      parsedDate.getFullYear() !== year ||
      parsedDate.getMonth() !== month - 1 ||
      parsedDate.getDate() !== day
    ) {
      showMessage('Выбрана некорректная дата.');
      return;
    }

    if (selectedDate < dateInput.min) {
      showMessage('Нельзя выбрать дату в прошлом.');
      return;
    }

    if (!selectedTime) {
      showMessage('Выберите время экскурсии.');
      return;
    }

    const groupSize = Number(
      document.getElementById('groupSize').value
    );

    if (!Number.isInteger(groupSize) || groupSize < 1 || groupSize > 100) {
      showMessage('Количество участников должно быть от 1 до 100.');
      return;
    }

    const payload = {
      user_id: user.id,
      excursion_id: selectedExcursionId,
      full_name: document.getElementById('fullName').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      organization: document.getElementById('org').value.trim(),
      contact_email: document.getElementById('contactEmail').value.trim(),
      group_size: groupSize,
      preferred_date: selectedDate,
      preferred_time: selectedTime,
      status: 'saved'
    };

    const submitButton = event.submitter;

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Сохраняем заявку...';
    }

    try {
      // Сначала сохраняем заявку в базе данных.

      const { data, error } = await client
        .from('group_requests')
        .insert(payload)
        .select('id, excursion_id, preferred_date, preferred_time')
        .single();

      if (error) throw error;

      showMessage(
        'Заявка сохранена. Отправляем письмо в музей...',
        true
      );

      let emailMessage = '';

      try {
        const { data: mailData, error: mailError } =
          await client.functions.invoke(
            'send-group-request',
            {
              body: {
                request_id: data.id
              }
            }
          );

        if (mailError) {
          console.error('Ошибка отправки письма:', mailError);

          emailMessage =
            'Заявка сохранена, но результат отправки не подтверждён. Не повторяйте отправку до проверки.';
        } else if (mailData?.error) {
          console.error('Ошибка Edge Function:', mailData.error);

          if (mailData.email_accepted === true) {
            emailMessage =
              'Письмо передано почтовому серверу, но статус заявки не обновился. Проверьте админ-панель.';
          } else {
            emailMessage =
              'Заявка сохранена, но письмо не отправлено. Проверьте настройки отправки.';
          }
        } else if (mailData?.already_sent) {
          emailMessage =
            'Письмо по этой заявке уже было отправлено.';
        } else if (mailData?.success) {
          emailMessage =
            'Письмо успешно передано почтовому серверу!';
        } else {
          emailMessage =
            'Заявка сохранена, но результат отправки не подтверждён.';
        }

      } catch (mailError) {
        console.error('Ошибка вызова функции отправки:', mailError);

        emailMessage =
          'Заявка сохранена, но результат отправки не подтверждён.';
      }

      showMessage(
        'Заявка сохранена! Номер: ' + data.id + '. ' + emailMessage,
        emailMessage.includes('успешно') ||
        emailMessage.includes('уже было отправлено')
      );

      document.getElementById('requestForm').reset();

      updateMinimumDate();
      renderExcursionDetails();

      await loadRequests();

      if (isAdmin) {
        await loadAdminRequests();
      }

    } catch (error) {
      console.error('Ошибка создания заявки:', error);

      showMessage(
        'Ошибка сохранения заявки: ' + error.message
      );

    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = 'Сохранить заявку';
      }
    }
  }
);

/* =========================================
   REFRESH USER REQUESTS
========================================= */

document.getElementById('refreshRequests')
  .addEventListener('click', loadRequests);

/* =========================================
   AUTH STATE
========================================= */

client.auth.onAuthStateChange((event, session) => {
  currentUser = session?.user || null;

  if (event === 'SIGNED_OUT') {
    isAdmin = false;

    if (adminSection) {
      adminSection.hidden = true;
    }
  }

  setTimeout(() => {
    checkUser();
  }, 0);
});

/* =========================================
   START APPLICATION
========================================= */

loadExcursions();
checkUser();
