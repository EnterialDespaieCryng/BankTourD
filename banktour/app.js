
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

const authArea = document.getElementById('authArea');
const requestArea = document.getElementById('requestArea');
const cabinetSection = document.getElementById('cabinetSection');
const requestsList = document.getElementById('requestsList');
const message = document.getElementById('result');
const dateInput = document.getElementById('preferredDate');
const timeInput = document.getElementById('preferredTime');

const configNotice = document.getElementById('configNotice');
if (configNotice) configNotice.hidden = true;

let authMode = 'signup';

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

function showMessage(text, success = false) {
  message.hidden = false;
  message.textContent = text;
  message.className = success
    ? 'notice notice-success'
    : 'notice notice-warn';
}

function updateMinimumDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  dateInput.min = `${year}-${month}-${day}`;
}

function setAuthMode(mode) {
  authMode = mode;

  document.querySelectorAll('.tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.mode === mode);
  });

  document.getElementById('authSubmit').textContent =
    mode === 'signup' ? 'Создать аккаунт' : 'Войти';

  document.getElementById('authPassword').autocomplete =
    mode === 'signup' ? 'new-password' : 'current-password';
}

function formatDate(value) {
  if (!value) return 'Не указана';

  const parts = value.split('-');
  if (parts.length !== 3) return value;

  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

function createRequestCard(request) {
  const card = document.createElement('article');
  card.className = 'request-card';

  const top = document.createElement('div');
  top.className = 'request-card-top';

  const title = document.createElement('h3');
  title.textContent = 'Групповая экскурсия';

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

  return card;
}

async function loadRequests() {
  requestsList.replaceChildren();

  const loading = document.createElement('p');
  loading.className = 'requests-message';
  loading.textContent = 'Загружаем ваши заявки...';
  requestsList.appendChild(loading);

  const { data, error } = await client
    .from('group_requests')
    .select(
      'id, preferred_date, preferred_time, group_size, status, created_at'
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

async function checkUser() {
  const { data, error } = await client.auth.getSession();

  if (error) {
    showMessage('Ошибка проверки аккаунта: ' + error.message);
    return;
  }

  const user = data.session?.user;

  authArea.hidden = Boolean(user);
  requestArea.hidden = !user;
  cabinetSection.hidden = !user;

  if (user) {
    document.getElementById('userEmail').textContent = user.email;
    await loadRequests();
  }
}

updateMinimumDate();

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    setAuthMode(tab.dataset.mode);
  });
});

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

document.getElementById('logoutBtn').addEventListener(
  'click',
  async () => {
    const { error } = await client.auth.signOut();

    if (error) {
      showMessage('Ошибка выхода: ' + error.message);
      return;
    }

    await checkUser();
    showMessage('Вы вышли из аккаунта.', true);
  }
);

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

    const payload = {
      user_id: user.id,
      full_name: document.getElementById('fullName').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      organization: document.getElementById('org').value.trim(),
      contact_email: document.getElementById('contactEmail').value.trim(),
      group_size: Number(document.getElementById('groupSize').value),
      preferred_date: selectedDate,
      preferred_time: selectedTime,
      status: 'saved'
    };

    const submitButton = event.submitter;
    if (submitButton) submitButton.disabled = true;

    try {
      const { data, error } = await client
        .from('group_requests')
        .insert(payload)
        .select('id, preferred_date, preferred_time')
        .single();

      if (error) throw error;

      showMessage(
        'Заявка сохранена! Номер: ' + data.id +
        '. Отправка в музей пока не выполняется автоматически.',
        true
      );

      document.getElementById('requestForm').reset();
      updateMinimumDate();

      await loadRequests();
    } catch (error) {
      showMessage('Ошибка сохранения: ' + error.message);
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  }
);

document.getElementById('refreshRequests')
  .addEventListener('click', loadRequests);

client.auth.onAuthStateChange(() => {
  checkUser();
});

checkUser();
