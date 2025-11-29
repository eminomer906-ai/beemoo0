// Bot bilgilerini localStorage'a kaydetmek için
const BOT_STORAGE_KEY = 'beemo_bots';

// Varsayılan bot (sizin botunuz)
const DEFAULT_BOT = {
    token: '8598030228:AAGrSFUdoAmeKNLAM_-c8tO0MRNzeiQd__I',
    chatId: '6728724034',
    code: 'EMOYA',
    name: 'Varsayılan Bot',
    isDefault: true
};

// Sayfa yüklendiğinde
document.addEventListener('DOMContentLoaded', function() {
    loadBotsFromStorage();
    updateActiveBotsList();
    
    // Hedef bot seçimi değiştiğinde
    document.getElementById('targetBot').addEventListener('change', function() {
        const secretCodeGroup = document.getElementById('secretCodeGroup');
        if (this.value === 'custom') {
            secretCodeGroup.classList.remove('hidden');
        } else {
            secretCodeGroup.classList.add('hidden');
        }
    });
    
    // Soru gönderme işlemi
    document.getElementById('sendQuestion').addEventListener('click', async function() {
        const username = document.getElementById('username').value.trim();
        const question = document.getElementById('question').value.trim();
        const targetBot = document.getElementById('targetBot').value;
        const secretCode = document.getElementById('secretCode').value.trim();
        
        // Hata mesajlarını gizle
        hideAllMessages();
        
        if (!username || !question) {
            showMessage('questionError');
            return;
        }
        
        // Butonu loading yap
        const button = this;
        const originalText = button.textContent;
        button.textContent = 'Gönderiliyor...';
        button.classList.add('loading');
        
        try {
            let bot;
            
            if (targetBot === 'default') {
                // Varsayılan bota gönder
                bot = DEFAULT_BOT;
            } else {
                // Gizli koda göre bot bul
                bot = findBotByCode(secretCode);
                if (!bot) {
                    showMessage('invalidCodeError');
                    return;
                }
            }
            
            // Telegram'a gönder
            await sendToTelegramBot(bot.token, bot.chatId, username, question, bot.code);
            showMessage('questionSuccess');
            
            // Formu temizle
            document.getElementById('username').value = '';
            document.getElementById('question').value = '';
            document.getElementById('secretCode').value = '';
            
        } catch (error) {
            console.error('Telegram gönderim hatası:', error);
            showMessage('telegramError');
        } finally {
            // Butonu eski haline getir
            button.textContent = originalText;
            button.classList.remove('loading');
        }
    });
    
    // Bot bağlama işlemi
    document.getElementById('setupBot').addEventListener('click', async function() {
        const botToken = document.getElementById('userBotToken').value.trim();
        const chatId = document.getElementById('userChatId').value.trim();
        const botName = document.getElementById('botName').value.trim() || 'Özel Bot';
        
        hideAllMessages();
        
        if (!botToken || !chatId) {
            showMessage('botError');
            return;
        }
        
        // Butonu loading yap
        const button = this;
        const originalText = button.textContent;
        button.textContent = 'Bot Bağlanıyor...';
        button.classList.add('loading');
        
        try {
            // Bot token'ını test et
            const isValid = await testBotToken(botToken);
            
            if (isValid) {
                // Benzersiz kod oluştur
                const code = generateUniqueCode();
                
                // Yeni bot oluştur
                const newBot = {
                    token: botToken,
                    chatId: chatId,
                    code: code,
                    name: botName,
                    isDefault: false
                };
                
                // Botu kaydet
                saveBot(newBot);
                
                // Kullanıcıya kodunu göster
                document.getElementById('userCode').textContent = code;
                showMessage('botSuccess');
                
                // Listeyi güncelle
                updateActiveBotsList();
                
                // Formu temizle
                document.getElementById('userBotToken').value = '';
                document.getElementById('userChatId').value = '';
                document.getElementById('botName').value = '';
                
            } else {
                showMessage('botError');
            }
            
        } catch (error) {
            console.error('Bot test hatası:', error);
            showMessage('botError');
        } finally {
            // Butonu eski haline getir
            button.textContent = originalText;
            button.classList.remove('loading');
        }
    });
});

// Botları localStorage'dan yükle
function loadBotsFromStorage() {
    const stored = localStorage.getItem(BOT_STORAGE_KEY);
    if (stored) {
        try {
            const bots = JSON.parse(stored);
            // Varsayılan botu her zaman ekle
            if (!bots.find(bot => bot.code === 'EMOYA')) {
                bots.push(DEFAULT_BOT);
            }
            // Bots değişkenini güncelle
            window.bots = bots;
        } catch (e) {
            console.error('Bot verisi yüklenirken hata:', e);
            window.bots = [DEFAULT_BOT];
        }
    } else {
        window.bots = [DEFAULT_BOT];
    }
}

// Botu kaydet
function saveBot(bot) {
    if (!window.bots.find(b => b.code === bot.code)) {
        window.bots.push(bot);
        localStorage.setItem(BOT_STORAGE_KEY, JSON.stringify(window.bots));
    }
}

// Koda göre bot bul
function findBotByCode(code) {
    return window.bots.find(bot => bot.code === code.toUpperCase());
}

// Telegram'a mesaj gönderme
async function sendToTelegramBot(botToken, chatId, username, question, botCode) {
    const botName = botCode === 'EMOYA' ? 'Varsayılan Bot' : `Bot (${botCode})`;
    const message = `🆕 Yeni Soru!\n\n👤 Kullanıcı: @${username}\n❓ Soru: ${question}\n🤖 Hedef: ${botName}\n⏰ Zaman: ${new Date().toLocaleString('tr-TR')}\n\n#soru #${botCode.toLowerCase()}`;
    
    const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
    
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                chat_id: chatId,
                text: message,
                parse_mode: 'HTML'
            })
        });
        
        const result = await response.json();
        
        if (!result.ok) {
            throw new Error(result.description);
        }
        
        return result;
    } catch (error) {
        console.error('Telegram API hatası:', error);
        throw error;
    }
}

// Bot token test etme
async function testBotToken(botToken) {
    try {
        const response = await fetch(`https://api.telegram.org/bot${botToken}/getMe`);
        const result = await response.json();
        return result.ok;
    } catch (error) {
        return false;
    }
}

// Benzersiz kod oluşturma
function generateUniqueCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code;
    let attempts = 0;
    
    do {
        code = '';
        for (let i = 0; i < 6; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        attempts++;
    } while (findBotByCode(code) && attempts < 10);
    
    return code;
}

// Aktif botları listeleme
function updateActiveBotsList() {
    const container = document.getElementById('activeBots');
    if (!container) return;
    
    container.innerHTML = '';
    
    window.bots.forEach(bot => {
        const botElement = document.createElement('div');
        botElement.className = 'bot-card';
        botElement.innerHTML = `
            <div class="bot-code">${bot.code}</div>
            <div class="bot-name">${bot.isDefault ? '🤖' : '🔐'} ${bot.name}</div>
        `;
        container.appendChild(botElement);
    });
}

// Mesaj gösterme fonksiyonları
function showMessage(id) {
    const element = document.getElementById(id);
    if (element) {
        element.classList.remove('hidden');
    }
}

function hideMessage(id) {
    const element = document.getElementById(id);
    if (element) {
        element.classList.add('hidden');
    }
}

function hideAllMessages() {
    const messages = ['questionSuccess', 'questionError', 'telegramError', 'invalidCodeError', 'botSuccess', 'botError'];
    messages.forEach(hideMessage);
}