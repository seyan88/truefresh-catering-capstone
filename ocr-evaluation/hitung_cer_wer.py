
import pandas as pd
import re

FILE_GT = "Ground_Truth_OCR_143.xlsx"
FILE_OCR = "Hasil_OCR_143_VSCode.xlsx"
FILE_OUTPUT = "Hasil_Evaluasi_CER_WER_143.xlsx"


def normalisasi_teks(teks):
    if pd.isna(teks):
        return ""

    teks = str(teks).lower()
    teks = teks.replace("\n", " ")
    teks = re.sub(r"\s+", " ", teks)

    return teks.strip()


def levenshtein(reference, hypothesis):
    if len(reference) < len(hypothesis):
        reference, hypothesis = hypothesis, reference

    if len(hypothesis) == 0:
        return len(reference)

    previous_row = list(range(len(hypothesis) + 1))

    for i, char_ref in enumerate(reference):
        current_row = [i + 1]

        for j, char_hyp in enumerate(hypothesis):
            insertion = current_row[j] + 1
            deletion = previous_row[j + 1] + 1
            substitution = previous_row[j] + (
                char_ref != char_hyp
            )

            current_row.append(
                min(insertion, deletion, substitution)
            )

        previous_row = current_row

    return previous_row[-1]


def hitung_cer(ground_truth, hasil_ocr):
    reference = normalisasi_teks(ground_truth)
    hypothesis = normalisasi_teks(hasil_ocr)

    if len(reference) == 0:
        return None, 0, 0

    distance = levenshtein(reference, hypothesis)
    cer = distance / len(reference)

    return cer, distance, len(reference)


def hitung_wer(ground_truth, hasil_ocr):
    reference = normalisasi_teks(ground_truth).split()
    hypothesis = normalisasi_teks(hasil_ocr).split()

    if len(reference) == 0:
        return None, 0, 0

    distance = levenshtein(reference, hypothesis)
    wer = distance / len(reference)

    return wer, distance, len(reference)


print("Membaca file Excel...")

gt = pd.read_excel(FILE_GT)
ocr = pd.read_excel(FILE_OCR)

gt.columns = gt.columns.astype(str).str.strip()
ocr.columns = ocr.columns.astype(str).str.strip()

print("Jumlah Ground Truth:", len(gt))
print("Jumlah hasil OCR:", len(ocr))

kolom_gt = [
    "No",
    "Jenis Nota",
    "Nama File",
    "Ground Truth"
]

kolom_ocr = [
    "Nama File",
    "PaddleOCR Text",
    "EasyOCR Text"
]

for kolom in kolom_gt:
    if kolom not in gt.columns:
        raise ValueError(
            f"Kolom {kolom} tidak ditemukan di Ground Truth"
        )

for kolom in kolom_ocr:
    if kolom not in ocr.columns:
        raise ValueError(
            f"Kolom {kolom} tidak ditemukan di hasil OCR"
        )

gt = gt[kolom_gt].copy()
ocr = ocr[kolom_ocr].copy()

gt["Nama File"] = gt["Nama File"].astype(str).str.strip()
ocr["Nama File"] = ocr["Nama File"].astype(str).str.strip()

ocr = ocr.rename(columns={
    "PaddleOCR Text": "PaddleOCR Text OCR",
    "EasyOCR Text": "EasyOCR Text OCR"
})

if gt["Nama File"].duplicated().any():
    raise ValueError("Terdapat Nama File duplikat di Ground Truth")

if ocr["Nama File"].duplicated().any():
    raise ValueError("Terdapat Nama File duplikat di hasil OCR")

data = pd.merge(
    gt,
    ocr,
    on="Nama File",
    how="inner",
    validate="one_to_one"
)

print("Jumlah nota yang cocok:", len(data))

if len(data) != 143:
    raise ValueError(
        f"Jumlah nota yang cocok {len(data)}, seharusnya 143. "
        "Periksa Nama File pada kedua Excel."
    )

