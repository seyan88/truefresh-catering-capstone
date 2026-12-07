
from pathlib import Path
import pandas as pd

folder = Path(__file__).resolve().parent
file_input = folder / "Hasil_Evaluasi_CER_WER_143.xlsx"
file_output = folder / "Hasil_Pemilihan_Model_OCR.xlsx"

if not file_input.exists():
    raise FileNotFoundError(f"File tidak ditemukan: {file_input.name}")


def normalize(text):
    return "".join(char.lower() for char in str(text) if char.isalnum())


def find_column(columns, names):
    for name in names:
        target = normalize(name)
        for column in columns:
            if normalize(column) == target:
                return column

    for name in names:
        target = normalize(name)
        for column in columns:
            if normalize(column).startswith(target):
                return column

    return None


def convert_percent(value):
    if pd.isna(value):
        return None

    if isinstance(value, str):
        original = value.strip()
        number_text = original.replace("%", "").replace(",", ".").strip()

        if not number_text:
            return None

        number = float(number_text)

        if "%" in original:
            return number
    else:
        number = float(value)

    if 0 <= number <= 1:
        return number * 100

    return number


excel = pd.ExcelFile(file_input)
data = None

for sheet in excel.sheet_names:
    df = pd.read_excel(file_input, sheet_name=sheet)
    columns = list(df.columns)

    category_col = find_column(columns, ["Kategori", "Jenis Nota"])
    model_col = find_column(columns, ["Model"])
    cer_col = find_column(columns, ["CER (%)", "CER Micro", "CER"])
    wer_col = find_column(columns, ["WER (%)", "WER Micro", "WER"])

    if all([category_col, model_col, cer_col, wer_col]):
        data = df.rename(
            columns={
                category_col: "Kategori",
                model_col: "Model",
                cer_col: "CER",
                wer_col: "WER"
            }
        ).copy()
        break

if data is None:
    raise ValueError(
        "Sheet evaluasi harus memiliki kolom Kategori, Model, CER, dan WER."
    )

data = data[
    data["Model"].astype(str).str.strip().str.lower().isin(
        ["paddleocr", "easyocr"]
    )
].copy()

data["Kategori"] = data["Kategori"].astype(str).str.strip()
data["Model"] = data["Model"].astype(str).str.strip()
data["CER (%)"] = data["CER"].apply(convert_percent)
data["WER (%)"] = data["WER"].apply(convert_percent)

data = data.dropna(subset=["CER (%)", "WER (%)"])

data["Skor Rata-rata (%)"] = (
    data["CER (%)"] + data["WER (%)"]
) / 2

comparison = data[
    ["Kategori", "Model", "CER (%)", "WER (%)", "Skor Rata-rata (%)"]
].sort_values(["Kategori", "Skor Rata-rata (%)"])

overall = comparison[
    comparison["Kategori"].str.lower().isin(
        ["keseluruhan", "overall", "all"]
    )
]

if overall.empty:
    raise ValueError("Data kategori Keseluruhan tidak ditemukan.")

if set(overall["Model"].str.lower()) != {"paddleocr", "easyocr"}:
    raise ValueError(
        "Kategori Keseluruhan harus memiliki data PaddleOCR dan EasyOCR."
    )

overall = overall.sort_values("Skor Rata-rata (%)")
best_model = overall.iloc[0]["Model"]

category_results = []

for category in comparison["Kategori"].drop_duplicates():
    category_data = comparison[
        comparison["Kategori"] == category
    ].sort_values("Skor Rata-rata (%)")

    if len(category_data) >= 2:
        best = category_data.iloc[0]

        category_results.append({
            "Kategori": category,
            "Model Terbaik": best["Model"],
            "CER (%)": best["CER (%)"],
            "WER (%)": best["WER (%)"],
            "Skor Rata-rata (%)": best["Skor Rata-rata (%)"]
        })

category_results = pd.DataFrame(category_results)

final_result = pd.DataFrame([{
    "Dasar Pemilihan": "Rata-rata CER dan WER keseluruhan",
    "Model Terpilih": best_model,
    "CER (%)": overall.iloc[0]["CER (%)"],
    "WER (%)": overall.iloc[0]["WER (%)"],
    "Skor Rata-rata (%)": overall.iloc[0]["Skor Rata-rata (%)"],
    "Keterangan": "Model dengan rata-rata CER dan WER terendah"
}])

with pd.ExcelWriter(file_output, engine="openpyxl") as writer:
    comparison.to_excel(
        writer,
        sheet_name="Perbandingan Model",
        index=False
    )

    category_results.to_excel(
        writer,
        sheet_name="Hasil per Kategori",
        index=False
    )

    final_result.to_excel(
        writer,
        sheet_name="Keputusan Model",
        index=False
    )

    for sheet in writer.sheets.values():
        sheet.freeze_panes = "A2"
        sheet.auto_filter.ref = sheet.dimensions

        for cells in sheet.columns:
            width = max(
                len(str(cell.value)) if cell.value is not None else 0
                for cell in cells
            )

            sheet.column_dimensions[
                cells[0].column_letter
            ].width = min(width + 2, 45)

print("HASIL PEMILIHAN MODEL OCR")
print("-------------------------")
print(f"Model terbaik: {best_model}")
print(f"File hasil: {file_output.name}")
print()
print(category_results.to_string(index=False))
