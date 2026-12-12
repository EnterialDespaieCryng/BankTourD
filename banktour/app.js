
const { createClient } = supabase;

const config = window.BANKTOUR_CONFIG;

const client = createClient(
  config.SUPABASE_URL,
  config.SUPABASE_ANON_KEY
);

const authSection = document.getElementById('authSection');
const requestSection = document.getElementById('requestSection');
const message = document.getElementById('message');
const cabinetSection = document.getElementById('cabinetSection');
const requestsList = document.getElementById('requestsList');
const dateInput = document.getElementById('preferredDate');
const timeInput = document.getElementById('preferredTime');

const statusNames = {
  saved: 'Сохранена',
  email_sent: 'Письмо отправлено',
  awaiting_reply: 'Ожидает ответа музея',
  confirmed: 'Подтверждена',
  declined: 'Отклонена',
  error: 'Ошибка отправки'
};

function showMessage(text, success = false) {
  message.textContent = text;
  message.style.color = success ? 'green' : 'red';
}

function updateMinimumDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  dateInput.min = `${year}-${month}-${day}`;
}

updateMinimumDate();

async function loadRequests() {
  requestsList.textContent = 'Загрузка заявок...';

  const { data, error } = await client
    .from('group_requests')
    .select('id, preferred_date, preferred_time, group_size, status, created_at')
    .order('created_at', { ascending: false });

  console.log('BankTour: ответ Supabase', { data, error });

  if (error) {
    requestsList.textContent =
      'Не удалось загрузить заявки: ' + error.message;
    return;
  }

  if (!data || data.length === 0) {
    requestsList.textContent = 'У вас пока нет заявок.';
    return;
  }

  requestsList.replaceChildren();

  data.forEach((request) => {
    const card = document.createElement('div');
    card.style.border = '1px solid #ccc';
    card.style.borderRadius = '10px';
    card.style.padding = '15px';
    card.style.marginTop = '12px';

    const title = document.createElement('h3');
    title.textContent = 'Заявка на экскурсию';

    const details = document.createElement('p');
    details.textContent =
      'Дата экскурсии: ' + (request.preferred_date || 'Не указана') +
      '\nВремя: ' + (request.preferred_time || 'Не указано') +
      '\nУчастников: ' + request.group_size +
      '\nСтатус: ' + (statusNames[request.status] || request.status);

    details.style.whiteSpace = 'pre-line';

    const number = document.createElement('small');
    number.textContent = 'Номер: ' + request.id;

    card.append(title, details, number);
    requestsList.appendChild(card);
  });
}

async function checkUser() {
  const { data } = await client.auth.getSession();
  const user = data.session?.user;

  authSection.style.display = user ? 'none' : 'block';
  requestSection.style.display = user ? 'block' : 'none';
  cabinetSection.style.display = user ? 'block' : 'none';

  if (user) {
    await loadRequests();
  }
}

client.auth.onAuthStateChange(() => {
  checkUser();
});

checkUser();

document.getElementById('signUpForm')?.addEventListener('submit', async (event) => {
  event.preventDefault();

  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;

  const { error } = await client.auth.signUp({
    email,
    password
  });

  if (error) {
    return showMessage(error.message);
  }

  showMessage('Регистрация успешна! Проверьте почту для подтверждения.', true);
});

document.getElementById('signInForm')?.addEventListener('submit', async (event) => {
  event.preventDefault();

  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;

  const { error } = await client.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    return showMessage(error.message);
  }

  await checkUser();
  showMessage('Вы успешно вошли!', true);
});

document.getElementById('signOutButton')?.addEventListener('click', async () => {
  await client.auth.signOut();
  await checkUser();
});

document.getElementById('requestForm')?.addEventListener('submit', async (event) => {
  event.preventDefault();

  const { data: sessionData } = await client.auth.getSession();
  const user = sessionData.session?.user;

  if (!user) {
    return showMessage('Сначала войдите в аккаунт.');
  }

  const selectedDate = dateInput.value;
  const selectedTime = timeInput.value;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
    return showMessage('Некорректная дата. Выберите дату заново.');
  }

  const [year, month, day] = selectedDate.split('-').map(Number);
  const parsedDate = new Date(year, month - 1, day);

  if (
    parsedDate.getFullYear() !== year ||
    parsedDate.getMonth() !== month - 1 ||
    parsedDate.getDate() !== day
  ) {
    return showMessage('Выбрана некорректная дата.');
  }

  if (selectedDate < dateInput.min) {
    return showMessage('Нельзя выбрать дату в прошлом.');
  }

  if (!selectedTime) {
    return showMessage('Выберите время экскурсии.');
  }

  const payload = {
    user_id: user.id,
    full_name: document.getElementById('fullName').value.trim(),
    phone: document.getElementById('phone').value.trim(),
    organization: document.getElementById('organization').value.trim(),
    contact_email: document.getElementById('contactEmail').value.trim(),
    group_size: Number(document.getElementById('groupSize').value),
    preferred_date: selectedDate,
    preferred_time: selectedTime,
    status: 'saved'
  };

  const { data, error } = await client
    .from('group_requests')
    .insert(payload)
    .select('id, preferred_date, preferred_time')
    .single();

  if (error) {
    return showMessage('Ошибка сохранения: ' + error.message);
  }

  if (!data.preferred_date || !data.preferred_time) {
    return showMessage(
      'Дата или время не сохранились. ' +
      'Дата: ' + (data.preferred_date || 'пусто') +
      ', время: ' + (data.preferred_time || 'пусто') +
      '. Номер заявки: ' + data.id
    );
  }

  showMessage(
    'Заявка сохранена! ' +
    'Дата: ' + data.preferred_date +
    ', время: ' + data.preferred_time +
    '. Номер заявки: ' + data.id,
    true
  );

  // Обновляем личный кабинет после создания заявки.
  await loadRequests();

  // Отправка письма временно отключена.
});

document.getElementById('refreshRequests')
  ?.addEventListener('click', loadRequests);
