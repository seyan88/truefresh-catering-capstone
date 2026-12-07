import os


os.environ["FLAGS_use_mkldnn"] = "0"
os.environ["PADDLE_PDX_ENABLE_MKLDNN_BYDEFAULT"] = "0"

import json
import time
from pathlib import Path

import pandas as pd
import easyocr
from paddleocr import PaddleOCR




BASE_DIR = Path(__file__).resolve().parent

INPUT_DIR = BASE_DIR / "Dataset_OCR_143" / "preprocessed"

OUTPUT_FILE = BASE_DIR / "Hasil_OCR_143_VSCode.xlsx"

IMAGE_EXTENSIONS = {
    ".jpg",
    ".jpeg",
    ".png",
    ".bmp",
    ".webp"
}

RECEIPT_TYPES = [
    "printed",
    "handwriting"
]




def get_image_files(folder):
    """
    Mengambil semua file gambar dari folder.
    """

    if not folder.exists():
        return []

    return sorted([
        file
        for file in folder.iterdir()
        if file.is_file()
        and file.suffix.lower() in IMAGE_EXTENSIONS
    ])


def extract_paddle_result(result):
    """
    Mengambil teks dan confidence dari hasil PaddleOCR 3.x.
    """

    texts = []
    scores = []

    def parse_result(data):

        nonlocal texts, scores

        # Jika hasil berupa object PaddleOCR
        if hasattr(data, "json"):

            try:
                json_data = data.json

                if callable(json_data):
                    json_data = json_data()

                if isinstance(json_data, str):
                    json_data = json.loads(json_data)

                parse_result(json_data)
                return

            except Exception:
                pass

        # Jika hasil berupa dictionary
        if isinstance(data, dict):

            # Format hasil PaddleOCR 3.x
            if "rec_texts" in data:

                rec_texts = data.get("rec_texts", [])
                rec_scores = data.get("rec_scores", [])

                if rec_texts is not None:
                    texts.extend([
                        str(text)
                        for text in rec_texts
                        if text is not None and str(text).strip()
                    ])

                if rec_scores is not None:
                    scores.extend([
                        float(score)
                        for score in rec_scores
                        if score is not None
                    ])

                return

            # Hasil terkadang berada di dalam key "res"
            if "res" in data:
                parse_result(data["res"])
                return

            # Mencoba membaca isi dictionary lainnya
            for value in data.values():
                if isinstance(value, (dict, list)):
                    parse_result(value)

        # Jika hasil berupa list
        elif isinstance(data, list):

            for item in data:
                parse_result(item)

    parse_result(result)

    return texts, scores


def calculate_average(scores):
    """
    Menghitung rata-rata confidence.
    """

    if not scores:
        return 0

    return sum(scores) / len(scores)


def save_to_excel(rows):
    """
    Menyimpan hasil OCR ke Excel.
    """

    if not rows:
        return

    dataframe = pd.DataFrame(rows)

    dataframe.to_excel(
        OUTPUT_FILE,
        index=False,
        engine="openpyxl"
    )




print("\n========================================")
print("INISIALISASI PADDLEOCR")
print("========================================")

paddle_engine = None

try:

    try:
        paddle_engine = PaddleOCR(
            lang="en",
            use_doc_orientation_classify=False,
            use_doc_unwarping=False,
            use_textline_orientation=True,
            enable_mkldnn=False
        )

    except TypeError:
       
        paddle_engine = PaddleOCR(
            lang="en",
            use_doc_orientation_classify=False,
            use_doc_unwarping=False,
            use_textline_orientation=True
        )

    print("PaddleOCR berhasil diinisialisasi.")

except Exception as error:

    print("PaddleOCR gagal diinisialisasi.")
    print("Error:", error)



print("\n========================================")
print("INISIALISASI EASYOCR")
print("========================================")

easy_engine = None

try:

    easy_engine = easyocr.Reader(
        ["en"],
        gpu=False
    )

    print("EasyOCR berhasil diinisialisasi.")

except Exception as error:

    print("EasyOCR gagal diinisialisasi.")
    print("Error:", error)



print("\n========================================")
print("CEK DATASET")
print("========================================")

total_images = 0

for receipt_type in RECEIPT_TYPES:

    folder = INPUT_DIR / receipt_type

    images = get_image_files(folder)

    total_images += len(images)

    print(
        f"{receipt_type}: {len(images)} foto"
    )

print("----------------------------------------")
print(f"Total foto ditemukan: {total_images}")
print("----------------------------------------")

