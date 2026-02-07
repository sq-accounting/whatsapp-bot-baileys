// ========================================================================
// WHATSAPP БОТ (BAILEYS) - ТҰРАҚТЫ НҰСҚА
// ========================================================================
// SQUARE SERVICE & KHAIYR TRAVEL бухгалтериясы
// ========================================================================

const { default: makeWASocket, DisconnectReason, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

// ========================================================================
// КОНФИГУРАЦИЯ
// ========================================================================

// .env файлдан USER_ID оқу
let USER_ID = 'YOUR_USER_ID_HERE';

if (fs.existsSync('.env')) {
    const envContent = fs.readFileSync('.env', 'utf8');
    const match = envContent.match(/USER_ID=(.+)/);
    if (match) {
        USER_ID = match[1].trim();
    }
}

const SUPABASE_URL = 'https://oujqwwaekajnyvyfohtm.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im91anF3d2Fla2Fqbnl2eWZvaHRtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0MjQwNDAsImV4cCI6MjA4NjAwMDA0MH0.giQGdjklIbmZVS38oK5GqYunMsA3rs_lmbePyaD7p8g';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

console.log('\n🔧 Конфигурация:');
console.log('   Supabase URL:', SUPABASE_URL);
console.log('   User ID:', USER_ID);
console.log('');

// ========================================================================
// AI ПАРСИНГ - Хабарламаны талдау
// ========================================================================

function parseMessage(text) {
    text = text.toLowerCase().trim();
    
    // 1. СОМА ТАБУ
    const amountMatch = text.match(/(\d+)/);
    const amount = amountMatch ? parseInt(amountMatch[1]) : null;
    
    // 2. ТҮР (кіріс/шығын)
    let type = 'income';
    
    if (text.includes('шықтым') || text.includes('төледім') || text.includes('берді') || text.includes('шығын')) {
        type = 'expense';
    }
    
    // 3. КОМПАНИЯ
    let company = 'SQUARE SERVICE';
    
    if (text.includes('khaiyr') || text.includes('хайыр') || text.includes('умра')) {
        company = 'KHAIYR TRAVEL';
    }
    
    // 4. СИПАТТАМА
    let desc = text
        .replace(/\d+/g, '')
        .replace(/(алдым|шықтым|төледім|берді|түсті|келді|khaiyr|хайыр|square)/gi, '')
        .trim();
    
    if (!desc || desc.length < 3) {
        desc = type === 'income' ? 'Кіріс' : 'Шығын';
    } else {
        desc = desc.charAt(0).toUpperCase() + desc.slice(1);
    }
    
    // 5. КАТЕГОРИЯ
    let category = type === 'income' ? 'Аударма қызметі' : 'Басқа шығыс';
    
    if (type === 'income' && (text.includes('аударма') || text.includes('құжат'))) {
        category = 'Аударма қызметі';
    } else if (type === 'income' && text.includes('умра')) {
        category = 'Умра қызметі';
    } else if (type === 'expense' && text.includes('жалақы')) {
        category = 'Жалақы';
    } else if (type === 'expense' && text.includes('салық')) {
        category = 'Салық төлемі';
    }
    
    return { amount, type, company, desc, category };
}

// ========================================================================
// SUPABASE ФУНКЦИЯЛАРЫ
// ========================================================================

async function addTransaction(data) {
    try {
        const transaction = {
            user_id: USER_ID,
            date: new Date().toISOString().split('T')[0],
            company: data.company,
            type: data.type,
            category: data.category,
            desc: data.desc,
            amount: data.amount,
            currency: 'KZT',
            amount_kzt: data.amount,
            client_id: null,
            is_transit: false,
            status: 'paid',
            updated_at: new Date().toISOString()
        };
        
        const { data: result, error } = await supabase
            .from('transactions')
            .insert([transaction])
            .select();
        
        if (error) {
            console.error('❌ Қате:', error);
            return { success: false, error: error.message };
        }
        
        return { success: true, data: result[0] };
    } catch (err) {
        console.error('❌ Қате:', err);
        return { success: false, error: err.message };
    }
}

async function getTodayStats() {
    try {
        const today = new Date().toISOString().split('T')[0];
        
        const { data, error } = await supabase
            .from('transactions')
            .select('*')
            .eq('user_id', USER_ID)
            .eq('date', today);
        
        if (error) throw error;
        
        let income = 0;
        let expense = 0;
        
        data.forEach(tx => {
            if (tx.type === 'income') income += parseFloat(tx.amount);
            else expense += parseFloat(tx.amount);
        });
        
        return { income, expense, balance: income - expense, count: data.length };
    } catch (err) {
        console.error('❌ Қате:', err);
        return null;
    }
}

async function searchClient(name) {
    try {
        const { data, error } = await supabase
            .from('clients')
            .select('*')
            .eq('user_id', USER_ID)
            .ilike('name', `%${name}%`)
            .limit(5);
        
        if (error) throw error;
        return data;
    } catch (err) {
        console.error('❌ Қате:', err);
        return [];
    }
}

// ========================================================================
// WHATSAPP БОТ - BAILEYS
// ========================================================================

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_baileys');
    
    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: false
    });
    
    // QR code көрсету
    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;
        
        if (qr) {
            console.log('\n📱 WhatsApp-қа қосылу үшін QR code-ты сканерлеңіз:\n');
            qrcode.generate(qr, { small: true });
            console.log('\n');
        }
        
        if (connection === 'close') {
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('⚠️ Қосылым жабылды. Қайта қосылу:', shouldReconnect);
            
            if (shouldReconnect) {
                setTimeout(() => startBot(), 3000);
            }
        } else if (connection === 'open') {
            console.log('✅ WhatsApp-қа қосылды!');
            console.log('🤖 Бот дайын! Хабарлама жіберіңіз.\n');
            console.log('📝 Командалар:');
            console.log('   • "5000 алдым аударма" → транзакция');
            console.log('   • "Бүгін қанша?" → есеп');
            console.log('   • "көмек" → нұсқаулық\n');
        }
    });
    
    sock.ev.on('creds.update', saveCreds);
    
    // ========================================================================
    // ХАБАРЛАМА ӨҢДЕУ
    // ========================================================================
    
    sock.ev.on('messages.upsert', async ({ messages }) => {
        const msg = messages[0];
        
        if (msg.key.fromMe) return;
        if (!msg.message) return;
        
        const text = msg.message.conversation || msg.message.extendedTextMessage?.text;
        if (!text) return;
        
        const from = msg.key.remoteJid;
        
        console.log(`\n📨 "${text}" (${from})`);
        
        try {
            const textLower = text.toLowerCase();
            
            // 1. КӨМЕК
            if (textLower.includes('көмек') || textLower.includes('help')) {
                const helpText = `🤖 *SQUARE & KHAIYR БОТ*

📝 *Командалар:*

*Транзакция:*
• "5000 алдым аударма" - кіріс
• "3000 шықтым жалақы" - шығын

*Есеп:*
• "Бүгін қанша?" - бүгінгі есеп

*Клиент:*
• "Клиент Асан" - іздеу

💡 Мысал: "7500 алдым паспорт"`;
                
                await sock.sendMessage(from, { text: helpText });
                return;
            }
            
            // 2. ЕСЕП
            if (textLower.includes('бүгін') || textLower.includes('қанша')) {
                const stats = await getTodayStats();
                
                if (stats) {
                    const text = `📊 *БҮГІНГІ ЕСЕП*

💚 Кіріс: *${stats.income.toLocaleString()} ₸*
💸 Шығын: *${stats.expense.toLocaleString()} ₸*
💰 Қалдық: *${stats.balance >= 0 ? '+' : ''}${stats.balance.toLocaleString()} ₸*

📝 Саны: ${stats.count}`;
                    
                    await sock.sendMessage(from, { text });
                } else {
                    await sock.sendMessage(from, { text: '❌ Есеп алу мүмкін болмады' });
                }
                return;
            }
            
            // 3. КЛИЕНТ
            if (textLower.includes('клиент')) {
                const nameMatch = text.match(/клиент\s+(.+)/i);
                
                if (nameMatch) {
                    const name = nameMatch[1].trim();
                    const clients = await searchClient(name);
                    
                    if (clients.length > 0) {
                        let txt = `👥 *КЛИЕНТТЕР* (${clients.length}):\n\n`;
                        
                        clients.forEach((c, i) => {
                            txt += `${i + 1}. *${c.name}*\n`;
                            txt += `   📞 ${c.phone || '-'}\n`;
                            txt += `   🏢 ${c.company}\n\n`;
                        });
                        
                        await sock.sendMessage(from, { text: txt });
                    } else {
                        await sock.sendMessage(from, { text: `❌ "${name}" табылмады` });
                    }
                } else {
                    await sock.sendMessage(from, { text: '❓ Аты: "Клиент Асан"' });
                }
                return;
            }
            
            // 4. ТРАНЗАКЦИЯ ҚОСУ
            const parsed = parseMessage(text);
            
            if (parsed.amount && parsed.amount > 0) {
                const result = await addTransaction(parsed);
                
                if (result.success) {
                    const icon = parsed.type === 'income' ? '💚' : '💸';
                    const sign = parsed.type === 'income' ? '+' : '-';
                    
                    const txt = `✅ *ҚОСЫЛДЫ!*

${icon} *${sign}${parsed.amount.toLocaleString()} ₸*
🏢 ${parsed.company}
📝 ${parsed.desc}
📅 ${new Date().toLocaleDateString()}`;
                    
                    await sock.sendMessage(from, { text: txt });
                } else {
                    await sock.sendMessage(from, { text: `❌ Қате: ${result.error}` });
                }
                return;
            }
            
            // 5. ТҮСІНБЕДІ
            await sock.sendMessage(from, { text: '❓ Түсінбедім. "Көмек" деп жазыңыз' });
            
        } catch (err) {
            console.error('❌ Қате:', err);
            await sock.sendMessage(from, { text: '❌ Қате болды' });
        }
    });
}

// ========================================================================
// БАСТАУ
// ========================================================================

console.log('🚀 WhatsApp Bot (Baileys) бастауда...\n');

startBot().catch(err => {
    console.error('❌ Бот қатесі:', err);
    process.exit(1);
});