hasil_detail = []

for _, row in data.iterrows():
    ground_truth = row["Ground Truth"]
    paddle_text = row["PaddleOCR Text OCR"]
    easy_text = row["EasyOCR Text OCR"]

    paddle_cer, paddle_char_error, jumlah_karakter = (
        hitung_cer(ground_truth, paddle_text)
    )

    easy_cer, easy_char_error, _ = (
        hitung_cer(ground_truth, easy_text)
    )

    paddle_wer, paddle_word_error, jumlah_kata = (
        hitung_wer(ground_truth, paddle_text)
    )

    easy_wer, easy_word_error, _ = (
        hitung_wer(ground_truth, easy_text)
    )

    hasil_detail.append({
        "No": row["No"],
        "Jenis Nota": row["Jenis Nota"],
        "Nama File": row["Nama File"],
        "Ground Truth": ground_truth,
        "PaddleOCR Text": paddle_text,
        "PaddleOCR CER": paddle_cer,
        "PaddleOCR WER": paddle_wer,
        "PaddleOCR Character Error": paddle_char_error,
        "PaddleOCR Word Error": paddle_word_error,
        "EasyOCR Text": easy_text,
        "EasyOCR CER": easy_cer,
        "EasyOCR WER": easy_wer,
        "EasyOCR Character Error": easy_char_error,
        "EasyOCR Word Error": easy_word_error,
        "Jumlah Karakter Ground Truth": jumlah_karakter,
        "Jumlah Kata Ground Truth": jumlah_kata
    })

detail = pd.DataFrame(hasil_detail)


def ringkasan_evaluasi(data_detail, nama_model, label):
    kolom_cer = f"{nama_model} CER"
    kolom_wer = f"{nama_model} WER"

    total_character_error = data_detail[
        f"{nama_model} Character Error"
    ].sum()

    total_word_error = data_detail[
        f"{nama_model} Word Error"
    ].sum()

    total_characters = data_detail[
        "Jumlah Karakter Ground Truth"
    ].sum()

    total_words = data_detail[
        "Jumlah Kata Ground Truth"
    ].sum()

    cer_micro = (
        total_character_error / total_characters
        if total_characters > 0 else None
    )

    wer_micro = (
        total_word_error / total_words
        if total_words > 0 else None
    )

    cer_macro = data_detail[kolom_cer].mean()
    wer_macro = data_detail[kolom_wer].mean()

    return {
        "Kategori": label,
        "Model": nama_model,
        "Jumlah Nota": len(data_detail),
        "CER Micro": cer_micro,
        "WER Micro": wer_micro,
        "CER Rata-rata per Nota": cer_macro,
        "WER Rata-rata per Nota": wer_macro
    }


hasil_ringkasan = []

for nama_model in ["PaddleOCR", "EasyOCR"]:
    hasil_ringkasan.append(
        ringkasan_evaluasi(
            detail,
            nama_model,
            "Keseluruhan"
        )
    )

for jenis in detail["Jenis Nota"].dropna().unique():
    data_jenis = detail[
        detail["Jenis Nota"] == jenis
    ]

    for nama_model in ["PaddleOCR", "EasyOCR"]:
        hasil_ringkasan.append(
            ringkasan_evaluasi(
                data_jenis,
                nama_model,
                str(jenis)
            )
        )

ringkasan = pd.DataFrame(hasil_ringkasan)

with pd.ExcelWriter(FILE_OUTPUT, engine="openpyxl") as writer:
    ringkasan.to_excel(
        writer,
        sheet_name="Ringkasan",
        index=False
    )

    detail.to_excel(
        writer,
        sheet_name="Detail per Nota",
        index=False
    )

print("\nEvaluasi selesai!")
print("Jumlah nota dievaluasi:", len(detail))
print("File hasil:", FILE_OUTPUT)
print("\nRingkasan CER dan WER:")
print(ringkasan.to_string(index=False))
