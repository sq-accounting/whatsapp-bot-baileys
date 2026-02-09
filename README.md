# WhatsApp Business бот (Meta Cloud API)

Мақсат: аударма және тур қызметтері үшін лид жинау, баға/мерзім сұрау, тапсырысты тіркеу.

## 📁 Файл құрылымы
```
.
├── src
│   ├── config.ts
│   ├── index.ts
│   ├── services
│   │   ├── conversation.ts
│   │   ├── sheets.ts
│   │   └── whatsapp.ts
│   └── utils
│       └── logger.ts
├── .env.example
├── package.json
└── tsconfig.json
```

## 🧭 Архитектура жоспары
- **Webhook қабаты (Express)**: Meta WhatsApp Cloud API webhook-тарын қабылдайды, verify өңдейді.
- **Conversation state**: user -> қадам (тіл таңдау → қызмет → бриф).
- **Сервистер**:
  - `whatsapp.ts`: Cloud API-ға message жіберу.
  - `sheets.ts`: Google Sheets-ке лид жазу және статус іздеу.
- **Config/Logs**: `.env` арқылы конфиг, минималды логтар.

## ⚙️ Орнату

### 1) Пакеттерді орнату
```bash
npm install
```

### 2) .env жасау
`.env.example` көшіріп, `.env` жасаңыз:
```
PORT=3000
TOKEN=your_meta_whatsapp_cloud_api_token
PHONE_NUMBER_ID=your_phone_number_id
VERIFY_TOKEN=your_webhook_verify_token
SHEET_ID=your_google_sheet_id
GOOGLE_CREDENTIALS_JSON={...}
```

> `GOOGLE_CREDENTIALS_JSON` — Google Service Account JSON-ды толық (бір жолда) орналастырыңыз.

### 3) Google Sheets дайындау
1. Google Sheet ашыңыз, атауын `Leads` деп қойыңыз.
2. 1-қатарға колонкалар:
   ```
   id | createdAt | status | language | service | fullName | phone | city | documentOrRoute | volume | deadline | note
   ```
3. Service Account email-ға sheet-ке Editor рұқсатын беріңіз.

### 4) Локалды іске қосу
```bash
npm run dev
```

### 5) Продакшн build
```bash
npm run build
npm start
```

## 🌐 Webhook баптау (Meta Cloud API)
1. Meta Developer → WhatsApp → Configuration.
2. Webhook URL: `https://<your-domain>/webhook`
3. Verify Token: `.env` ішіндегі `VERIFY_TOKEN`.
4. Subscribe to messages events.

## 📌 Командалар
- `/help` — командалар тізімі.
- `/status ID` — статус қайтару.

## ✅ Тест кейстер
1. **Тіл таңдау**: қолданушы `KZ` / `RU` жібереді → келесі қадам.
2. **Қате тіл**: `English` → қайта таңдау сұрайды.
3. **Қызмет таңдауы**: `Аударма` / `Тур` → бриф жинауға өтеді.
4. **Бриф толық**: барлық сұрақтарға жауап берген соң, Sheets-ке жазылады және ID келеді.
5. **/status дұрыс ID**: статус қайтарылады.
6. **/status қате ID**: ID табылмады деп жауап.
7. **/help**: командалар тізімі.

## 🛟 Ескертулер
- Бот state-і memory-де, restart болғанда диалог қайта басталады.
- Қате өңдеу/логтар базалық деңгейде қосылған.
