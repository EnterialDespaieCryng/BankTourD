
const { createClient } = window.supabase;
const config = window.BANKTOUR_CONFIG;

// Проверяем подключение Supabase
if (!window.supabase || !config?.SUPABASE_URL || !config?.SUPABASE_ANON_KEY) {
  throw new Error('BankTour: не удалось подключить Supabase. Проверьте config.js.');
}

// Скрываем демонстрационное уведомление
const configNotice = document.getElementById('configNotice');

if (configNotice) {
  configNotice.style.display = 'none';
}

const authSection = document.getElementById('authArea');
const requestSection = document.getElementById('requestArea');
const cabinetSection = document.getElementById('cabinetSection');
const requestsList = document.getElementById('requestsList');
const message = document.getElementById('result');

const dateInput = document.getElementById('preferredDate');
const timeInput = document.getElementById('preferredTime');

const client = createClient(
  config.SUPABASE_URL,
  config.SUPABASE_ANON_KEY
);

let authMode = 'signup';

const statusNames = {
  saved: 'Сохранена',
  email_sent: 'Письмо отправлено',
  awaiting_reply: 'Ожидает ответа музея',
  confirmed: 'Подтверждена',
  declined: 'Отклонена',
  error: 'Ошибка отправки'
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

updateMinimumDate();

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

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    setAuthMode(tab.dataset.mode);
  });
});

async function loadRequests() {
  requestsList.textContent = 'Загрузка заявок...';

  const { data, error } = await client
    .from('group_requests')
    .select(
      'id, preferred_date, preferred_time, group_size, status, created_at'
    )
    .order('created_at', { ascending: false });

  console.log('BankTour: заявки Supabase', { data, error });

  if (error) {
    requestsList.textContent =
      'Ошибка загрузки заявок: ' + error.message;
    return;
  }

  if (!data || data.length === 0) {
    requestsList.textContent = 'У вас пока нет сохранённых заявок.';
    return;
  }

  requestsList.replaceChildren();

  data.forEach((request) => {
    const card = document.createElement('div');
    card.style.border = '1px solid #ccc';
    card.style.borderRadius = '12px';
    card.style.padding = '16px';
    card.style.marginTop = '14px';

    const title = document.createElement('h3');
    title.textContent = 'Ваша групповая заявка';

    const details = document.createElement('p');

    details.textContent =
      'Дата экскурсии: ' +
      (request.preferred_date || 'Не указана') +
      '\nВремя: ' +
      (request.preferred_time || 'Не указано') +
      '\nКоличество человек: ' +
      request.group_size +
      '\nСтатус: ' +
      (statusNames[request.status] || request.status);

    details.style.whiteSpace = 'pre-line';

    const number = document.createElement('small');
    number.textContent = 'Номер заявки: ' + request.id;

    card.append(title, details, number);
    requestsList.appendChild(card);
  });
}

async function checkUser() {
  const { data, error } = await client.auth.getSession();

  if (error) {
    showMessage('Ошибка проверки аккаунта: ' + error.message);
    return;
  }

  const user = data.session?.user;

  authSection.hidden = Boolean(user);
  requestSection.hidden = !user;
  cabinetSection.style.display = user ? 'block' : 'none';

  if (user) {
    document.getElementById('userEmail').textContent = user.email;
    await loadRequests();
  }
}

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
        } else {
          showMessage(
            'Регистрация успешна! Подтвердите электронную почту, затем войдите.',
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

      if (!data.preferred_date || !data.preferred_time) {
        throw new Error('Дата или время не сохранились.');
      }

      showMessage(
        'Заявка сохранена! Дата: ' +
        data.preferred_date +
        ', время: ' +
        data.preferred_time +
        '. Номер: ' +
        data.id,
        true
      );

      document.getElementById('requestForm').reset();
      updateMinimumDate();

      await loadRequests();

      // Отправка писем временно отключена.
    } catch (error) {
      showMessage('Ошибка сохранения: ' + error.message);
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  }
);

document.getElementById('refreshRequests')
  ?.addEventListener('click', loadRequests);

client.auth.onAuthStateChange(() => {
  checkUser();
});

checkUser();
