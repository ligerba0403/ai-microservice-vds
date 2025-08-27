// ai-microservice/ai-server.js DOSYASININ YENİ İÇERİĞİ

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const logger = require('./loggingClient');
const OpenAI = require('openai');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use((req, res, next) => {
    logger.log('ai-microservice', 'INFO', `${req.method} ${req.originalUrl}`, { body: req.body });
    next();
});

const API_KEY = process.env.MICROSERVICE_API_KEY;

app.use((req, res, next) => {
    if (!API_KEY || req.headers['x-api-key'] !== API_KEY) {
        return res.status(401).json({ msg: 'Yetkisiz' });
    }
    next();
});

const PORT = process.env.PORT || 5007;
// OpenAI ayarları
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4.1-mini';
const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

// GÜNCELLENMİŞ HATA YÖNETİMİ FONKSİYONU
const handleError = (res, error, message) => {
    console.error(`HATA: ${message}`, error.message);
    if (error.response) {
        console.error('OpenAI API Yanıtı (Status):', error.response.status);
        console.error('OpenAI API Yanıtı (Data):', JSON.stringify(error.response.data, null, 2));
    }
    logger.log('ai-microservice', 'ERROR', message, { error: error.message, stack: error.stack });
    if (res && !res.headersSent) {
        const userMessage = message + '. Detaylar için AI Mikroservisi konsolunu kontrol edin.';
        res.status(500).json({ msg: userMessage, error: error.message });
    }
};

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

// PDF Analizi için kullanılan endpoint
app.post('/generate-analysis', async (req, res) => {
    // ... Bu fonksiyonun içeriği aynı kalacak ...
});

// Ders Programı Endpoint'i
app.post('/generate-study-plan', async (req, res) => {
    const { wrongTopics, wrongKazanims } = req.body;

    if (!Array.isArray(wrongTopics) || !Array.isArray(wrongKazanims) ||
        wrongTopics.length === 0 || wrongTopics.length !== wrongKazanims.length) {
        return res.status(400).json({ msg: 'wrongTopics ve wrongKazanims aynı uzunlukta listeler olmalıdır.' });
    }

    const topicsStr = wrongTopics.join('; ');
    const kazanimsStr = wrongKazanims.join('; ');

    const prompt = `
Yanlış yapılan ders/konular: ${topicsStr}
Bu konulara ait kazanım açıklamaları (aynı sırayla): ${kazanimsStr}

Her konu için "Konu Çalışması" etkinliği planla; haftada ≥2 tekrar, ilk tekrar 2-3 gün sonra olsun.
Zorluk seviyesini (Kolay/Orta/Zor), çalışma notu ve kaynak önerisi ekle.
Program 1 hafta; gün adı ver, saat verme.
Sadece CSV ver.
Çıktı başlık: Gün,Ders,Konusu,Kazanım,Etkinlik Türü,Zorluk Seviyesi,Çalışma Notu,Kaynak Önerisi
    `;

    const maxRetries = 3;
    let attempt = 0;

    while (attempt < maxRetries) {
        try {
            console.log(`[Deneme ${attempt + 1}/${maxRetries}] AI Ders Programı için istek gönderiliyor...`);
            const response = await openai.responses.create({
                model: OPENAI_MODEL,
                input: [
                    {
                        role: "system",
                        content: "You are an educational coach. Reply only CSV with header Gün,Ders,Konusu,Kazanım,Etkinlik Türü,Zorluk Seviyesi,Çalışma Notu,Kaynak Önerisi.",
                    },
                    { role: "user", content: prompt }
                ],
                temperature: 0.7,
                max_output_tokens: 1024
            });

            if (!response.output_text) {
                throw new Error("Modelden beklenen formatta bir yanıt alınamadı (output_text boş).");
            }
            let responseText = response.output_text
                .replace(/```csv/g, "")
                .replace(/```/g, "")
                .trim();

            if (!responseText.startsWith('Gün,Ders,Konusu,Kazanım,Etkinlik Türü,Zorluk Seviyesi,Çalışma Notu,Kaynak Önerisi')) {
                throw new Error('Modelden beklenen formatta CSV başlığı alınamadı.');
            }
            res.setHeader('Content-Type', 'text/csv');
            return res.status(200).send(responseText);
        } catch (error) {
            attempt++;
            console.error(`[Deneme ${attempt}] AI programı oluşturma hatası: ${error.message}`);
            if (attempt < maxRetries) {
                await delay(2000 * attempt);
            } else {
                handleError(res, error, 'Tüm yeniden denemelere rağmen AI ders programı oluşturulamadı.');
                return;
            }
        }
    }
});

app.listen(PORT, () => {
    console.log(`AI Mikroservisi http://localhost:${PORT} adresinde çalışıyor.`);
    logger.log('ai-microservice', 'INFO', `AI Mikroservisi ${PORT} portunda çalışıyor.`);
});
