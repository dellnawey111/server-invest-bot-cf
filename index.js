import { Bot, webhookCallback, InlineKeyboard } from "grammy";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/webhook" && request.method === "POST") {
      const bot = new Bot(env.BOT_TOKEN, { botInfo: { id: 123456, is_bot: true, first_name: 'Bot', username: 'bot' } });

      // Команда /start
      bot.command("start", async (ctx) => {
        const chatId = String(ctx.chat.id);
        const username = ctx.from.username || `user_${chatId}`;
        
        const linkRaw = await env.WITHDRAWALS.get(`tg_user:${chatId}`);
        let isNew = false;
        let login, password;

        if (linkRaw) {
          login = JSON.parse(linkRaw).username;
        } else {
          isNew = true;
          login = `${username}${Math.floor(1000 + Math.random() * 9000)}`;
          password = Math.random().toString(36).slice(-6);
          
          const userKey = `user:${login.toLowerCase()}`;
          const newUser = {
            id: Date.now(), username: login, password: password,
            balance: 0, transactions: [], servers: [],
            telegramChatId: chatId, telegramUsername: username,
            createdAt: Date.now(), refCode: generateRefCode(login)
          };
          await env.WITHDRAWALS.put(userKey, JSON.stringify(newUser));
          await env.WITHDRAWALS.put(`tg_user:${chatId}`, JSON.stringify({ username: login }));

          // Уведомление админу о новом юзере
          if (env.ADMIN_ID) {
            await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: env.ADMIN_ID,
                text: `👤 <b>Новый пользователь!</b>\n\nЛогин: <code>${login}</code>\nTG: @${username}`,
                parse_mode: 'HTML'
              })
            });
          }
        }

        const E = {
          shield: "5197288647275071607", eye: "5341463415137263205",
          like: "5983399041197675256", pen: "5985774024968379294",
          check: "5312326644764018054", user: "5879770735999717115",
          key: "6005570495603282482", lock: "5879895758202735862",
          globe: "5879585266426973039",
        };

        const caption = 
          `<tg-emoji emoji-id="${E.shield}">🛡</tg-emoji> <b>Welcome to Server Invest</b>\n\n` +
          `<tg-emoji emoji-id="${E.eye}">👁‍🗨</tg-emoji> <b>Платформа аренды вычислительных мощностей с ежедневным доходом.</b>`;

        const photoUrl = "https://server-invest.ru/logo.jpg";
        const kb = new InlineKeyboard()
          .webApp("Open the App", "https://server-invest.ru").icon(E.like).primary()
          .row()
          .url("Support", "https://t.me/serverinvestsupp_bot").icon(E.pen).primary();

        await ctx.replyWithPhoto(photoUrl, {
          caption: caption, parse_mode: "HTML", reply_markup: kb
        });

        if (isNew) {
          const authText = 
            `<tg-emoji emoji-id="${E.check}">✅</tg-emoji><b>Ваш аккаунт успешно привязан к Telegram.</b>\n\n` +
            `<tg-emoji emoji-id="${E.user}">👤</tg-emoji><b>login:</b> <code>${login}</code>\n` +
            `<tg-emoji emoji-id="${E.key}">🔑</tg-emoji><b>password:</b> <code>${password}</code>\n\n` +
            `<tg-emoji emoji-id="${E.lock}">🔒</tg-emoji><b>Сохраните эти данные.</b>\n` +
            `<tg-emoji emoji-id="${E.globe}">🌐</tg-emoji><b>Они понадобятся для входа в веб-версию.</b>`;
          await ctx.reply(authText, { parse_mode: "HTML" });
        }
      });

      // Админ рассылка из бота
      bot.command("admin", async (ctx) => {
        if (String(ctx.from.id) !== String(env.ADMIN_ID)) {
          return ctx.reply("⛔ У вас нет доступа.");
        }
        await ctx.reply("Отправьте текст для рассылки всем пользователям:");
      });

      bot.on("message:text", async (ctx) => {
        if (String(ctx.from.id) !== String(env.ADMIN_ID)) return;
        if (ctx.message.text.startsWith("/")) return;
        
        const text = ctx.message.text;
        const list = await env.WITHDRAWALS.list({ prefix: 'user:' });
        let sent = 0, failed = 0;
        
        await ctx.reply("🚀 Начинаю рассылку...");
        
        for (const key of list.keys) {
          const raw = await env.WITHDRAWALS.get(key.name);
          if (!raw) continue;
          const user = JSON.parse(raw);
          if (!user.telegramChatId) continue;
          
          try {
            await ctx.api.sendMessage(user.telegramChatId, text, { parse_mode: 'HTML' });
            sent++;
          } catch (e) {
            failed++;
          }
          await new Promise(r => setTimeout(r, 50));
        }
        
        await ctx.reply(`✅ Рассылка завершена.\nОтправлено: ${sent}\nОшибок: ${failed}`);
      });

      return webhookCallback(bot, "cloudflare-mod")(request);
    }

    return new Response("Not found", { status: 404 });
  }
};

function generateRefCode(username) {
  return username.slice(0, 4).toUpperCase() + Math.floor(1000 + Math.random() * 9000);
}