import { Bot, webhookCallback, InlineKeyboard } from "grammy";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // ═══════════════════════════════════════════════════════════
    // 1. ЛОГИКА TELEGRAM-БОТА (Webhook)
    // ═══════════════════════════════════════════════════════════
    if (url.pathname === "/webhook" && request.method === "POST") {
      const bot = new Bot(env.BOT_TOKEN, { botInfo: { id: 123456, is_bot: true, first_name: 'Bot', username: 'bot' } });

      bot.command("start", async (ctx) => {
        const chatId = String(ctx.chat.id);
        const username = ctx.from.username || `user_${chatId}`;
        
        // Проверяем наличие в базе (используем то же KV, что и API)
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
        }

        // ID премиум-эмодзи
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

        const photoUrl = "https://i.ibb.co/ТВОЯ_ССЫЛКА/logo.jpg"; // ЗАМЕНИ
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

      return webhookCallback(bot, "cloudflare-mod")(request);
    }

    return new Response("Not found", { status: 404 });
  }
};

function generateRefCode(username) {
  return username.slice(0, 4).toUpperCase() + Math.floor(1000 + Math.random() * 9000);
}