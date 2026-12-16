
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Literal
import base64
import binascii
import io
import re
import numpy as np

from paddleocr import PaddleOCR
from PIL import Image


app = FastAPI(
    title="True Fresh Catering OCR Service",
    description="AI OCR service for True Fresh Catering Bali",
    version="1.0.0",
)

# =========================
# LOAD OCR MODEL
# =========================

ocr = PaddleOCR(
    lang="en",
    use_textline_orientation=True,
    enable_mkldnn=False
)


# =========================
# ROOT
# =========================

@app.get("/")
def root():
    return {
        "message": "True Fresh Catering OCR Service is running"
    }


# =========================
# HEALTH CHECK
# =========================

@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }


# =========================
# REQUEST MODEL
# =========================

class ReceiptRequest(BaseModel):
    receiptType: Literal["handwriting", "printed"]
    originalFilename: str
    publicPath: str
    imageBase64: str | None = None


# =========================
# RESPONSE MODEL
# =========================

class ReceiptItem(BaseModel):
    ingredientName: str
    qty: float
    unit: str
    unitPriceIdr: float
    confidence: float | None = None


class ReceiptResponse(BaseModel):
    receiptType: Literal["handwriting", "printed"]
    merchantName: str | None = None
    receiptDate: str | None = None
    items: list[ReceiptItem]
    rawText: str = ""

# =========================
# PARSE RECEIPT DATE
# =========================


def extract_receipt_date(text: str) -> str | None:
    month_names = {
        "januari": "01", "january": "01",
        "februari": "02", "february": "02",
        "maret": "03", "march": "03",
        "april": "04",
        "mei": "05", "may": "05",
        "juni": "06", "june": "06",
        "juli": "07", "july": "07",
        "agustus": "08", "august": "08",
        "september": "09",
        "oktober": "10", "october": "10",
        "november": "11",
        "desember": "12", "december": "12",
    }

    match = re.search(
        r"\b(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\b",
        text,
        re.IGNORECASE
    )

    if match:
        day, month_name, year = match.groups()
        month = month_names.get(month_name.lower())

        if month:
            return f"{year}-{month}-{int(day):02d}"

    pattern = r"TGL\s*:\s*(\d{2}-\d{2}-\d{2,4})"
    match = re.search(pattern, text, re.IGNORECASE)

    if match:
        day, month, year = match.group(1).split("-")

        if len(year) == 2:
            year = "20" + year

        return f"{year}-{month}-{day}"

    return None


# =========================
# PARSE MERCHANT NAME
# =========================

def extract_merchant_name(text: str) -> str | None:
    lines = [
        line.strip()
        for line in text.splitlines()
        if line.strip()
    ]

    if not lines:
        return None

    return lines[0]


# =========================
# PARSE RECEIPT ITEMS
# =========================

def parse_indonesian_price(value: str) -> float | None:
    cleaned = re.sub(r"[^0-9.,]", "", value.strip())

    if not cleaned:
        return None

    if "." in cleaned and "," in cleaned:
        if cleaned.rfind(",") > cleaned.rfind("."):
            cleaned = cleaned.replace(".", "")
            cleaned = cleaned.replace(",", ".")
        else:
            cleaned = cleaned.replace(",", "")

    elif "," in cleaned:
        decimal_part = cleaned.split(",")[-1]

        if len(decimal_part) == 2:
            cleaned = cleaned.replace(",", ".")
        else:
            cleaned = cleaned.replace(",", "")

    elif "." in cleaned:
        decimal_part = cleaned.split(".")[-1]

        if len(decimal_part) == 3:
            cleaned = cleaned.replace(".", "")

    try:
        return float(cleaned)
    except ValueError:
        return None




