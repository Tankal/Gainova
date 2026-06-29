export type MealAnalysisResult = {
  meal_name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  confidence: number;
  explanation: string;
};

function parseMealJson(text: string): MealAnalysisResult {
  const cleaned = text.trim();
  const parsed = JSON.parse(cleaned);

  return {
    meal_name: String(parsed.meal_name ?? ''),
    calories: Number(parsed.calories ?? 0),
    protein: Number(parsed.protein ?? 0),
    carbs: Number(parsed.carbs ?? 0),
    fat: Number(parsed.fat ?? 0),
    confidence: Number(parsed.confidence ?? 0),
    explanation: String(parsed.explanation ?? ''),
  };
}

export async function analyzeMealWithGemini(params: {
  apiKey: string;
  imageBase64: string;
  mimeType?: string;
  note: string;
}) {
  const { apiKey, imageBase64, mimeType = 'image/jpeg', note } = params;

  const body = {
    contents: [
      {
        parts: [
          {
            text: `
Sen bir beslenme takip uygulaması için çalışan yemek analiz asistanısın.

Görevin:
- Kullanıcının yüklediği yemek fotoğrafını analiz et.
- Kullanıcının yazdığı notu dikkate al.
- Türkiye'deki tipik porsiyonları baz al.
- En olası öğünü ve tahmini makroları ver.
- Belirsizlik varsa makul tahmin yap ama abartma.
- Sadece geçerli JSON döndür.
- Markdown kullanma.
- Kod bloğu kullanma.
- JSON dışına hiçbir şey yazma.

Kurallar:
- calories, protein, carbs, fat alanları sayı olsun.
- confidence 0 ile 1 arasında sayı olsun.
- meal_name kısa ve anlaşılır olsun.
- explanation kısa olsun.
- Eğer not ile foto çelişirse notu daha güçlü sinyal kabul et.

Beklenen çıktı:
{
  "meal_name": "1.5 porsiyon iskender",
  "calories": 950,
  "protein": 42,
  "carbs": 78,
  "fat": 48,
  "confidence": 0.78,
  "explanation": "Fotoğrafta et, pide ve soslu bir tabak görünüyor; kullanıcı notundaki bol yağlı ifadesi yağ ve kaloriyi artırdı."
}

Kullanıcı notu:
${note || 'Not yok'}
            `.trim(),
          },
          {
            inline_data: {
              mime_type: mimeType,
              data: imageBase64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
    },
  };

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    const message = data?.error?.message || 'Gemini isteği başarısız oldu.';
    throw new Error(message);
  }

  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    throw new Error('AI boş yanıt döndü.');
  }

  return parseMealJson(text);
}