
import re
import time
import requests
import pandas as pd
from pathlib import Path

API_URL = "http://127.0.0.1:8000/extract-receipt"
EXCEL_PATH = Path("../Ground_Truth_OCR_143.xlsx")
DATASET_PATH = Path("../Dataset_OCR_143")
OUTPUT_PATH = Path("Hasil_Validasi_FastAPI.xlsx")

TEST_FILES = [
    "IMG_20261119_154102.png",
    "IMG_20261119_151533.png"
]


def normalize_text(text):
    text = str(text).lower()
    text = text.replace("\n", " ")
    return re.sub(r"\s+", " ", text).strip()


def levenshtein_distance(a, b):
    previous = list(range(len(b) + 1))

    for i, char_a in enumerate(a, 1):
        current = [i]

        for j, char_b in enumerate(b, 1):
            cost = 0 if char_a == char_b else 1
            current.append(min(
                current[j - 1] + 1,
                previous[j] + 1,
                previous[j - 1] + cost
            ))

        previous = current

    return previous[-1]


def calculate_cer(reference, prediction):
    if not reference:
        return 0.0 if not prediction else 1.0

    return levenshtein_distance(
        reference, prediction
    ) / len(reference)


def calculate_wer(reference, prediction):
    ref_words = reference.split()
    pred_words = prediction.split()

    if not ref_words:
        return 0.0 if not pred_words else 1.0

    return levenshtein_distance(
        ref_words, pred_words
    ) / len(ref_words)


def main():
    if not EXCEL_PATH.exists():
        raise FileNotFoundError(
            f"File Ground Truth tidak ditemukan: {EXCEL_PATH.resolve()}"
        )

    df = pd.read_excel(EXCEL_PATH)
    df.columns = df.columns.astype(str).str.strip()

    required_columns = ["Nama File", "Jenis Nota", "Ground Truth"]

    missing_columns = [
        column for column in required_columns
        if column not in df.columns
    ]

    if missing_columns:
        raise ValueError(
            f"Kolom tidak ditemukan: {missing_columns}. "
            f"Kolom tersedia: {df.columns.tolist()}"
        )

    results = []

    for filename in TEST_FILES:
        print(f"\nMemproses: {filename}", flush=True)

        rows = df[
            df["Nama File"].astype(str).str.strip() == filename
        ]

        if rows.empty:
            print("Data tidak ditemukan di Ground Truth.")
            continue

        row = rows.iloc[0]

        image_matches = list(DATASET_PATH.rglob(filename))

        if not image_matches:
            print(f"Gambar tidak ditemukan: {filename}")
            continue

        image_path = image_matches[0]

        ground_truth_raw = row["Ground Truth"]

        if pd.isna(ground_truth_raw):
            print(f"Ground Truth kosong untuk {filename}")
            continue

        ground_truth = normalize_text(ground_truth_raw)

        start_time = time.time()

        with open(image_path, "rb") as image_file:
            response = requests.post(
                API_URL,
                files={
                    "file": (
                        image_path.name,
                        image_file,
                        "image/png"
                    )
                },
                timeout=600
            )

        elapsed_time = time.time() - start_time
        response.raise_for_status()

        response_data = response.json()

        fastapi_text_raw = response_data["data"]["rawText"]
        fastapi_text = normalize_text(fastapi_text_raw)

        cer = calculate_cer(ground_truth, fastapi_text)
        wer = calculate_wer(ground_truth, fastapi_text)

        results.append({
            "Nama File": filename,
            "Jenis Nota": row["Jenis Nota"],
            "Ground Truth": ground_truth_raw,
            "FastAPI OCR": fastapi_text_raw,
            "CER (%)": round(cer * 100, 2),
            "WER (%)": round(wer * 100, 2),
            "Waktu Request (detik)": round(elapsed_time, 2),
            "Status HTTP": response.status_code
        })

        print(f"Status HTTP: {response.status_code}")
        print(f"CER: {cer * 100:.2f}%")
        print(f"WER: {wer * 100:.2f}%")
        print(f"Waktu request: {elapsed_time:.2f} detik")

    if results:
        result_df = pd.DataFrame(results)
        result_df.to_excel(OUTPUT_PATH, index=False)

        print(
            f"\nHasil tersimpan: {OUTPUT_PATH.resolve()}",
            flush=True
        )
    else:
        print("\nTidak ada hasil pengujian yang berhasil disimpan.")


if __name__ == "__main__":
    main()
