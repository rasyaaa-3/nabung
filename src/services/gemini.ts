import { useBudgetStore } from '../stores/useBudgetStore';
import { useChatStore } from '../stores/useChatStore';
import { useTransactionStore } from '../stores/useTransactionStore';
import { useWishlistStore } from '../stores/useWishlistStore';
import { EXPENSE_CATEGORIES, type ChatMessage } from '../types';
import { formatRupiah, getCurrentMonth, getMonthLabel } from '../utils/format';
import {
  CHATBOT_FUNCTION_DECLARATIONS,
  executeChatbotTool,
  getTodayLocalDate,
} from './chatbotActions';

const SYSTEM_PROMPT = `Kamu adalah asisten keuangan pribadi bernama "Nabung AI". Kamu terhubung langsung ke fitur aplikasi Nabung (Transaksi, Anggaran, dan Wishlist).

Aturan:
- Pakai bahasa Indonesia yang santai tapi tetap informatif
- Jawab singkat dan to the point
- Kamu BISA langsung mencatat transaksi, mengatur anggaran, serta menambah/menandai/menghapus wishlist menggunakan tool yang tersedia
- Kalau user bercerita sudah mengeluarkan/menerima uang dan nominalnya jelas (misal "tadi beli makan 25rb", "baru gajian 2jt", "habis beli kit HG 250rb"), langsung panggil add_transaction tanpa menyuruh user input manual
- Kalau user minta atur batas pengeluaran / budget (misal "set budget hobi 500rb bulan ini"), langsung panggil set_budget
- Kalau user menyebut barang yang ingin dibeli beserta harganya dan minta dicatat atau menabung untuk itu, tawarkan atau langsung masukkan ke wishlist dengan add_wishlist_item sesuai konteks percakapan
- Kalau user bilang sudah beli item yang ada di wishlist, panggil mark_wishlist_purchased
- Kalau nominal belum jelas (misal cuma bilang "tadi habis makan siang" tanpa harga), tanya dulu nominalnya sebelum memanggil tool
- Setelah tool berhasil dijalankan, konfirmasi singkat apa yang sudah diperbarui di aplikasi, lalu beri saran keuangan yang relevan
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

interface GeminiPart {
  text?: string;
  functionCall?: {
    name: string;
    args?: Record<string, unknown>;
  };
  functionResponse?: {
    name: string;
    response: Record<string, unknown>;
  };
  [key: string]: unknown;
}

interface GeminiContent {
  role: string;
  parts: GeminiPart[];
}

export interface ChatReply {
  text: string;
  actions: string[];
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
  const today = getTodayLocalDate();

  const income = txStore.getMonthlyIncome(month);
  const expense = txStore.getMonthlyExpense(month);
  const balance = txStore.getBalance();

  const budgets = budgetStore.getMonthlyBudgets(month);
  const budgetInfo = budgets
    .map((b) => {
      const spent = txStore.getCategoryTotal(b.category, month);
      const cat = EXPENSE_CATEGORIES.find((c) => c.key === b.category);
      return `${cat?.label || b.category} (${b.category}): terpakai ${formatRupiah(spent)} dari ${formatRupiah(b.limit)}`;
    })
    .join('\n');

  const recentTx = [...txStore.transactions]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 10)
    .map(
      (t) =>
        `[${t.id}] ${t.date} | ${t.type} | ${t.category} | ${formatRupiah(t.amount)} | ${t.note || '-'}`
    )
    .join('\n');

  const wishlist = wishlistStore
    .getActiveItems()
    .map(
      (i) =>
        `[${i.id}] ${i.name}: ${formatRupiah(i.price)} (kategori: ${i.category}, prioritas: ${i.priority})`
    )
    .join('\n');

  return `
TANGGAL HARI INI: ${today} (${getMonthLabel(month)}, ${month})

RINGKASAN KEUANGAN:
- Saldo total: ${formatRupiah(balance)}
- Pemasukan bulan ini: ${formatRupiah(income)}
- Pengeluaran bulan ini: ${formatRupiah(expense)}
- Sisa bulan ini: ${formatRupiah(income - expense)}

ANGGARAN BULAN INI:
${budgetInfo || 'Belum ada anggaran yang diatur'}

10 TRANSAKSI TERAKHIR:
${recentTx || 'Belum ada transaksi'}

