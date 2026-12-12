import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Требуется авторизация");
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) throw new Error("Пользователь не авторизован");

    const { request_id } = await req.json();
    if (typeof request_id !== "string") throw new Error("Некорректный номер заявки");
    const { data: row, error } = await supabase.from("group_requests")
      .select("id,user_id,full_name,phone,organization,contact_email,group_size")
      .eq("id", request_id).eq("user_id", userData.user.id).single();
    if (error || !row) throw new Error("Заявка не найдена");

    const resendKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("MAIL_FROM");
    if (!resendKey || !from) throw new Error("Не настроены RESEND_API_KEY и MAIL_FROM");

    const body = [
      "Групповая заявка на экскурсию в музей Банка России, Нижний Новгород.",
      `Номер заявки BankTour: ${row.id}`,
      `ФИО: ${row.full_name}`,
      `Телефон: ${row.phone}`,
      `Организация: ${row.organization}`,
      `Email: ${row.contact_email}`,
      `Количество человек: ${row.group_size}`,
      "",
      "Заявка отправлена независимым сервисом BankTour. Просим сообщить о возможности посещения и доступных датах."
    ].join("\n");

    const mail = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Authorization": `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from, to: ["22svc_museum@cbr.ru"], reply_to: row.contact_email,
        subject: `Групповая заявка на экскурсию — ${row.organization}`,
        text: body
      })
    });
    if (!mail.ok) throw new Error(`Почтовый сервис вернул ошибку: ${await mail.text()}`);
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );
    await admin.from("group_requests").update({status:"email_sent"}).eq("id", row.id).eq("user_id", userData.user.id);
    return new Response(JSON.stringify({ok:true, request_id:row.id}), {
      headers: {...cors, "Content-Type":"application/json"}
    });
  } catch (e) {
    return new Response(JSON.stringify({error:e.message}), {
      status:400, headers:{...cors, "Content-Type":"application/json"}
    });
  }
});