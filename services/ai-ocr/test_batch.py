
import base64
import csv
import json
import time
from pathlib import Path

import requests

# Lokasi project utama
PROJECT_ROOT = Path(__file__).resolve().parents[2]

# Lokasi dataset hasil preprocessing
DATASET_DIR = (
    PROJECT_ROOT
    / "ocr-evaluation"
    / "Dataset_OCR_143"
    / "preprocessed"
)

# Endpoint FastAPI
API_URL = "http://127.0.0.1:8001/extract-receipt"

# Jumlah nota untuk pengujian awal
SAMPLE_SIZE = 5

# Folder penyimpanan hasil
OUTPUT_DIR = Path(__file__).parent / "test-results"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


def get_sample_images(receipt_type):
    """Mengambil 5 foto pertama berdasarkan jenis nota."""

    folder = DATASET_DIR / receipt_type

    if not folder.exists():
        raise FileNotFoundError(
            f"Folder tidak ditemukan: {folder}"
        )

    images = sorted(
        [
            file
            for file in folder.iterdir()
            if file.is_file()
            and file.suffix.lower() in [".jpg", ".jpeg", ".png"]
        ]
    )

    if len(images) < SAMPLE_SIZE:
        raise ValueError(
            f"Jumlah foto {receipt_type} kurang dari {SAMPLE_SIZE}"
        )

    return images[:SAMPLE_SIZE]


def image_to_base64(image_path):
    """Mengubah foto menjadi Base64."""

    return base64.b64encode(
        image_path.read_bytes()
    ).decode("utf-8")


def test_receipt(image_path, receipt_type):
    """Mengirim satu foto ke API OCR."""

    print(f"\nMenguji: {image_path.name}")
    print(f"Jenis nota: {receipt_type}")

    payload = {
        "receiptType": receipt_type,
        "originalFilename": image_path.name,
        "publicPath": str(image_path.relative_to(PROJECT_ROOT)).replace("\\", "/"),
        "imageBase64": image_to_base64(image_path)
    }

    start_time = time.time()

    try:
        response = requests.post(
            API_URL,
            json=payload,
            timeout=180
        )

        duration = round(time.time() - start_time, 2)

        response.raise_for_status()
        result = response.json()

        print(f"Status: Berhasil ({response.status_code})")
        print(f"Waktu: {duration} detik")
        print(f"Merchant: {result.get('merchantName')}")
        print(f"Tanggal: {result.get('receiptDate')}")
        print(f"Jumlah item: {len(result.get('items', []))}")

        return {
            "filename": image_path.name,
            "receiptType": receipt_type,
            "status": "success",
            "httpStatus": response.status_code,
            "durationSeconds": duration,
            "merchantName": result.get("merchantName"),
            "receiptDate": result.get("receiptDate"),
            "items": result.get("items", []),
            "rawText": result.get("rawText", ""),
            "error": None
        }

    except requests.RequestException as error:
        duration = round(time.time() - start_time, 2)

        print(f"Status: Gagal")
        print(f"Error: {error}")

        return {
            "filename": image_path.name,
            "receiptType": receipt_type,
            "status": "failed",
            "httpStatus": (
                response.status_code
                if "response" in locals()
                else None
            ),
            "durationSeconds": duration,
            "merchantName": None,
            "receiptDate": None,
            "items": [],
            "rawText": "",
            "error": str(error)
        }


def main():
    print("=" * 55)
    print("PENGUJIAN BATCH OCR - TRUE FRESH CATERING")
    print("=" * 55)

    results = []

    for receipt_type in ["printed", "handwriting"]:
        print(f"\nMemulai pengujian {receipt_type.upper()}...")

        images = get_sample_images(receipt_type)

        for image_path in images:
            result = test_receipt(
                image_path,
                receipt_type
            )
            results.append(result)

    # Simpan hasil JSON
    json_path = OUTPUT_DIR / "hasil_pengujian_ocr.json"

    with json_path.open("w", encoding="utf-8") as file:
        json.dump(
            results,
            file,
            indent=4,
            ensure_ascii=False
        )

    # Simpan ringkasan CSV agar bisa dibuka di Excel
    csv_path = OUTPUT_DIR / "hasil_pengujian_ocr.csv"

    with csv_path.open(
        "w",
        newline="",
        encoding="utf-8-sig"
    ) as file:
        fieldnames = [
            "filename",
            "receiptType",
            "status",
            "httpStatus",
            "durationSeconds",
            "merchantName",
            "receiptDate",
            "items",
            "rawText",
            "error"
        ]

        writer = csv.DictWriter(
            file,
            fieldnames=fieldnames
        )

        writer.writeheader()

        for result in results:
            row = result.copy()
            row["items"] = json.dumps(
                row["items"],
                ensure_ascii=False
            )
            writer.writerow(row)

    success = sum(
        1 for result in results
        if result["status"] == "success"
    )

    failed = len(results) - success

    print("\n" + "=" * 55)
    print("RINGKASAN PENGUJIAN")
    print("=" * 55)
    print(f"Total nota : {len(results)}")
    print(f"Berhasil   : {success}")
    print(f"Gagal      : {failed}")
    print(f"\nHasil JSON : {json_path}")
    print(f"Hasil CSV  : {csv_path}")


if __name__ == "__main__":
    main()
