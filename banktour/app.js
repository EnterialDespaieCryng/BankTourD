(() => {
  const cfg = window.BANKTOUR_CONFIG || {};
  const configured = Boolean(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase);
  const notice = document.getElementById('configNotice');
  const authArea = document.getElementById('authArea');
  const requestArea = document.getElementById('requestArea');
  const authForm = document.getElementById('authForm');
  const requestForm = document.getElementById('requestForm');
  const result = document.getElementById('result');
  let mode = 'signup';
  let client = null;

  if (configured) {
    client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    notice.hidden = true;
    client.auth.getSession().then(({data}) => showSession(data.session));
    client.auth.onAuthStateChange((_event, session) => showSession(session));
  }

  function showMessage(message, good=false) {
    result.textContent = message;
    result.className = 'notice' + (good ? '' : ' notice-warn');
    result.hidden = false;
  }
  function showSession(session) {
    authArea.hidden = !configured || Boolean(session);
    requestArea.hidden = !configured || !session;
    if (session) document.getElementById('userEmail').textContent = session.user.email || '';
  }
  document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
    mode = tab.dataset.mode;
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === tab));
    document.getElementById('authSubmit').textContent = mode === 'signup' ? 'Создать аккаунт' : 'Войти';
    document.getElementById('authPassword').setAttribute('autocomplete', mode === 'signup' ? 'new-password' : 'current-password');
  }));
  document.getElementById('accountBtn').addEventListener('click', () => document.getElementById('request').scrollIntoView({behavior:'smooth'}));
  document.getElementById('logoutBtn').addEventListener('click', async () => {
    if (client) await client.auth.signOut();
  });
  authForm.addEventListener('submit', async e => {
    e.preventDefault();
    if (!configured) return alert('Сначала подключите Supabase по инструкции в README.');
    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;
    const fn = mode === 'signup' ? client.auth.signUp({email, password}) : client.auth.signInWithPassword({email, password});
    const {error, data} = await fn;
    if (error) return alert(error.message);
    if (mode === 'signup' && !data.session) alert('Проверьте почту и подтвердите регистрацию, затем войдите.');
  });
  requestForm.addEventListener('submit', async e => {
    e.preventDefault();
    if (!configured) return alert('Сначала подключите Supabase по инструкции в README.');
    const {data:{user}} = await client.auth.getUser();
    if (!user) return showMessage('Сессия истекла. Войдите снова.');
    const payload = {
      user_id: user.id,
      full_name: document.getElementById('fullName').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      organization: document.getElementById('org').value.trim(),
      contact_email: document.getElementById('contactEmail').value.trim(),
      group_size: Number(document.getElementById('groupSize').value),
      status: 'saved'
    };
    const {data, error} = await client.from('group_requests').insert(payload).select('id').single();
    if (error) return showMessage('Не удалось сохранить заявку: ' + error.message);
    const {error: sendError} = await client.functions.invoke('send-group-request', {body:{request_id:data.id}});
    if (sendError) {
      showMessage('Заявка сохранена, но письмо не отправлено. Администратор должен проверить настройки почтовой функции. Номер заявки: ' + data.id);
    } else {
      showMessage('Заявка отправлена в музей на рассмотрение. Это ещё не подтверждение бронирования. Номер заявки: ' + data.id, true);
    }
    requestForm.reset();
  });
})();