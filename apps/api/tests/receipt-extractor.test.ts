
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppEnv } from '../src/config/env.js';

const { generateContentMock } = vi.hoisted(() => ({
  generateContentMock: vi.fn(),
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = {
      generateContent: generateContentMock,
    };

    constructor(_options: unknown) {}
  },
}));

import { ReceiptExtractor } from '../src/services/gemini/receipt-extractor.js';

const createEnv = (apiKey?: string): AppEnv =>
  ({
    GEMINI_API_KEY: apiKey,
    GEMINI_MODEL: 'gemini-test',
    GEMINI_TIMEOUT_MS: 60000,
  }) as AppEnv;

const validResponse = {
  items: [
    {
      ingredientName: 'Beras Putri Sejati',
      qty: 1,
      unit: 'ZAK',
      unitPriceIdr: 390500,
      confidence: 0.95,
    },
  ],
};

describe('ReceiptExtractor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('menolak ekstraksi jika GEMINI_API_KEY kosong', async () => {
    const extractor = new ReceiptExtractor(createEnv());

    await expect(extractor.extract('Teks nota')).rejects.toThrow(
      'GEMINI_API_KEY belum dikonfigurasi',
    );

    expect(generateContentMock).not.toHaveBeenCalled();
  });

  it('menolak teks OCR kosong', async () => {
    const extractor = new ReceiptExtractor(createEnv('test-key'));

    await expect(extractor.extract('   ')).rejects.toThrow(
      'Teks OCR tidak boleh kosong.',
    );

    expect(generateContentMock).not.toHaveBeenCalled();
  });

  it('berhasil mengekstrak JSON valid', async () => {
    generateContentMock.mockResolvedValue({
      text: JSON.stringify(validResponse),
    });

    const extractor = new ReceiptExtractor(createEnv('test-key'));
    const result = await extractor.extract('Beras Putri Sejati 390.500');

    expect(result.items).toHaveLength(1);
    expect(result.items[0].ingredientName).toBe('Beras Putri Sejati');
    expect(result.items[0].unitPriceIdr).toBe(390500);
  });

  it('dapat membaca JSON yang dibungkus Markdown fence', async () => {
    generateContentMock.mockResolvedValue({
      text: `\`\`\`json\n${JSON.stringify(validResponse)}\n\`\`\``,
    });

    const extractor = new ReceiptExtractor(createEnv('test-key'));
    const result = await extractor.extract('Beras Putri Sejati');

    expect(result.items).toHaveLength(1);
  });

  it('mengubah harga desimal menjadi integer', async () => {
    generateContentMock.mockResolvedValue({
      text: JSON.stringify({
        items: [
          {
            ...validResponse.items[0],
            unitPriceIdr: 390500.75,
          },
        ],
      }),
    });

    const extractor = new ReceiptExtractor(createEnv('test-key'));
    const result = await extractor.extract('Beras');

    expect(result.items[0].unitPriceIdr).toBe(390501);
    expect(Number.isInteger(result.items[0].unitPriceIdr)).toBe(true);
  });

  it('menolak respons JSON yang tidak valid', async () => {
    generateContentMock.mockResolvedValue({
      text: 'Ini bukan JSON',
    });

    const extractor = new ReceiptExtractor(createEnv('test-key'));

    await expect(extractor.extract('Teks nota')).rejects.toThrow(
      'Respons Gemini bukan JSON yang valid.',
    );
  });

  it('menolak struktur respons yang tidak sesuai', async () => {
    generateContentMock.mockResolvedValue({
      text: JSON.stringify({ items: [{ name: 'Beras' }] }),
    });

    const extractor = new ReceiptExtractor(createEnv('test-key'));

    await expect(extractor.extract('Teks nota')).rejects.toThrow(
      'Struktur data yang dikembalikan Gemini tidak sesuai format.',
    );
  });

  it('mengubah error timeout menjadi HTTP 504', async () => {
    const timeoutError = new Error('Request timeout');
    timeoutError.name = 'TimeoutError';

    generateContentMock.mockRejectedValue(timeoutError);

    const extractor = new ReceiptExtractor(createEnv('test-key'));

    await expect(extractor.extract('Teks nota')).rejects.toThrow(
      'Waktu pemrosesan Gemini habis.',
    );
  });
});
