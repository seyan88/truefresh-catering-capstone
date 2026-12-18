
import { loadEnv } from '../src/config/env.js';
import { ReceiptExtractor } from '../src/services/gemini/receipt-extractor.js';

const rawText = `
KOMODO GROSIR
26 November 2026
100051 BERAS PUTRI SEJATI 25KG/ZAK
1 ZAK X 390.500
390.500
`;

async function main() {
  try {
    const env = loadEnv();
    const extractor = new ReceiptExtractor(env);

    console.log('Mengirim teks nota ke Gemini...');

    const result = await extractor.extract(rawText);

    console.log('\nHASIL EKSTRAKSI GEMINI:');
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('\nPENGUJIAN GEMINI GAGAL:');
    console.error(error);
    process.exitCode = 1;
  }
}

main();
