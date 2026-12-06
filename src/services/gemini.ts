import { useChatStore } from '../stores/useChatStore';
import { useTransactionStore } from '../stores/useTransactionStore';
import { useBudgetStore } from '../stores/useBudgetStore';
import { useWishlistStore } from '../stores/useWishlistStore';
import { formatRupiah, getCurrentMonth, getMonthLabel } from '../utils/format';
import { EXPENSE_CATEGORIES, type ChatMessage } from '../types';

const SYSTEM_PROMPT = `Kamu adalah asisten keuangan pribadi bernama "Nabung AI". Kamu membantu user mengatur keuangan mereka.

Aturan:
- Pakai bahasa Indonesia yang santai tapi tetap informatif
- Jawab singkat dan to the point
- Kalau user mau beli sesuatu, jangan langsung larang. Bantu cariin solusi supaya tetap bisa beli tanpa mengganggu kebutuhan pokok
- Kasih tips konkret berdasarkan data keuangan user
- Kalau data keuangan tersedia, gunakan untuk memberikan saran yang relevan
- Jangan gunakan emoji berlebihan`;

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-2.5-flash',
];

interface GeminiModelInfo {
  name: string;
  supportedGenerationMethods?: string[];
}

async function discoverFallbackModel(apiKey: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const models: GeminiModelInfo[] = Array.isArray(data?.models) ? data.models : [];

    const candidates = models
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''))
      .filter(
        (name) =>
          name.startsWith('gemini-') &&
          !name.includes('embedding') &&
          !name.includes('tts') &&
          !name.includes('image') &&
          !GEMINI_MODELS.includes(name)
      );

    const flashCandidate =
      candidates.find((n) => n.includes('flash-lite')) ||
      candidates.find((n) => n.includes('flash')) ||
      candidates[0];

    return flashCandidate || null;
  } catch {
    return null;
  }
}

function buildContext(): string {
  const txStore = useTransactionStore.getState();
  const budgetStore = useBudgetStore.getState();
  const wishlistStore = useWishlistStore.getState();
  const month = getCurrentMonth();

  const income = txStore.getMonthlyIncome(month);
  const expense = txStore.getMonthlyExpense(month);
  const balance = txStore.getBalance();

  const budgets = budgetStore.getMonthlyBudgets(month);
  const budgetInfo = budgets
    .map((b) => {
      const spent = txStore.getCategoryTotal(b.category, month);
      const cat = EXPENSE_CATEGORIES.find((c) => c.key === b.category);
      return `${cat?.label || b.category}: terpakai ${formatRupiah(spent)} dari ${formatRupiah(b.limit)}`;
    })
    .join('\n');

  const wishlist = wishlistStore
    .getActiveItems()
    .map((i) => `${i.name}: ${formatRupiah(i.price)} (prioritas: ${i.priority})`)
    .join('\n');

  return `
DATA KEUANGAN USER (${getMonthLabel(month)}):
- Saldo total: ${formatRupiah(balance)}
- Pemasukan bulan ini: ${formatRupiah(income)}
- Pengeluaran bulan ini: ${formatRupiah(expense)}
- Sisa bulan ini: ${formatRupiah(income - expense)}

ANGGARAN BULAN INI:
${budgetInfo || 'Belum ada anggaran yang diatur'}

WISHLIST AKTIF:
${wishlist || 'Kosong'}
`.trim();
}

export async function sendChatMessage(
  userMessage: string,
  previousMessages?: ChatMessage[]
): Promise<string> {
  const store = useChatStore.getState();
  const apiKey = store.apiKey.trim();

  if (!apiKey) {
    return 'API key belum diatur. Masuk ke Pengaturan untuk memasukkan Gemini API key kamu.';
  }

  const context = buildContext();
  const baseHistory = previousMessages ?? store.messages.slice(0, -1);
  const history = baseHistory.slice(-10).map((m) => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: m.content }],
  }));

  const payload = {
    systemInstruction: {
      parts: [
        {
          text: `${SYSTEM_PROMPT}\n\nBerikut data keuangan user saat ini:\n${context}`,
        },
      ],
    },
    contents: [
      ...history,
      { role: 'user', parts: [{ text: userMessage }] },
    ],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 1024,
    },
  };

  let lastStatus = 0;
  let lastErrorMessage = '';

  try {
    const callModel = async (model: string) => {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const text =
          data?.candidates?.[0]?.content?.parts?.[0]?.text ||
          'Maaf, tidak bisa memproses jawaban.';
        return { ok: true as const, text };
      }

      lastStatus = res.status;
      const errText = await res.text();
      try {
        const parsed = JSON.parse(errText);
        lastErrorMessage = parsed?.error?.message || errText;
      } catch {
        lastErrorMessage = errText;
      }
      console.error(`Gemini API error (${model}, ${res.status}):`, lastErrorMessage);
      return { ok: false as const, status: res.status };
    };

    for (const model of GEMINI_MODELS) {
      const result = await callModel(model);
      if (result.ok) return result.text;
      if (result.status !== 404) break;
    }

    if (lastStatus === 404) {
      const discovered = await discoverFallbackModel(apiKey);
      if (discovered) {
        const result = await callModel(discovered);
        if (result.ok) return result.text;
      }
    }

    if (lastStatus === 400 || lastStatus === 401 || lastStatus === 403) {
      if (lastErrorMessage.toLowerCase().includes('api key')) {
        return 'API key tidak valid. Periksa kembali API key kamu di halaman Pengaturan.';
      }
      return `Akses ditolak (${lastStatus}): ${lastErrorMessage}`;
    }
    if (lastStatus === 429) {
      return 'Batas kuota / permintaan terlalu banyak (429). Coba lagi beberapa saat lagi.';
    }
    return `Gagal menghubungi AI (${lastStatus}): ${lastErrorMessage || 'Coba lagi nanti.'}`;
  } catch (error) {
    console.error('Chat error:', error);
    return 'Terjadi kesalahan jaringan. Periksa koneksi internet kamu.';
  }
}