if total_images == 0:

    print("Tidak ada gambar yang ditemukan.")
    print("Periksa kembali lokasi folder dataset.")

    raise SystemExit




results = []

success_paddle = 0
success_easy = 0
failed_images = 0

image_number = 0

print("\n========================================")
print("MULAI TES OCR DATASET 143")
print("========================================")


for receipt_type in RECEIPT_TYPES:

    folder = INPUT_DIR / receipt_type

    image_files = get_image_files(folder)

    for image_path in image_files:

        image_number += 1

        print(
            f"\n[{image_number}/{total_images}] "
            f"Memproses: {image_path.name}"
        )

        row = {
            "No": image_number,
            "Jenis Nota": receipt_type,
            "Nama File": image_path.name,

            "PaddleOCR Text": "",
            "PaddleOCR Jumlah Teks": 0,
            "PaddleOCR Confidence": 0,
            "PaddleOCR Waktu (detik)": 0,
            "PaddleOCR Status": "",

            "EasyOCR Text": "",
            "EasyOCR Jumlah Teks": 0,
            "EasyOCR Confidence": 0,
            "EasyOCR Waktu (detik)": 0,
            "EasyOCR Status": ""
        }

        

        if paddle_engine is not None:

            start_time = time.time()

            try:

                paddle_result = paddle_engine.predict(
                    str(image_path)
                )

                paddle_texts, paddle_scores = extract_paddle_result(
                    paddle_result
                )

                paddle_text = "\n".join(paddle_texts)

                paddle_confidence = calculate_average(
                    paddle_scores
                )

                row["PaddleOCR Text"] = paddle_text

                row["PaddleOCR Jumlah Teks"] = len(
                    paddle_texts
                )

                row["PaddleOCR Confidence"] = round(
                    paddle_confidence,
                    4
                )

                row["PaddleOCR Status"] = "Berhasil"

                success_paddle += 1

                print(
                    f"PaddleOCR: {len(paddle_texts)} teks"
                )

            except Exception as error:

                row["PaddleOCR Status"] = (
                    f"Gagal: {str(error)[:300]}"
                )

                print("PaddleOCR error:")
                print(error)

            finally:

                row["PaddleOCR Waktu (detik)"] = round(
                    time.time() - start_time,
                    2
                )

        else:

            row["PaddleOCR Status"] = (
                "Gagal inisialisasi"
            )


        

        if easy_engine is not None:

            start_time = time.time()

            try:

                easy_result = easy_engine.readtext(
                    str(image_path)
                )

                easy_texts = []
                easy_scores = []

                for item in easy_result:

                    if len(item) >= 3:

                        text = str(item[1]).strip()
                        confidence = float(item[2])

                        if text:
                            easy_texts.append(text)

                        easy_scores.append(confidence)

                easy_text = "\n".join(easy_texts)

                easy_confidence = calculate_average(
                    easy_scores
                )

                row["EasyOCR Text"] = easy_text

                row["EasyOCR Jumlah Teks"] = len(
                    easy_texts
                )

                row["EasyOCR Confidence"] = round(
                    easy_confidence,
                    4
                )

                row["EasyOCR Status"] = "Berhasil"

                success_easy += 1

                print(
                    f"EasyOCR: {len(easy_texts)} teks"
                )

            except Exception as error:

                row["EasyOCR Status"] = (
                    f"Gagal: {str(error)[:300]}"
                )

                print("EasyOCR error:")
                print(error)

            finally:

                row["EasyOCR Waktu (detik)"] = round(
                    time.time() - start_time,
                    2
                )

        else:

            row["EasyOCR Status"] = (
                "Gagal inisialisasi"
            )



        results.append(row)

        if (
            row["PaddleOCR Status"] != "Berhasil"
            and row["EasyOCR Status"] != "Berhasil"
        ):
            failed_images += 1

        try:

            save_to_excel(results)

        except Exception as error:

            print("Gagal menyimpan Excel:")
            print(error)

            print(
                "Pastikan file Excel tidak sedang dibuka."
            )




print("\n========================================")
print("TES OCR DATASET 143 SELESAI")
print("========================================")

print(f"Total gambar       : {total_images}")

print(
    f"PaddleOCR berhasil : {success_paddle}"
)

print(
    f"EasyOCR berhasil   : {success_easy}"
)

print(
    f"Gambar gagal total : {failed_images}"
)

print("----------------------------------------")

print("File Excel:")
print(OUTPUT_FILE)

print("========================================")