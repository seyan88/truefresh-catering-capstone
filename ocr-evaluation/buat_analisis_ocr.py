import pandas as pd
from pathlib import Path
from openpyxl import load_workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

INPUT_FILE = "Hasil_Evaluasi_CER_WER_143.xlsx"
OUTPUT_FILE = "Analisis_OCR_AE1_3_Tabel.xlsx"

BASE_DIR = Path(__file__).resolve().parent
input_path = BASE_DIR / INPUT_FILE
output_path = BASE_DIR / OUTPUT_FILE

if not input_path.exists():
    raise FileNotFoundError(
        f"File input tidak ditemukan: {input_path}\n"
        "Pastikan Hasil_Evaluasi_CER_WER_143.xlsx ada di folder yang sama."
    )

summary = pd.read_excel(input_path, sheet_name="Ringkasan")
detail = pd.read_excel(input_path, sheet_name="Detail per Nota")

summary.columns = summary.columns.astype(str).str.strip()
detail.columns = detail.columns.astype(str).str.strip()

required_detail = [
    "No", "Jenis Nota", "Nama File", "Ground Truth",
    "PaddleOCR Text", "EasyOCR Text",
    "PaddleOCR CER", "PaddleOCR WER",
    "EasyOCR CER", "EasyOCR WER"
]

missing = [c for c in required_detail if c not in detail.columns]
if missing:
    raise ValueError(f"Kolom berikut tidak ditemukan pada Detail per Nota: {missing}")

required_summary = ["Kategori", "Model", "Jumlah Nota", "CER Micro", "WER Micro"]
missing_summary = [c for c in required_summary if c not in summary.columns]
if missing_summary:
    raise ValueError(f"Kolom berikut tidak ditemukan pada Ringkasan: {missing_summary}")

analysis_summary = summary[
    ["Kategori", "Model", "Jumlah Nota", "CER Micro", "WER Micro"]
].copy()

analysis_summary["CER (%)"] = analysis_summary["CER Micro"] * 100
analysis_summary["WER (%)"] = analysis_summary["WER Micro"] * 100

analysis_summary["Analisis"] = analysis_summary.apply(
    lambda r: (
        "CER dan WER lebih rendah dibanding model lain pada kategori ini."
        if r["Model"] == "PaddleOCR"
        else "CER dan WER lebih tinggi dibanding PaddleOCR pada kategori ini."
    ),
    axis=1
)

analysis_summary = analysis_summary[
    ["Kategori", "Model", "Jumlah Nota", "CER (%)", "WER (%)", "Analisis"]
]

top_errors = detail.sort_values(
    "PaddleOCR CER", ascending=False
).head(10).copy()

error_table = pd.DataFrame({
    "No": top_errors["No"],
    "Jenis Nota": top_errors["Jenis Nota"],
    "Nama File": top_errors["Nama File"],
    "PaddleOCR CER (%)": top_errors["PaddleOCR CER"] * 100,
    "PaddleOCR WER (%)": top_errors["PaddleOCR WER"] * 100,
    "Ground Truth": top_errors["Ground Truth"],
    "Hasil PaddleOCR": top_errors["PaddleOCR Text"],
    "Hasil EasyOCR": top_errors["EasyOCR Text"],
    "Analisis Kesalahan": [
        "Bandingkan hasil OCR dengan Ground Truth dan foto nota asli."
        for _ in range(len(top_errors))
    ],
    "Jenis Kesalahan": [
        "Isi setelah verifikasi foto: karakter salah / kata salah / angka salah / teks terlewat / lainnya."
        for _ in range(len(top_errors))
    ]
})

def get_metric(category, model, metric):
    selected = summary[
        (summary["Kategori"].astype(str).str.lower() == category.lower())
        & (summary["Model"].astype(str).str.lower() == model.lower())
    ]
    if selected.empty:
        return None
    return float(selected.iloc[0][metric]) * 100

overall_paddle_cer = get_metric("Keseluruhan", "PaddleOCR", "CER Micro")
overall_paddle_wer = get_metric("Keseluruhan", "PaddleOCR", "WER Micro")
printed_paddle_cer = get_metric("Printed", "PaddleOCR", "CER Micro")
printed_paddle_wer = get_metric("Printed", "PaddleOCR", "WER Micro")
hand_paddle_cer = get_metric("Handwriting", "PaddleOCR", "CER Micro")
hand_paddle_wer = get_metric("Handwriting", "PaddleOCR", "WER Micro")

