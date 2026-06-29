export type PriorityMode = 'balanced' | 'protein' | 'calorie';

export type MealSuggestion = {
  title: string;
  portion_text: string;
  description: string;
  total_calories: number;
  total_protein: number;
  total_carbs: number;
  total_fat: number;
  tags: string[];
};

export type GeminiMealResponse = {
  summary: string;
  suggestions: MealSuggestion[];
  fromCache?: boolean;
};

export async function getGeminiMealSuggestions(input: {
  apiKey: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  priority: PriorityMode;
}): Promise<GeminiMealResponse> {
  const prompt = `
Kullanıcının kalan günlük makro hedeflerine göre 4 adet alternatif öneri üret.

Kalan hedefler:
- Kalori: ${input.calories}
- Protein: ${input.protein}
- Karbonhidrat: ${input.carbs}
- Yağ: ${input.fat}

Öncelik:
- ${priorityLabel(input.priority)}

Kurallar:
- Her öneri TEK BAŞINA kullanıcının kalan hedefini kapatmaya yaklaşan bir alternatif olsun.
- Tüm öneriler birlikte hedefi kapatmaya çalışmasın. Her kart bağımsız alternatif olsun.
- Her öneri için net miktar belirt.
- Gram, adet, ml gibi açık ölçüler kullan.
- Ölçü birimlerini kullanıcı dostu seç:
- Yumurta → adet olarak yaz (örn: 3 tam yumurta, 4 yumurta beyazı)
- Yoğurt → kase veya gram (örn: 1 kase yoğurt veya 200 g yoğurt)
- Tavuk / et → gram (örn: 300 g tavuk göğsü)
- Ton balığı → kutu/adet (örn: 2 kutu ton balığı)
- Yulaf → gram veya kaşık
- Belirsiz veya teknik ölçüler kullanma (örn: 137 g gibi saçma sayılar verme, yuvarla)
- Tek bir besin öneriyorsan bile, kullanıcının hedefini kapatmaya yaklaşacak toplam miktarı ver.
- Örneğin sadece tavuk öneriyorsan "300 g haşlanmış tavuk göğsü tüket" gibi yaz.
- Makro değerler 100 gram için değil, önerdiğin toplam miktar için hesaplanmış olsun.
- Her öneri tek başına anlamlı olsun; çok küçük ve yetersiz öneriler verme.
- Hedefe birebir uyması şart değil ama yakın olsun.
- Kalori ve protein en önemli iki ölçüt olsun.
- Karbonhidrat ve yağ ikinci planda değerlendirilsin.
- Türkiye'de bulunabilir, gerçekçi ve yenebilir öneriler üret.
- Sadece JSON döndür.
- Markdown, açıklama, kod bloğu ekleme.

JSON formatı:
{
  "summary": "string",
  "suggestions": [
    {
      "title": "string",
      "portion_text": "string",
      "description": "string",
      "total_calories": number,
      "total_protein": number,
      "total_carbs": number,
      "total_fat": number,
      "tags": ["string", "string"]
    }
  ]
}
`.trim();

  const response = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': input.apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini hatası: ${response.status} ${errorText}`);
  }

  const data = await response.json();

  const rawText =
    data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim?.() ?? '';

  if (!rawText) {
    throw new Error('Gemini boş cevap döndü.');
  }

  const cleaned = stripCodeFences(rawText);

  let parsed: unknown;

  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error('Gemini cevabı JSON olarak okunamadı.');
  }

  return normalizeGeminiResponse(parsed);
}

function priorityLabel(priority: PriorityMode) {
  if (priority === 'protein') return 'Protein öncelikli';
  if (priority === 'calorie') return 'Kalori öncelikli';
  return 'Dengeli';
}

function stripCodeFences(text: string) {
  return text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
}

function normalizeGeminiResponse(input: unknown): GeminiMealResponse {
  const safeInput = input as {
    summary?: unknown;
    suggestions?: unknown;
  };

  const suggestionsRaw = Array.isArray(safeInput?.suggestions)
    ? safeInput.suggestions
    : [];

  const suggestions: MealSuggestion[] = suggestionsRaw
    .map((item) => {
      const safeItem = item as {
        title?: unknown;
        portion_text?: unknown;
        description?: unknown;
        total_calories?: unknown;
        total_protein?: unknown;
        total_carbs?: unknown;
        total_fat?: unknown;
        tags?: unknown;
      };

      return {
        title: typeof safeItem.title === 'string' ? safeItem.title : 'Öğün önerisi',
        portion_text:
          typeof safeItem.portion_text === 'string' ? safeItem.portion_text : '',
        description:
          typeof safeItem.description === 'string' ? safeItem.description : '',
        total_calories: Number(safeItem.total_calories ?? 0),
        total_protein: Number(safeItem.total_protein ?? 0),
        total_carbs: Number(safeItem.total_carbs ?? 0),
        total_fat: Number(safeItem.total_fat ?? 0),
        tags: Array.isArray(safeItem.tags)
          ? safeItem.tags.filter((tag): tag is string => typeof tag === 'string')
          : [],
      };
    })
    .filter((item) => item.title.trim().length > 0);

  return {
    summary:
      typeof safeInput.summary === 'string'
        ? safeInput.summary
        : 'Kalan hedefe yakın öğün önerileri hazırlandı.',
    suggestions,
  };
}