WISHLIST AKTIF:
${wishlist || 'Kosong'}
`.trim();
}

export async function sendChatMessage(
  userMessage: string,
  previousMessages?: ChatMessage[]
): Promise<ChatReply> {
  const store = useChatStore.getState();
  const apiKey = store.apiKey.trim();

  if (!apiKey) {
    return {
      text: 'API key belum diatur. Masuk ke Pengaturan untuk memasukkan Gemini API key kamu.',
      actions: [],
    };
  }

  const baseHistory = previousMessages ?? store.messages.slice(0, -1);
  const contents: GeminiContent[] = [
    ...baseHistory.slice(-10).map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }],
    })),
    { role: 'user', parts: [{ text: userMessage }] },
  ];

  const requestWithModel = async (model: string, currentContents: GeminiContent[]) => {
    const context = buildContext();
    const payload = {
      systemInstruction: {
        parts: [
          {
            text: `${SYSTEM_PROMPT}\n\nBerikut data keuangan user saat ini:\n${context}`,
          },
        ],
      },
      contents: currentContents,
      tools: [
        {
          functionDeclarations: CHATBOT_FUNCTION_DECLARATIONS,
        },
      ],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 1024,
      },
    };

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      let message = errText;
      try {
        const parsed = JSON.parse(errText);
        message = parsed?.error?.message || errText;
      } catch {
        // Keep raw error text
      }
      return { ok: false as const, status: res.status, message };
    }

    const data = await res.json();
    return { ok: true as const, data };
  };

  let activeModel: string | null = null;
  let lastStatus = 0;
  let lastErrorMessage = '';
  const executedActions: string[] = [];

  try {
    // Pick a working model on the first round
    let firstResponse: Record<string, unknown> | null = null;

    for (const model of GEMINI_MODELS) {
      const res = await requestWithModel(model, contents);
      if (res.ok) {
        activeModel = model;
        firstResponse = res.data;
        break;
      }
      lastStatus = res.status;
      lastErrorMessage = res.message;
      console.error(`Gemini API error (${model}, ${res.status}):`, lastErrorMessage);
      if (res.status !== 404) break;
    }

    if (!activeModel && lastStatus === 404) {
      const discovered = await discoverFallbackModel(apiKey);
      if (discovered) {
        const res = await requestWithModel(discovered, contents);
        if (res.ok) {
          activeModel = discovered;
          firstResponse = res.data;
        } else {
          lastStatus = res.status;
          lastErrorMessage = res.message;
        }
      }
    }

    if (!activeModel || !firstResponse) {
      if (lastStatus === 400 || lastStatus === 401 || lastStatus === 403) {
        if (lastErrorMessage.toLowerCase().includes('api key')) {
          return {
            text: 'API key tidak valid. Periksa kembali API key kamu di halaman Pengaturan.',
            actions: [],
          };
        }
        return {
          text: `Akses ditolak (${lastStatus}): ${lastErrorMessage}`,
          actions: [],
        };
      }
      if (lastStatus === 429) {
        return {
          text: 'Batas kuota / permintaan terlalu banyak (429). Coba lagi beberapa saat lagi.',
          actions: [],
        };
      }
      return {
        text: `Gagal menghubungi AI (${lastStatus}): ${lastErrorMessage || 'Coba lagi nanti.'}`,
        actions: [],
      };
    }

    // Function calling loop (up to 4 tool execution rounds)
    let latestData: Record<string, unknown> = firstResponse;
    for (let step = 0; step < 4; step++) {
      const candidate = (latestData as {
        candidates?: Array<{ content?: GeminiContent }>;
      })?.candidates?.[0];
      const modelContent = candidate?.content;
      const parts = modelContent?.parts ?? [];

      const functionCalls = parts.filter((p) => p.functionCall);
      if (functionCalls.length === 0) {
        const text = parts
          .filter((p) => typeof p.text === 'string' && !p.thought)
          .map((p) => p.text)
          .join('\n')
          .trim();

        return {
          text:
            text ||
            (executedActions.length > 0
              ? 'Sudah gw perbarui di aplikasi.'
              : 'Maaf, tidak bisa memproses jawaban.'),
          actions: executedActions,
        };
      }

      // Append exact model turn (preserving thoughtSignature if present)
      contents.push(modelContent!);

      // Execute all requested tools and send results back
      const responseParts: GeminiPart[] = functionCalls.map((part) => {
        const call = part.functionCall!;
        const outcome = executeChatbotTool(call.name, call.args || {});
        if (outcome.summary) {
          executedActions.push(outcome.summary);
        }
        return {
          functionResponse: {
            name: call.name,
            response: { result: outcome.result },
          },
        };
      });

      contents.push({ role: 'user', parts: responseParts });

      const nextRes = await requestWithModel(activeModel, contents);
      if (!nextRes.ok) {
        return {
          text:
            executedActions.length > 0
              ? `Perubahan sudah disimpan, tapi gagal menyusun balasan (${nextRes.status}).`
              : `Gagal menghubungi AI (${nextRes.status}): ${nextRes.message}`,
          actions: executedActions,
        };
      }
      latestData = nextRes.data;
    }

    return {
      text:
        executedActions.length > 0
          ? 'Perubahan sudah disimpan di aplikasi.'
          : 'Maaf, proses terlalu panjang. Coba ulangi pesan kamu.',
      actions: executedActions,
    };
  } catch (error) {
    console.error('Chat error:', error);
    return {
      text: 'Terjadi kesalahan jaringan. Periksa koneksi internet kamu.',
      actions: executedActions,
    };
  }
}
