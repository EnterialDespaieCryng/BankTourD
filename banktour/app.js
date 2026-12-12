
const { createClient } = supabase;

const config = window.BANKTOUR_CONFIG;

const client = createClient(
  config.SUPABASE_URL,
  config.SUPABASE_ANON_KEY
);

const authSection = document.getElementById('authSection');
const requestSection = document.getElementById('requestSection');
const message = document.getElementById('message');

const dateInput = document.getElementById('preferredDate');
const timeInput = document.getElementById('preferredTime');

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

async function checkUser() {
  const { data } = await client.auth.getSession();
  const user = data.session?.user;

  authSection.style.display = user ? 'none' : 'block';
  requestSection.style.display = user ? 'block' : 'none';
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

  const parsedDate = new Date(`${selectedDate}T00:00:00`);

  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== selectedDate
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
    'Проверка сохранения успешна! ' +
    'Дата: ' + data.preferred_date +
    ', время: ' + data.preferred_time +
    '. Номер заявки: ' + data.id,
    true
  );

  // Отправка письма временно отключена.
  // Новые тестовые заявки не отправляются в музей.
});