limitations_rows = [
    [
        1,
        "Performa pada handwriting",
        f"PaddleOCR handwriting CER {hand_paddle_cer:.2f}% dan WER {hand_paddle_wer:.2f}%."
        if hand_paddle_cer is not None and hand_paddle_wer is not None
        else "Lihat hasil kategori Handwriting pada sheet Ringkasan.",
        "Teks tulisan tangan masih perlu pemeriksaan dan koreksi sebelum digunakan."
    ],
    [
        2,
        "Hasil OCR belum sepenuhnya akurat",
        f"PaddleOCR keseluruhan CER {overall_paddle_cer:.2f}% dan WER {overall_paddle_wer:.2f}%."
        if overall_paddle_cer is not None and overall_paddle_wer is not None
        else "Lihat hasil kategori Keseluruhan pada sheet Ringkasan.",
        "Informasi penting seperti nama barang, jumlah, dan harga perlu divalidasi."
    ],
    [
        3,
        "Performa berbeda menurut jenis nota",
        f"PaddleOCR printed CER {printed_paddle_cer:.2f}% dan handwriting CER {hand_paddle_cer:.2f}%."
        if printed_paddle_cer is not None and hand_paddle_cer is not None
        else "Bandingkan kategori Printed dan Handwriting pada sheet Ringkasan.",
        "Model menunjukkan hasil berbeda antara nota printed dan handwriting."
    ],
    [
        4,
        "CER/WER tidak mengukur ekstraksi data terstruktur",
        "Evaluasi membandingkan teks hasil OCR dengan Ground Truth.",
        "Evaluasi ini belum mengukur secara langsung ketepatan field barang, jumlah, harga satuan, dan total."
    ],
    [
        5,
        "Cakupan dataset",
        f"Evaluasi menggunakan {len(detail)} nota pada file evaluasi.",
        "Kesimpulan berlaku untuk dataset yang diuji dan belum tentu mewakili semua variasi nota."
    ]
]

limitations = pd.DataFrame(
    limitations_rows,
    columns=["No", "Keterbatasan", "Bukti Evaluasi", "Dampak / Catatan"]
)

with pd.ExcelWriter(output_path, engine="openpyxl") as writer:
    analysis_summary.to_excel(writer, sheet_name="Analisis Hasil OCR", index=False)
    error_table.to_excel(writer, sheet_name="Analisis Kesalahan", index=False)
    limitations.to_excel(writer, sheet_name="Keterbatasan Model", index=False)

workbook = load_workbook(output_path)
header_fill = PatternFill("solid", fgColor="244062")
header_font = Font(color="FFFFFF", bold=True)
bottom_border = Border(bottom=Side(style="thin", color="D9E1F2"))

for ws in workbook.worksheets:
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    ws.row_dimensions[1].height = 32

    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)

    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.alignment = Alignment(vertical="top", wrap_text=True)
            cell.border = bottom_border

    for column_cells in ws.columns:
        letter = get_column_letter(column_cells[0].column)
        max_length = max(
            len(str(cell.value)) if cell.value is not None else 0
            for cell in column_cells
        )
        ws.column_dimensions[letter].width = min(max(max_length + 2, 12), 48)

    if ws.title == "Analisis Hasil OCR":
        ws.column_dimensions["F"].width = 62
        for col in ("D", "E"):
            for cell in ws[col][1:]:
                cell.number_format = '0.00"%"'

    elif ws.title == "Analisis Kesalahan":
        for col in ("F", "G", "H", "I", "J"):
            ws.column_dimensions[col].width = 48
        for col in ("D", "E"):
            for cell in ws[col][1:]:
                cell.number_format = '0.00"%"'

    elif ws.title == "Keterbatasan Model":
        ws.column_dimensions["B"].width = 42
        ws.column_dimensions["C"].width = 58
        ws.column_dimensions["D"].width = 58

workbook.save(output_path)

print("Pembuatan analisis OCR selesai.")
print(f"Jumlah nota dianalisis: {len(detail)}")
print(f"File hasil: {output_path}")

