
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Literal
import base64
import binascii
import io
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
    confidence: float


class ReceiptResponse(BaseModel):
    receiptType: Literal["handwriting", "printed"]
    merchantName: str | None = None
    receiptDate: str | None = None
    items: list[ReceiptItem]
    rawText: str = ""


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

        # Jalankan OCR
        results = ocr.predict(image_array)

        print("OCR berhasil dijalankan.")
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Gagal menjalankan OCR: {str(e)}"
        )

        # =========================
    # EXTRACT OCR TEXT
    # =========================

    extracted_text = []

    for result in results:
        texts = result.get("rec_texts", [])

        for text in texts:
            if text and text.strip():
                extracted_text.append(text.strip())

    # Gabungkan teks hasil OCR
    full_text = "\n".join(extracted_text)

    print("HASIL OCR:")
    print(full_text)

    return {
        "receiptType": request.receiptType,
        "merchantName": None,
        "receiptDate": None,
        "items": [],
        "rawText": full_text
    }
