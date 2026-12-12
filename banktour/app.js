
(() => {
  const cfg = window.BANKTOUR_CONFIG || {};

  const configured = Boolean(
    cfg.SUPABASE_URL &&
    cfg.SUPABASE_ANON_KEY &&
    window.supabase
  );

  const notice = document.getElementById('configNotice');
  const authArea = document.getElementById('authArea');
  const requestArea = document.getElementById('requestArea');
  const authForm = document.getElementById('authForm');
  const requestForm = document.getElementById('requestForm');
  const result = document.getElementById('result');

  const dateInput = document.getElementById('preferredDate');
  const timeInput = document.getElementById('preferredTime');

  let mode = 'signup';
  let client = null;

  // Минимальная дата — сегодня
  if (dateInput) {
    const today = new Date();
    const localDate = new Date(
      today.getTime() - today.getTimezoneOffset() * 60000
    ).toISOString().split('T')[0];

    dateInput.min = localDate;
  }

  if (configured) {
    client = window.supabase.createClient(
      cfg.SUPABASE_URL,
      cfg.SUPABASE_ANON_KEY
    );

    notice.hidden = true;

    client.auth.getSession().then(({ data }) => {
      showSession(data.session);
    });

    client.auth.onAuthStateChange((_event, session) => {
      showSession(session);
    });
  }

  function showMessage(message, good = false) {
    result.textContent = message;
    result.className = 'notice' + (good ? '' : ' notice-warn');
    result.hidden = false;
  }

  function showSession(session) {
    authArea.hidden = !configured || Boolean(session);
    requestArea.hidden = !configured || !session;

    if (session) {
      document.getElementById('userEmail').textContent =
        session.user.email || '';
    }
  }

  // Переключение регистрации и входа
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      mode = tab.dataset.mode;

      document.querySelectorAll('.tab').forEach(t => {
        t.classList.toggle('active', t === tab);
      });

      document.getElementById('authSubmit').textContent =
        mode === 'signup' ? 'Создать аккаунт' : 'Войти';

      document.getElementById('authPassword').setAttribute(
        'autocomplete',
        mode === 'signup' ? 'new-password' : 'current-password'
      );
    });
  });

  // Переход к личному кабинету
  document.getElementById('accountBtn').addEventListener('click', () => {
    document.getElementById('request').scrollIntoView({
      behavior: 'smooth'
    });
  });

  // Выход из аккаунта
  document.getElementById('logoutBtn').addEventListener('click', async () => {
    if (client) {
      await client.auth.signOut();
    }
  });

  // Регистрация и вход
  authForm.addEventListener('submit', async e => {
    e.preventDefault();

    if (!configured) {
      return alert('Сначала подключите Supabase.');
    }

    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;

    const { error, data } = mode === 'signup'
      ? await client.auth.signUp({ email, password })
      : await client.auth.signInWithPassword({ email, password });

    if (error) {
      return alert(error.message);
    }

    if (mode === 'signup' && !data.session) {
      alert('Проверьте почту и подтвердите регистрацию, затем войдите.');
    }
  });

  // Сохранение групповой заявки
  requestForm.addEventListener('submit', async e => {
    e.preventDefault();

    if (!configured) {
      return alert('Сначала подключите Supabase.');
    }

    if (!dateInput.value || !timeInput.value) {
      return showMessage('Выберите желаемую дату и время экскурсии.');
    }

    const { data: { user }, error: userError } =
      await client.auth.getUser();

    if (userError || !user) {
      return showMessage('Сессия истекла. Войдите снова.');
    }

    const payload = {
      user_id: user.id,
      full_name: document.getElementById('fullName').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      organization: document.getElementById('org').value.trim(),
      contact_email: document.getElementById('contactEmail').value.trim(),
      group_size: Number(document.getElementById('groupSize').value),
      preferred_date: dateInput.value,
      preferred_time: timeInput.value,
      status: 'saved'
    };

    const { data, error } = await client
      .from('group_requests')
      .insert(payload)
      .select('id, preferred_date, preferred_time')
      .single();

    if (error) {
      return showMessage(
        'Ошибка сохранения: ' + error.message
      );
    }

    // ВРЕМЕННО: почта отключена для проверки базы данных
    showMessage(
      'Проверка сохранения завершена. ' +
      'Дата: ' + (data.preferred_date || 'НЕ СОХРАНИЛАСЬ') +
      ', время: ' + (data.preferred_time || 'НЕ СОХРАНИЛОСЬ') +
      '. Номер заявки: ' + data.id,
      Boolean(data.preferred_date && data.preferred_time)
    );

    // Не отправляем письмо на время проверки
    return;
  });
})();