def extract_receipt_items(text: str) -> list[dict]:
    lines = [
        line.strip()
        for line in text.splitlines()
        if line.strip()
    ]

    items = []

    for index, line in enumerate(lines):

        qty = None
        unit = None
        unit_price = None

        # FORMAT 1:
        # 1 ZAK X 390.500
        # 27PCS x Rp 3,700
        pattern_with_price = re.search(
            r"(\d+(?:[.,]\d+)?)\s*([A-Za-z]+)\s*[x×]\s*(?:Rp\s*)?([\d.,]+)",
            line,
            re.IGNORECASE
        )

        # FORMAT 2:
        # 2 x PCS
        # 1 x 1PC
        pattern_without_price = re.search(
            r"(\d+(?:[.,]\d+)?)\s*[x×]\s*([0-9]*[A-Za-z]+)",
            line,
            re.IGNORECASE
        )

        if pattern_with_price:
            qty = float(
                pattern_with_price.group(1).replace(",", ".")
            )
            unit = pattern_with_price.group(2).upper()

            unit_price = parse_indonesian_price(
                pattern_with_price.group(3)
            )

        elif pattern_without_price:
            qty = float(
                pattern_without_price.group(1).replace(",", ".")
            )
            unit = pattern_without_price.group(2).upper()

        else:
            continue

        if index < 1:
            continue

        # Ambil nama barang dari baris sebelumnya
        ingredient_name = lines[index - 1]

        # Bersihkan kode barang di awal nama
        ingredient_name = re.sub(
            r"^\d+\s+",
            "",
            ingredient_name
        )

        # Bersihkan kode barang di akhir nama
        ingredient_name = re.sub(
            r"\s+\d+/\w+$",
            "",
            ingredient_name
        )

        ingredient_name = re.sub(
            r"/[A-Za-z]+$",
            "",
            ingredient_name
        ).strip()

        if not ingredient_name:
            continue

        # Cari harga pada maksimal 4 baris berikutnya
        following_prices = []

        for next_index in range(index + 1, min(index + 5, len(lines))):
            candidate = lines[next_index]

            # Hanya baca baris yang berisi angka dan simbol harga
            if not re.fullmatch(
                r"[\s@=Rp\d.,]+",
                candidate,
                re.IGNORECASE
            ):
                continue

            price = parse_indonesian_price(candidate)

            if price is not None:
                following_prices.append(price)

            if len(following_prices) == 2:
                break

        # Jika harga satuan belum ditemukan dari baris jumlah,
        # ambil dari baris harga pertama
        if unit_price is None:
            if len(following_prices) < 2:
                continue

            unit_price = following_prices[0]
            total_price = following_prices[1]

        else:
            if len(following_prices) < 1:
                continue

            total_price = following_prices[0]

        # Validasi hubungan jumlah, harga satuan, dan total
        if abs((qty * unit_price) - total_price) > 1:
            continue

        items.append({
            "ingredientName": ingredient_name,
            "qty": qty,
            "unit": unit,
            "unitPriceIdr": unit_price,
            "confidence": None
        })

    return items





# =========================
# EXTRACT RECEIPT
# =========================

@app.post(
    "/extract-receipt",
    response_model=ReceiptResponse
)
def extract_receipt(request: ReceiptRequest):

    # Validasi apakah gambar dikirim
    if not request.imageBase64:
        raise HTTPException(
            status_code=400,
            detail="ImageBase64 tidak boleh kosong"
        )

    # Decode Base64 menjadi bytes gambar
    try:
        image_bytes = base64.b64decode(
            request.imageBase64,
            validate=True
        )

    except (binascii.Error, ValueError):
        raise HTTPException(
            status_code=400,
            detail="Format imageBase64 tidak valid"
        )

    # Pastikan gambar tidak kosong
    if not image_bytes:
        raise HTTPException(
            status_code=400,
            detail="Gambar nota kosong"
        )


    # =========================
    # RUN PADDLE OCR
    # =========================

    try:
        # Ubah bytes menjadi gambar
        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")

        # Ubah gambar PIL menjadi array NumPy
        image_array = np.array(image)

        print("UKURAN GAMBAR:", image.size)
        print("UKURAN ARRAY:", image_array.shape)

        # Jalankan OCR
        results = ocr.predict(image_array)

        print("OCR berhasil dijalankan.")
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Gagal menjalankan OCR: {str(e)}"
        )

    
    # =========================
    # EXTRACT OCR TEXT + COORDINATES
    # =========================

    ocr_records = []

    for result in results:
        texts = result.get("rec_texts", [])
        boxes = result.get("rec_boxes", [])
        scores = result.get("rec_scores", [])

        for index, text in enumerate(texts):
            if not text or not text.strip():
                continue

            # Ambil koordinat teks
            x1 = y1 = x2 = y2 = 0.0

            if index < len(boxes):
                box = boxes[index]

                if hasattr(box, "tolist"):
                    box = box.tolist()

                x1, y1, x2, y2 = [
                    float(value) for value in box
                ]

            # Ambil confidence OCR
            confidence = None

            if index < len(scores):
                confidence = float(scores[index])

            # Simpan setiap teks OCR
            ocr_records.append({
                "text": text.strip(),
                "x1": x1,
                "y1": y1,
                "x2": x2,
                "y2": y2,
                "center_y": (y1 + y2) / 2,
                "confidence": confidence
            })

    # Urutkan teks berdasarkan posisi
    ocr_records.sort(
        key=lambda item: (item["center_y"], item["x1"])
    )

    # Gabungkan hasil OCR
    extracted_text = [
        item["text"] for item in ocr_records
    ]

    full_text = "\n".join(extracted_text)

    print("JUMLAH TEKS TERDETEKSI:", len(ocr_records))
    print("HASIL OCR:")
    print(full_text)


    # Ekstraksi informasi nota
    merchant_name = extract_merchant_name(full_text)
    receipt_date = extract_receipt_date(full_text)
    receipt_items = extract_receipt_items(full_text)

    return {
        "receiptType": request.receiptType,
        "merchantName": merchant_name,
        "receiptDate": receipt_date,
        "items": receipt_items,
        "rawText": full_text
    }
