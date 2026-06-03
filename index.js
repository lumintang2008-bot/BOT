const { Telegraf, Markup, session } = require('telegraf');
const axios = require('axios');
const { MASTER_BOT_TOKEN, supabase } = require('./settings');
const { startClientBot } = require('./bot');

const masterBot = new Telegraf(MASTER_BOT_TOKEN);
masterBot.use(session());

// Menyimpan instance bot klien yang sedang berjalan
const activeBots = new Map();

// ── Reply Keyboard Admin ──────────────────────────────────────────────────────
const adminKeyboard = Markup.keyboard([
    ['⚙️ Info Bot',    '💰 Atur Margin'],
    ['👥 List User',   '📊 Statistik'],
    ['🔄 Reload Bot',  '🔑 Ganti Token']
]).resize();

const ADMIN_BUTTONS = ['⚙️ Info Bot', '💰 Atur Margin', '👥 List User', '📊 Statistik', '🔄 Reload Bot', '🔑 Ganti Token'];

// ── Helper ────────────────────────────────────────────────────────────────────
async function getOwner(userId) {
    const { data } = await supabase
        .from('owners')
        .select('*')
        .eq('telegram_id', userId)
        .single();
    return data;
}

async function safeEditText(ctx, msgId, text, extra = {}) {
    try {
        await ctx.telegram.editMessageText(ctx.chat.id, msgId, undefined, text, extra);
    } catch (_) {
        await ctx.reply(text, extra).catch(() => {});
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// /start
// ─────────────────────────────────────────────────────────────────────────────
masterBot.start(async (ctx) => {
    ctx.session = {};
    const userId = ctx.from.id;
    const owner  = await getOwner(userId);

    if (owner && owner.bot_token) {
        const text =
            `🤖 <b>DASHBOARD ADMIN</b>\n\n`
            + `Halo, <b>${ctx.from.first_name}</b>! 👋\n\n`
            + `<blockquote>Panel kontrol bot Anda. Kelola bot Anda melalui menu di bawah layar.</blockquote>\n\n`
            + `📌 <b>Status   :</b> ✅ Aktif\n`
            + `🤖 <b>Username :</b> ${owner.bot_username ? '@' + owner.bot_username : '-'}\n`
            + `💰 <b>Margin   :</b> Rp ${Number(owner.margin || 300).toLocaleString('id-ID')}\n\n`
            + `<i>Gunakan tombol di bawah layar untuk navigasi.</i>`;

        await ctx.reply(text, { parse_mode: 'HTML', ...adminKeyboard });
    } else {
        const text =
            `🚀 <b>BOT BUILDER NOKOS</b>\n\n`
            + `Buat bot OTP Anda sendiri secara otomatis!\n\n`
            + `<blockquote>Sistem terintegrasi dengan NokosMurah.site. Siapkan API Key Nokos Anda untuk memulai.</blockquote>`;

        await ctx.reply(text, {
            parse_mode: 'HTML',
            ...Markup.inlineKeyboard([
                [Markup.button.callback('🚀 Aktifkan Bot Sekarang', 'aktifkan_bot')]
            ])
        });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// Mulai Pendaftaran
// ─────────────────────────────────────────────────────────────────────────────
masterBot.action('aktifkan_bot', async (ctx) => {
    await ctx.answerCbQuery();
    ctx.session = ctx.session || {};
    ctx.session.step = 'WAITING_API_KEY';

    await ctx.reply(
        `📋 <b>PENDAFTARAN BOT [Langkah 1/2]</b>\n\n`
        + `Kirimkan <b>API Key</b> akun Nokosmurah Anda.\n\n`
        + `<i>💡 API Key tersedia di dashboard NokosMurah.site → Profil → API Key</i>`,
        { parse_mode: 'HTML' }
    );
});

// ─────────────────────────────────────────────────────────────────────────────
// Info Bot
// ─────────────────────────────────────────────────────────────────────────────
masterBot.hears('⚙️ Info Bot', async (ctx) => {
    const owner = await getOwner(ctx.from.id);
    if (!owner) return ctx.reply('❌ Anda belum terdaftar.');

    const maskedKey = owner.nokos_api_key
        ? owner.nokos_api_key.substring(0, 6) + '••••••' + owner.nokos_api_key.slice(-4)
        : 'Belum diset';

    const text =
        `⚙️ <b>INFORMASI BOT</b>\n\n`
        + `🤖 <b>Nama Bot   :</b> ${owner.bot_username ? '@' + owner.bot_username : '-'}\n`
        + `📌 <b>Status     :</b> ${owner.bot_token ? '✅ Aktif' : '❌ Tidak Aktif'}\n`
        + `💰 <b>Margin     :</b> Rp ${Number(owner.margin || 300).toLocaleString('id-ID')}\n`
        + `🔑 <b>API Key    :</b> <code>${maskedKey}</code>\n\n`
        + `<i>Ketik /setmargin &lt;nominal&gt; untuk ubah margin.\nContoh: /setmargin 500</i>`;

    await ctx.reply(text, { parse_mode: 'HTML' });
});

// ─────────────────────────────────────────────────────────────────────────────
// Atur Margin
// ─────────────────────────────────────────────────────────────────────────────
masterBot.hears('💰 Atur Margin', async (ctx) => {
    const owner = await getOwner(ctx.from.id);
    if (!owner) return ctx.reply('❌ Anda belum terdaftar.');

    await ctx.reply(
        `💰 <b>PENGATURAN MARGIN</b>\n\n`
        + `Margin saat ini: <b>Rp ${Number(owner.margin || 300).toLocaleString('id-ID')}</b>\n\n`
        + `Untuk mengubah, kirim:\n<code>/setmargin &lt;nominal&gt;</code>\n\n`
        + `Contoh: <code>/setmargin 500</code>`,
        { parse_mode: 'HTML' }
    );
});

// ─────────────────────────────────────────────────────────────────────────────
// List User
// ─────────────────────────────────────────────────────────────────────────────
masterBot.hears('👥 List User', async (ctx) => {
    const owner = await getOwner(ctx.from.id);
    if (!owner) return;

    const loadingMsg = await ctx.reply('⏳ <i>Mengambil data user...</i>', { parse_mode: 'HTML' });

    const { data: users, count } = await supabase
        .from('users')
        .select('*', { count: 'exact' })
        .eq('owner_id', ctx.from.id)
        .order('created_at', { ascending: false })
        .limit(10);

    const total = count || users?.length || 0;
    let text = `👥 <b>DAFTAR USER BOT</b>\n\nTotal: <b>${total} pengguna</b>\n\n`;

    if (users && users.length > 0) {
        text += `<b>10 User Terbaru:</b>\n`;
        users.forEach((u, i) => {
            const uname = u.username ? '@' + u.username : 'Tanpa Username';
            text += `${i + 1}. ${uname}  <code>(${u.telegram_id})</code>\n`;
        });
    } else {
        text += '<i>Belum ada pengguna yang mendaftar.</i>';
    }

    await safeEditText(ctx, loadingMsg.message_id, text, { parse_mode: 'HTML' });
});

// ─────────────────────────────────────────────────────────────────────────────
// Statistik
// ─────────────────────────────────────────────────────────────────────────────
masterBot.hears('📊 Statistik', async (ctx) => {
    const owner = await getOwner(ctx.from.id);
    if (!owner) return;

    const loadingMsg = await ctx.reply('⏳ <i>Mengambil statistik...</i>', { parse_mode: 'HTML' });

    try {
        const [{ count: totalUsers }, balRes] = await Promise.all([
            supabase.from('users').select('*', { count: 'exact', head: true }).eq('owner_id', ctx.from.id),
            axios.get('https://nokosmurah.site/api/v1/balance', {
                headers: { 'Authorization': `Bearer ${owner.nokos_api_key}` },
                timeout: 10000
            })
        ]);

        const balance = balRes.data?.data?.balance ?? balRes.data?.balance ?? 0;

        const text =
            `📊 <b>STATISTIK BOT</b>\n\n`
            + `👥 <b>Total User   :</b> ${totalUsers || 0}\n`
            + `💰 <b>Saldo Nokos  :</b> Rp ${Number(balance).toLocaleString('id-ID')}\n`
            + `📈 <b>Margin/Order :</b> Rp ${Number(owner.margin || 300).toLocaleString('id-ID')}\n\n`
            + `<i>Update: ${new Date().toLocaleString('id-ID')}</i>`;

        await safeEditText(ctx, loadingMsg.message_id, text, { parse_mode: 'HTML' });
    } catch (error) {
        await safeEditText(ctx, loadingMsg.message_id,
            '❌ Gagal mengambil statistik. Periksa API Key Anda.', { parse_mode: 'HTML' }
        );
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// Reload Bot
// ─────────────────────────────────────────────────────────────────────────────
masterBot.hears('🔄 Reload Bot', async (ctx) => {
    const owner = await getOwner(ctx.from.id);
    if (!owner || !owner.bot_token) {
        return ctx.reply('❌ Tidak ada bot yang aktif untuk di-reload.');
    }

    const loadingMsg = await ctx.reply('⏳ <i>Memuat ulang bot...</i>', { parse_mode: 'HTML' });

    if (activeBots.has(ctx.from.id)) {
        try { activeBots.get(ctx.from.id).stop('RELOAD'); } catch (_) {}
        activeBots.delete(ctx.from.id);
    }

    const instance = startClientBot(owner.bot_token, owner);
    activeBots.set(ctx.from.id, instance);

    await safeEditText(ctx, loadingMsg.message_id,
        '✅ <b>Bot berhasil dimuat ulang!</b>', { parse_mode: 'HTML' }
    );
});

// ─────────────────────────────────────────────────────────────────────────────
// Ganti Token
// ─────────────────────────────────────────────────────────────────────────────
masterBot.hears('🔑 Ganti Token', async (ctx) => {
    const owner = await getOwner(ctx.from.id);
    if (!owner) return;

    ctx.session = ctx.session || {};
    ctx.session.step = 'WAITING_NEW_TOKEN';

    await ctx.reply(
        `🔑 <b>GANTI TOKEN BOT</b>\n\n`
        + `Kirimkan token bot baru dari @BotFather.\n\n`
        + `<i>⚠️ Bot lama akan dihentikan dan digantikan bot baru.</i>`,
        { parse_mode: 'HTML' }
    );
});

// ─────────────────────────────────────────────────────────────────────────────
// Command /setmargin
// ─────────────────────────────────────────────────────────────────────────────
masterBot.command('setmargin', async (ctx) => {
    const owner = await getOwner(ctx.from.id);
    if (!owner) return ctx.reply('❌ Anda belum terdaftar sebagai owner.');

    const parts     = ctx.message.text.trim().split(/\s+/);
    const newMargin = parseInt(parts[1], 10);

    if (isNaN(newMargin) || parts.length < 2) {
        return ctx.reply(
            '❌ Format salah.\nGunakan: <code>/setmargin 500</code>',
            { parse_mode: 'HTML' }
        );
    }
    if (newMargin < 0 || newMargin > 100_000) {
        return ctx.reply('❌ Margin harus antara Rp 0 – Rp 100.000.');
    }

    await supabase.from('owners').update({ margin: newMargin }).eq('telegram_id', ctx.from.id);
    await ctx.reply(
        `✅ <b>Margin berhasil diubah!</b>\n\nMargin baru: <b>Rp ${newMargin.toLocaleString('id-ID')}</b>`,
        { parse_mode: 'HTML' }
    );
});

// ─────────────────────────────────────────────────────────────────────────────
// Handler teks — alur pendaftaran & ganti token
// ─────────────────────────────────────────────────────────────────────────────
masterBot.on('text', async (ctx) => {
    ctx.session = ctx.session || {};
    const text   = ctx.message.text.trim();
    const userId = ctx.from.id;

    // Abaikan tombol keyboard admin (sudah ditangani hears di atas)
    if (ADMIN_BUTTONS.includes(text)) return;

    // ── LANGKAH 1: Validasi API Key ───────────────────────────────────────
    if (ctx.session.step === 'WAITING_API_KEY') {
        if (text.length < 10) {
            return ctx.reply('❌ API Key terlalu pendek. Silakan kirim ulang API Key yang benar.');
        }

        const loadingMsg = await ctx.reply(
            '⏳ <i>Memvalidasi API Key ke server Nokosmurah...</i>',
            { parse_mode: 'HTML' }
        );

        try {
            const response = await axios.get('https://nokosmurah.site/api/v1/balance', {
                headers: { 'Authorization': `Bearer ${text}` },
                timeout: 10000
            });

            // Jika server merespons (tidak throw), API Key diterima
            const balance = response.data?.data?.balance ?? response.data?.balance ?? 0;

            await supabase.from('owners').upsert(
                { telegram_id: userId, nokos_api_key: text },
                { onConflict: 'telegram_id' }
            );
            ctx.session.step = 'WAITING_BOT_TOKEN';

            await safeEditText(ctx, loadingMsg.message_id,
                `✅ <b>API Key Valid & Tersimpan!</b>\n\n`
                + `💰 Saldo Nokos Anda: <b>Rp ${Number(balance).toLocaleString('id-ID')}</b>\n\n`
                + `📋 <b>[Langkah 2/2]</b>\n`
                + `Kirimkan <b>Token Bot</b> Anda dari @BotFather.`,
                { parse_mode: 'HTML' }
            );

        } catch (error) {
            const status = error.response?.status;
            let msg;

            if (status === 401 || status === 403) {
                msg = '❌ <b>API Key Ditolak!</b>\nAPI Key salah atau tidak aktif. Silakan kirim ulang.';
            } else if (status === 404) {
                msg = '❌ <b>API Key Tidak Ditemukan!</b>\nPastikan API Key berasal dari NokosMurah.site.';
            } else {
                msg = '❌ <b>Koneksi Gagal!</b>\nTidak dapat terhubung ke server Nokosmurah. Coba lagi nanti.';
            }

            await safeEditText(ctx, loadingMsg.message_id, msg, { parse_mode: 'HTML' });
        }
    }

    // ── LANGKAH 2: Validasi & Simpan Token Bot ────────────────────────────
    else if (ctx.session.step === 'WAITING_BOT_TOKEN' || ctx.session.step === 'WAITING_NEW_TOKEN') {
        const isNew = ctx.session.step === 'WAITING_BOT_TOKEN';

        // Validasi format token Telegram (angka:string 35+ karakter)
        if (!/^\d+:[A-Za-z0-9_-]{35,}$/.test(text)) {
            return ctx.reply(
                '❌ Format token tidak valid.\nToken harus berformat: <code>123456789:ABCDEF...</code>',
                { parse_mode: 'HTML' }
            );
        }

        const loadingMsg = await ctx.reply(
            '⏳ <i>Memverifikasi Token Bot ke Telegram...</i>',
            { parse_mode: 'HTML' }
        );

        try {
            const response = await axios.get(
                `https://api.telegram.org/bot${text}/getMe`,
                { timeout: 10000 }
            );

            if (!response.data.ok) {
                throw new Error('Telegram mengembalikan ok:false');
            }

            const botInfo = response.data.result;

            // Cek token tidak dipakai owner lain
            const { data: existing } = await supabase
                .from('owners')
                .select('telegram_id')
                .eq('bot_token', text)
                .single();

            if (existing && existing.telegram_id !== userId) {
                return safeEditText(ctx, loadingMsg.message_id,
                    '❌ <b>Token Sudah Digunakan!</b>\nToken ini sudah terdaftar di akun lain.',
                    { parse_mode: 'HTML' }
                );
            }

            // Simpan token
            const updatePayload = { bot_token: text, bot_username: botInfo.username };
            if (isNew) updatePayload.margin = 300; // Default margin hanya saat pertama kali

            const { data: updatedOwner } = await supabase
                .from('owners')
                .update(updatePayload)
                .eq('telegram_id', userId)
                .select()
                .single();

            ctx.session.step = null;

            await safeEditText(ctx, loadingMsg.message_id,
                `✅ <b>Bot Berhasil ${isNew ? 'Diaktifkan' : 'Diganti'}!</b>\n\n`
                + `🤖 <b>Nama     :</b> ${botInfo.first_name}\n`
                + `👤 <b>Username :</b> @${botInfo.username}\n`
                + `🆔 <b>ID       :</b> <code>${botInfo.id}</code>\n\n`
                + `<i>Ketik /start untuk melihat panel admin.</i>`,
                { parse_mode: 'HTML' }
            );

            // Hentikan bot lama jika ada
            if (activeBots.has(userId)) {
                try { activeBots.get(userId).stop('REPLACED'); } catch (_) {}
            }

            // Jalankan bot klien baru
            const instance = startClientBot(text, updatedOwner);
            activeBots.set(userId, instance);

        } catch (error) {
            const status = error.response?.status;
            let msg;

            if (status === 404 || status === 401) {
                msg = '❌ <b>Token Tidak Valid!</b>\nPastikan token benar dari @BotFather dan kirim ulang.';
            } else {
                msg = '❌ <b>Koneksi Gagal!</b>\nTidak dapat terhubung ke Telegram. Coba lagi nanti.';
            }

            await safeEditText(ctx, loadingMsg.message_id, msg, { parse_mode: 'HTML' });
        }
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// Muat semua bot aktif saat startup
// ─────────────────────────────────────────────────────────────────────────────
async function loadAllActiveBots() {
    const { data: owners, error } = await supabase
        .from('owners')
        .select('*')
        .not('bot_token', 'is', null);

    if (error) {
        console.error('[Startup] Gagal memuat bot aktif:', error.message);
        return;
    }

    if (!owners || owners.length === 0) {
        console.log('[Startup] Tidak ada bot klien aktif.');
        return;
    }

    console.log(`[Startup] Memuat ${owners.length} bot klien aktif...`);
    for (const owner of owners) {
        try {
            const instance = startClientBot(owner.bot_token, owner);
            activeBots.set(owner.telegram_id, instance);
            console.log(`[Startup] ✅ Bot @${owner.bot_username || owner.telegram_id} berjalan.`);
        } catch (err) {
            console.error(`[Startup] ❌ Gagal memuat bot ${owner.telegram_id}: ${err.message}`);
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Jalankan Master Bot
// ─────────────────────────────────────────────────────────────────────────────
masterBot.launch()
    .then(() => {
        console.log('✅ Master Bot berjalan!');
        loadAllActiveBots();
    })
    .catch(err => console.error('[Error] Master Bot gagal dijalankan:', err.message));

process.once('SIGINT',  () => masterBot.stop('SIGINT'));
process.once('SIGTERM', () => masterBot.stop('SIGTERM'));
