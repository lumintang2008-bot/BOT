const { Telegraf, Markup, session } = require('telegraf');
const axios = require('axios');
const { supabase } = require('./settings');

async function startClientBot(token, ownerData) {
    const bot = new Telegraf(token);
    bot.use(session());

    // ── API Clients ──────────────────────────────────────────────────────────
    const nokosApi = axios.create({
        baseURL: 'https://nokosmurah.site/api/v1',
        headers: { 'Authorization': `Bearer ${ownerData.nokos_api_key}` },
        timeout: 15000
    });

    const depositApi = axios.create({
        baseURL: 'https://nokosmurah.site/api',
        headers: {
            'Authorization': `Bearer ${ownerData.nokos_api_key}`,
            'Content-Type': 'application/json'
        },
        timeout: 15000
    });

    // ── Reply Keyboard Menu Utama ─────────────────────────────────────────────
    const mainMenu = Markup.keyboard([
        ['🌐 Beli Nokos', '💳 Isi Saldo'],
        ['📱 Profil Saya', '📜 Riwayat'],
        ['📚 Panduan',     '🎧 Bantuan (CS)'],
        ['📊 Statistik']
    ]).resize();

    const MENU_BUTTONS = [
        '🌐 Beli Nokos', '💳 Isi Saldo', '📱 Profil Saya',
        '📜 Riwayat', '📚 Panduan', '🎧 Bantuan (CS)', '📊 Statistik'
    ];

    // ── Helper ────────────────────────────────────────────────────────────────
    async function getUser(userId) {
        const { data } = await supabase
            .from('users')
            .select('*')
            .eq('telegram_id', userId)
            .eq('owner_id', ownerData.telegram_id)
            .single();
        return data;
    }

    async function safeDelete(ctx, messageId) {
        try { await ctx.deleteMessage(messageId); } catch (_) {}
    }

    async function safeEditText(ctx, msgId, text, extra = {}) {
        try {
            await ctx.telegram.editMessageText(ctx.chat.id, msgId, undefined, text, extra);
        } catch (_) {
            await ctx.reply(text, extra).catch(() => {});
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 1. /start
    // ─────────────────────────────────────────────────────────────────────────
    bot.start(async (ctx) => {
        ctx.session = {};
        const userId = ctx.from.id;

        const { data: user } = await supabase
            .from('users')
            .upsert(
                {
                    telegram_id: userId,
                    owner_id:    ownerData.telegram_id,
                    username:    ctx.from.username || null
                },
                { onConflict: 'telegram_id, owner_id' }
            )
            .select()
            .single();

        const text =
            `👋 Halo, <b>${ctx.from.first_name || 'Pengguna'}</b>!\n\n`
            + `<blockquote>🚀 Selamat datang di layanan Beli Nomor OTP Otomatis. Sistem Online 24 Jam.</blockquote>\n\n`
            + `👤 <b>AKUN ANDA</b>\n`
            + `▪️ <b>ID</b>      : <code>${userId}</code>\n`
            + `💰 <b>Saldo</b>   : Rp ${Number(user?.balance || 0).toLocaleString('id-ID')}\n\n`
            + `<i>Pilih menu di bawah untuk mulai:</i>`;

        await ctx.reply(text, { parse_mode: 'HTML', ...mainMenu });
    });

    // ─────────────────────────────────────────────────────────────────────────
    // 2. ISI SALDO / DEPOSIT
    // ─────────────────────────────────────────────────────────────────────────
    bot.hears('💳 Isi Saldo', async (ctx) => {
        ctx.session = ctx.session || {};
        ctx.session.step = null;

        await ctx.reply(
            `💳 <b>ISI SALDO</b>\n\nPilih nominal deposit. Pembayaran via <b>QRIS Otomatis</b>.\n`
            + `\n<i>✅ Saldo masuk otomatis setelah pembayaran berhasil.</i>`,
            {
                parse_mode: 'HTML',
                ...Markup.inlineKeyboard([
                    [
                        Markup.button.callback('Rp 10.000',  'depo_10000'),
                        Markup.button.callback('Rp 20.000',  'depo_20000')
                    ],
                    [
                        Markup.button.callback('Rp 50.000',  'depo_50000'),
                        Markup.button.callback('Rp 100.000', 'depo_100000')
                    ],
                    [
                        Markup.button.callback('Rp 200.000', 'depo_200000'),
                        Markup.button.callback('Rp 500.000', 'depo_500000')
                    ],
                    [Markup.button.callback('📝 Nominal Lain', 'depo_custom')]
                ])
            }
        );
    });

    bot.action(/^depo_(\d+)$/, async (ctx) => {
        await ctx.answerCbQuery();
        await prosesDeposit(ctx, parseInt(ctx.match[1]));
    });

    bot.action('depo_custom', async (ctx) => {
        await ctx.answerCbQuery();
        ctx.session = ctx.session || {};
        ctx.session.step = 'WAITING_DEPO_AMOUNT';
        await ctx.reply(
            '📝 Ketik nominal deposit (minimal Rp 2.000):\n\nContoh: <code>15000</code>',
            { parse_mode: 'HTML' }
        );
    });

    async function prosesDeposit(ctx, amount) {
        const loadingMsg = await ctx.reply('⏳ <i>Membuat tagihan QRIS...</i>', { parse_mode: 'HTML' });
        try {
            const response = await depositApi.post('/deposit/create', { amount });

            if (response.data && response.data.success) {
                const dep = response.data;
                const qrUrl = `https://quickchart.io/qr?text=${encodeURIComponent(dep.qr_string)}&size=350&margin=2`;

                const text =
                    `✅ <b>TAGIHAN DIBUAT!</b>\n\n`
                    + `🆔 <b>Order ID  :</b> <code>${dep.order_id}</code>\n`
                    + `💰 <b>Total Bayar:</b> Rp ${Number(dep.total_payment).toLocaleString('id-ID')}\n\n`
                    + `<i>Scan QRIS di atas via M-Banking atau E-Wallet (GoPay, OVO, DANA, dll).\n`
                    + `Saldo masuk otomatis setelah pembayaran berhasil.</i>`;

                await safeDelete(ctx, loadingMsg.message_id);
                await ctx.replyWithPhoto({ url: qrUrl }, { caption: text, parse_mode: 'HTML' });
            } else {
                const errMsg = response.data?.message || 'Server menolak permintaan.';
                await safeEditText(ctx, loadingMsg.message_id, `❌ <b>Gagal:</b> ${errMsg}`, { parse_mode: 'HTML' });
            }
        } catch (error) {
            const errMsg = error.response?.data?.message || 'Tidak dapat terhubung ke server.';
            await safeEditText(ctx, loadingMsg.message_id, `❌ <b>Deposit Gagal:</b> ${errMsg}`, { parse_mode: 'HTML' });
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 3. BELI NOKOS — Pilih Negara (dengan paginasi)
    // ─────────────────────────────────────────────────────────────────────────
    bot.hears('🌐 Beli Nokos', async (ctx) => {
        ctx.session = ctx.session || {};
        ctx.session.step = null;
        await tampilkanNegara(ctx, 0);
    });

    async function tampilkanNegara(ctx, page = 0, searchQuery = '') {
        const loadingMsg = await ctx.reply('⏳ <i>Memuat daftar negara...</i>', { parse_mode: 'HTML' });
        try {
            const response  = await nokosApi.get('/catalog/countries');
            let countries   = response.data.data || [];

            if (searchQuery) {
                countries = countries.filter(c =>
                    c.name.toLowerCase().includes(searchQuery.toLowerCase())
                );
            }

            if (countries.length === 0) {
                return safeEditText(ctx, loadingMsg.message_id,
                    `❌ Negara "<b>${searchQuery}</b>" tidak ditemukan.`, { parse_mode: 'HTML' }
                );
            }

            const LIMIT      = 8;
            const totalPages = Math.ceil(countries.length / LIMIT);
            const safePage   = Math.min(Math.max(page, 0), totalPages - 1);
            const items      = countries.slice(safePage * LIMIT, (safePage + 1) * LIMIT);

            const keyboard = [];
            for (let i = 0; i < items.length; i += 2) {
                const row = [
                    Markup.button.callback(
                        `${items[i].emoji || '🌐'} ${items[i].name}`,
                        `sel_ct_${items[i].id}`
                    )
                ];
                if (items[i + 1]) {
                    row.push(Markup.button.callback(
                        `${items[i + 1].emoji || '🌐'} ${items[i + 1].name}`,
                        `sel_ct_${items[i + 1].id}`
                    ));
                }
                keyboard.push(row);
            }

            const navRow = [];
            if (safePage > 0)             navRow.push(Markup.button.callback('⬅️ Prev', `ct_pg_${safePage - 1}`));
            navRow.push(Markup.button.callback(`📄 ${safePage + 1}/${totalPages}`, 'noop'));
            if (safePage < totalPages - 1) navRow.push(Markup.button.callback('Next ➡️', `ct_pg_${safePage + 1}`));

            keyboard.push(navRow);
            keyboard.push([Markup.button.callback('🔍 Cari Negara', 'search_country')]);

            await safeDelete(ctx, loadingMsg.message_id);
            await ctx.reply(
                `🌎 <b>Pilih Negara</b>  (Hal ${safePage + 1}/${totalPages})\n\nPilih negara tujuan OTP Anda:`,
                { parse_mode: 'HTML', ...Markup.inlineKeyboard(keyboard) }
            );
        } catch (error) {
            await safeEditText(ctx, loadingMsg.message_id, '❌ Gagal memuat daftar negara. Coba lagi nanti.');
        }
    }

    bot.action(/^ct_pg_(\d+)$/, async (ctx) => {
        await ctx.answerCbQuery();
        await safeDelete(ctx);
        await tampilkanNegara(ctx, parseInt(ctx.match[1]));
    });

    bot.action('search_country', async (ctx) => {
        await ctx.answerCbQuery();
        ctx.session = ctx.session || {};
        ctx.session.step = 'SEARCH_COUNTRY';
        await ctx.reply(
            '🔍 Ketik nama negara yang dicari:\n\nContoh: <code>Indonesia</code>',
            { parse_mode: 'HTML' }
        );
    });

    bot.action('noop', async (ctx) => ctx.answerCbQuery());

    // ─────────────────────────────────────────────────────────────────────────
    // 4. PILIH LAYANAN (berdasarkan Negara)
    // ─────────────────────────────────────────────────────────────────────────
    bot.action(/^sel_ct_(\d+)$/, async (ctx) => {
        await ctx.answerCbQuery();
        const countryId = ctx.match[1];
        ctx.session = ctx.session || {};
        ctx.session.currentCountryId = countryId;
        await safeDelete(ctx);
        await tampilkanLayanan(ctx, countryId, 0);
    });

    async function tampilkanLayanan(ctx, countryId, page = 0) {
        const loadingMsg = await ctx.reply('⏳ <i>Memuat layanan...</i>', { parse_mode: 'HTML' });
        try {
            const response = await nokosApi.get(`/catalog/services?country_id=${countryId}`);
            const services = response.data.data || [];

            if (services.length === 0) {
                return safeEditText(ctx, loadingMsg.message_id,
                    '❌ Tidak ada layanan tersedia untuk negara ini.'
                );
            }

            const LIMIT      = 8;
            const totalPages = Math.ceil(services.length / LIMIT);
            const safePage   = Math.min(Math.max(page, 0), totalPages - 1);
            const items      = services.slice(safePage * LIMIT, (safePage + 1) * LIMIT);

            const keyboard = [];
            for (let i = 0; i < items.length; i += 2) {
                const row = [
                    Markup.button.callback(items[i].name, `sel_sv_${countryId}_${items[i].id}`)
                ];
                if (items[i + 1]) {
                    row.push(Markup.button.callback(items[i + 1].name, `sel_sv_${countryId}_${items[i + 1].id}`));
                }
                keyboard.push(row);
            }

            const navRow = [];
            if (safePage > 0)             navRow.push(Markup.button.callback('⬅️ Prev', `sv_pg_${countryId}_${safePage - 1}`));
            navRow.push(Markup.button.callback(`📄 ${safePage + 1}/${totalPages}`, 'noop'));
            if (safePage < totalPages - 1) navRow.push(Markup.button.callback('Next ➡️', `sv_pg_${countryId}_${safePage + 1}`));

            keyboard.push(navRow);
            keyboard.push([Markup.button.callback('🔙 Kembali ke Negara', 'back_to_country')]);

            await safeDelete(ctx, loadingMsg.message_id);
            await ctx.reply(
                `📱 <b>Pilih Layanan</b>  (Hal ${safePage + 1}/${totalPages})\n\nPilih platform tujuan OTP:`,
                { parse_mode: 'HTML', ...Markup.inlineKeyboard(keyboard) }
            );
        } catch (error) {
            await safeEditText(ctx, loadingMsg.message_id, '❌ Gagal memuat layanan. Coba lagi nanti.');
        }
    }

    bot.action(/^sv_pg_(\d+)_(\d+)$/, async (ctx) => {
        await ctx.answerCbQuery();
        await safeDelete(ctx);
        await tampilkanLayanan(ctx, ctx.match[1], parseInt(ctx.match[2]));
    });

    bot.action('back_to_country', async (ctx) => {
        await ctx.answerCbQuery();
        await safeDelete(ctx);
        await tampilkanNegara(ctx, 0);
    });

    // ─────────────────────────────────────────────────────────────────────────
    // 5. KATALOG PRODUK & KONFIRMASI PESANAN
    // ─────────────────────────────────────────────────────────────────────────
    bot.action(/^sel_sv_(\d+)_(\d+)$/, async (ctx) => {
        await ctx.answerCbQuery();
        const countryId  = ctx.match[1];
        const platformId = ctx.match[2];
        await safeDelete(ctx);

        const loadingMsg = await ctx.reply('⏳ <i>Mengecek ketersediaan...</i>', { parse_mode: 'HTML' });
        try {
            const response = await nokosApi.get(
                `/catalog/products?country_id=${countryId}&platform_id=${platformId}`
            );
            const products = response.data.data || [];

            if (products.length === 0) {
                return safeEditText(ctx, loadingMsg.message_id,
                    '❌ Stok habis untuk layanan ini. Silakan coba layanan lain.'
                );
            }

            const p          = products[0];
            const margin     = ownerData.margin || 300;
            const finalPrice = p.price + margin;

            ctx.session = ctx.session || {};
            ctx.session.tempOrder = {
                productId:   p.id,
                countryId,
                platformId,
                finalPrice,
                productName: p.name
            };

            const text =
                `🛒 <b>KONFIRMASI PESANAN</b>\n\n`
                + `▪️ <b>Layanan :</b> ${p.name}\n`
                + `▪️ <b>Harga   :</b> Rp ${Number(finalPrice).toLocaleString('id-ID')}\n`
                + `▪️ <b>Stok    :</b> ${p.available} nomor\n\n`
                + `<i>Saldo Anda akan otomatis terpotong setelah konfirmasi.</i>`;

            await safeDelete(ctx, loadingMsg.message_id);
            await ctx.reply(text, {
                parse_mode: 'HTML',
                ...Markup.inlineKeyboard([
                    [
                        Markup.button.callback('✅ Beli Sekarang', 'buy_exec'),
                        Markup.button.callback('❌ Batal',          'cancel_order')
                    ]
                ])
            });
        } catch (error) {
            await safeEditText(ctx, loadingMsg.message_id, '❌ Gagal memuat produk. Coba lagi nanti.');
        }
    });

    bot.action('buy_exec', async (ctx) => {
        await ctx.answerCbQuery();
        ctx.session = ctx.session || {};
        const orderData = ctx.session.tempOrder;

        if (!orderData) {
            return ctx.reply('❌ Sesi pesanan habis. Silakan ulangi dari awal.');
        }

        const loadingMsg = await ctx.reply('⏳ <i>Memproses pesanan...</i>', { parse_mode: 'HTML' });
        try {
            const response = await nokosApi.post('/order/buy', {
                product_id:  orderData.productId,
                country_id:  orderData.countryId,
                platform_id: orderData.platformId
            });

            if (response.data.success) {
                const order = response.data.data;
                ctx.session.tempOrder = null;

                const text =
                    `✅ <b>PESANAN BERHASIL!</b>\n\n`
                    + `📱 <b>Nomor       :</b> <code>${order.phone_number}</code>\n`
                    + `⏳ <b>Status      :</b> Menunggu OTP masuk...\n`
                    + `⌛ <b>Aktif sampai:</b> ${order.expires_at}\n\n`
                    + `<i>Simpan nomor di atas. OTP akan diterima di nomor tersebut.</i>`;

                await safeDelete(ctx, loadingMsg.message_id);
                await ctx.reply(text, { parse_mode: 'HTML' });
            } else {
                const errMsg = response.data?.message || 'Pesanan gagal diproses.';
                await safeEditText(ctx, loadingMsg.message_id, `❌ <b>Order Gagal:</b> ${errMsg}`, { parse_mode: 'HTML' });
            }
        } catch (error) {
            const errMsg = error.response?.data?.message || 'Tidak dapat terhubung ke server.';
            await safeEditText(ctx, loadingMsg.message_id, `❌ <b>Order Gagal:</b> ${errMsg}`, { parse_mode: 'HTML' });
        }
    });

    bot.action('cancel_order', async (ctx) => {
        await ctx.answerCbQuery('Pesanan dibatalkan');
        ctx.session = ctx.session || {};
        ctx.session.tempOrder = null;
        await safeDelete(ctx);
        await ctx.reply('❌ Pesanan dibatalkan.', mainMenu);
    });

    // ─────────────────────────────────────────────────────────────────────────
    // 6. PROFIL SAYA
    // ─────────────────────────────────────────────────────────────────────────
    bot.hears('📱 Profil Saya', async (ctx) => {
        const userId = ctx.from.id;
        const user   = await getUser(userId);

        const text =
            `👤 <b>PROFIL SAYA</b>\n\n`
            + `🆔 <b>ID        :</b> <code>${userId}</code>\n`
            + `👤 <b>Nama      :</b> ${ctx.from.first_name || '-'} ${ctx.from.last_name || ''}\n`
            + `📛 <b>Username  :</b> ${ctx.from.username ? '@' + ctx.from.username : 'Tidak ada'}\n`
            + `💰 <b>Saldo     :</b> Rp ${Number(user?.balance || 0).toLocaleString('id-ID')}\n\n`
            + `<i>Tambah saldo via menu 💳 Isi Saldo</i>`;

        await ctx.reply(text, { parse_mode: 'HTML' });
    });

    // ─────────────────────────────────────────────────────────────────────────
    // 7. RIWAYAT PESANAN
    // ─────────────────────────────────────────────────────────────────────────
    bot.hears('📜 Riwayat', async (ctx) => {
        const loadingMsg = await ctx.reply('⏳ <i>Memuat riwayat...</i>', { parse_mode: 'HTML' });
        try {
            const response = await nokosApi.get('/order/history');
            const orders   = response.data.data || [];

            if (orders.length === 0) {
                return safeEditText(ctx, loadingMsg.message_id,
                    '📜 <b>Riwayat Pesanan</b>\n\n<i>Belum ada riwayat pesanan.</i>',
                    { parse_mode: 'HTML' }
                );
            }

            let text = '📜 <b>RIWAYAT PESANAN (10 Terakhir)</b>\n\n';
            orders.slice(0, 10).forEach((o, i) => {
                const statusIcon =
                    o.status === 'completed' ? '✅' :
                    o.status === 'pending'   ? '⏳' : '❌';
                text += `${i + 1}. ${statusIcon} <code>${o.phone_number || '-'}</code>\n`
                     + `    📱 ${o.service_name || '-'} | `
                     + `Rp ${Number(o.price || 0).toLocaleString('id-ID')}\n\n`;
            });

            await safeEditText(ctx, loadingMsg.message_id, text, { parse_mode: 'HTML' });
        } catch (error) {
            await safeEditText(ctx, loadingMsg.message_id,
                '❌ Gagal memuat riwayat. Coba lagi nanti.', { parse_mode: 'HTML' }
            );
        }
    });

    // ─────────────────────────────────────────────────────────────────────────
    // 8. PANDUAN
    // ─────────────────────────────────────────────────────────────────────────
    bot.hears('📚 Panduan', async (ctx) => {
        const text =
            `📚 <b>PANDUAN PENGGUNAAN</b>\n\n`
            + `<b>💳 Cara Isi Saldo:</b>\n`
            + `  1. Klik menu <b>💳 Isi Saldo</b>\n`
            + `  2. Pilih nominal atau masukkan nominal kustom\n`
            + `  3. Scan QRIS via M-Banking / E-Wallet\n`
            + `  4. Saldo masuk otomatis\n\n`
            + `<b>🌐 Cara Beli Nomor OTP:</b>\n`
            + `  1. Klik menu <b>🌐 Beli Nokos</b>\n`
            + `  2. Pilih negara tujuan\n`
            + `  3. Pilih platform (WhatsApp, Telegram, dll)\n`
            + `  4. Konfirmasi & bayar dengan saldo\n`
            + `  5. Nomor langsung muncul ✅\n\n`
            + `<b>⚠️ Catatan Penting:</b>\n`
            + `  ▪️ Saldo yang sudah digunakan tidak dapat dikembalikan\n`
            + `  ▪️ Nomor aktif dalam waktu terbatas\n`
            + `  ▪️ Hubungi CS jika ada kendala`;

        await ctx.reply(text, { parse_mode: 'HTML' });
    });

    // ─────────────────────────────────────────────────────────────────────────
    // 9. BANTUAN CS
    // ─────────────────────────────────────────────────────────────────────────
    bot.hears('🎧 Bantuan (CS)', async (ctx) => {
        const csContact = ownerData.cs_contact || '<i>Belum dikonfigurasi oleh admin.</i>';

        const text =
            `🎧 <b>BANTUAN & CUSTOMER SERVICE</b>\n\n`
            + `Butuh bantuan? Hubungi CS kami:\n\n`
            + `${csContact}\n\n`
            + `⏰ <b>Jam Operasional:</b> 24 Jam`;

        await ctx.reply(text, { parse_mode: 'HTML' });
    });

    // ─────────────────────────────────────────────────────────────────────────
    // 10. STATISTIK
    // ─────────────────────────────────────────────────────────────────────────
    bot.hears('📊 Statistik', async (ctx) => {
        const loadingMsg = await ctx.reply('⏳ <i>Memuat statistik...</i>', { parse_mode: 'HTML' });
        try {
            const balRes  = await nokosApi.get('/balance');
            const balance = balRes.data?.data?.balance ?? balRes.data?.balance ?? 0;

            const text =
                `📊 <b>STATISTIK LAYANAN</b>\n\n`
                + `💰 <b>Saldo Nokos  :</b> Rp ${Number(balance).toLocaleString('id-ID')}\n`
                + `📈 <b>Margin Order :</b> +Rp ${Number(ownerData.margin || 300).toLocaleString('id-ID')}\n\n`
                + `<i>Update: ${new Date().toLocaleString('id-ID')}</i>`;

            await safeEditText(ctx, loadingMsg.message_id, text, { parse_mode: 'HTML' });
        } catch (error) {
            await safeEditText(ctx, loadingMsg.message_id, '❌ Gagal memuat statistik.', { parse_mode: 'HTML' });
        }
    });

    // ─────────────────────────────────────────────────────────────────────────
    // 11. HANDLER TEKS — State Machine (Search & Custom Deposit)
    // ─────────────────────────────────────────────────────────────────────────
    bot.on('text', async (ctx, next) => {
        ctx.session = ctx.session || {};
        const text  = ctx.message.text;
        const state = ctx.session.step;

        if (MENU_BUTTONS.includes(text)) return next();

        if (state === 'SEARCH_COUNTRY') {
            ctx.session.step = null;
            if (text.trim().length < 2) {
                return ctx.reply('❌ Kata kunci terlalu pendek. Minimal 2 karakter.');
            }
            await tampilkanNegara(ctx, 0, text.trim());

        } else if (state === 'WAITING_DEPO_AMOUNT') {
            ctx.session.step = null;
            const amount = parseInt(text.replace(/\D/g, ''), 10);

            if (isNaN(amount) || amount < 2000) {
                return ctx.reply('❌ Nominal tidak valid. Minimal deposit adalah <b>Rp 2.000</b>.', { parse_mode: 'HTML' });
            }
            if (amount > 10_000_000) {
                return ctx.reply('❌ Nominal melebihi batas maksimum (Rp 10.000.000).');
            }
            await prosesDeposit(ctx, amount);
        }
    });

    bot.launch().catch(err =>
        console.error(`[Error] Client Bot (${token.substring(0, 10)}...) gagal: ${err.message}`)
    );

    return bot;
}

module.exports = { startClientBot };
