import json
from pathlib import Path

file_path = Path(
    "services/ai-ocr/test-results/hasil_pengujian_ocr.json"
)

with file_path.open("r", encoding="utf-8") as file:
    data = json.load(file)

print("\n===== RINGKASAN HASIL PENGUJIAN OCR =====\n")

for index, result in enumerate(data, start=1):
    print(f"Nota ke-{index}")
    print(f"Jenis       : {result['receiptType']}")
    print(f"Filename    : {result['filename']}")
    print(f"Merchant    : {result['merchantName']}")
    print(f"Tanggal     : {result['receiptDate']}")
    print(f"Jumlah item : {len(result['items'])}")
    if result["receiptType"] == "printed":
        print("RAW TEXT:")
        print(result.get("rawText", ""))
        print("-" * 45)