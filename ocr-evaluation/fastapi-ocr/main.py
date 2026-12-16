
import os

os.environ["OMP_NUM_THREADS"] = "2"
os.environ["MKL_NUM_THREADS"] = "2"
os.environ["FLAGS_use_mkldnn"] = "0"

import time

import cv2
import numpy as np

from fastapi import FastAPI, UploadFile, File, HTTPException
from paddleocr import PaddleOCR


app = FastAPI(
    title="True Fresh Catering - OCR API",
    description="API pembacaan nota belanja menggunakan PaddleOCR",
    version="1.1.0"
)


print("[INIT] Memuat model PaddleOCR...", flush=True)

ocr = PaddleOCR(
    lang="en",
    use_textline_orientation=True,
    enable_mkldnn=False
)

print("[INIT] PaddleOCR berhasil dimuat.", flush=True)


@app.get("/")
def root():
    return {
        "success": True,
        "message": "True Fresh Catering OCR API is running"
    }


@app.get("/health")
def health():
    return {
        "success": True,
        "message": "OCR service is healthy"
    }


@app.post("/extract-receipt")
async def extract_receipt(file: UploadFile = File(...)):

    start_time = time.time()

    print("[OCR] Request diterima.", flush=True)

    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(
            status_code=400,
            detail="File harus berupa gambar."
        )

    try:
        contents = await file.read()

        if not contents:
            raise HTTPException(
                status_code=400,
                detail="File gambar kosong."
            )

        print(
            f"[OCR] File diterima: {file.filename}, "
            f"ukuran: {len(contents)} bytes",
            flush=True
        )

        image_array = np.frombuffer(contents, dtype=np.uint8)

        image = cv2.imdecode(
            image_array,
            cv2.IMREAD_COLOR
        )

        if image is None:
            raise HTTPException(
                status_code=400,
                detail="Gambar tidak dapat dibaca."
            )

        print(
            f"[OCR] Gambar berhasil dibaca: {image.shape}",
            flush=True
        )

        print("[OCR] Mulai proses prediksi...", flush=True)

        prediction_start = time.time()

        result = ocr.predict(image)

        prediction_time = time.time() - prediction_start

        print(
            f"[OCR] Prediksi selesai dalam {prediction_time:.2f} detik.",
            flush=True
        )

        extracted_lines = []

        for page in result:

            data = page.json

            if callable(data):
                data = data()

            res = data.get("res", data)

            texts = res.get("rec_texts", [])
            scores = res.get("rec_scores", [])

            for index, text in enumerate(texts):

                if text is None:
                    continue

                confidence = None

                if index < len(scores) and scores[index] is not None:
                    confidence = round(float(scores[index]), 4)

                extracted_lines.append({
                    "text": str(text),
                    "confidence": confidence
                })

        extracted_text = [
            line["text"] for line in extracted_lines
        ]

        available_confidences = [
            line["confidence"]
            for line in extracted_lines
            if line["confidence"] is not None
        ]

        avg_confidence = None

        if available_confidences:
            avg_confidence = round(
                sum(available_confidences) / len(available_confidences),
                4
            )

        total_time = time.time() - start_time

        print(
            f"[OCR] Total baris: {len(extracted_lines)}",
            flush=True
        )

        print(
            f"[OCR] Rata-rata confidence: {avg_confidence}",
            flush=True
        )

        print(
            f"[OCR] Selesai. Total waktu: {total_time:.2f} detik.",
            flush=True
        )

        return {
            "success": True,
            "filename": file.filename,
            "data": {
                "rawText": "\n".join(extracted_text),
                "totalLines": len(extracted_lines),
                "lines": extracted_lines,
                "avgConfidence": avg_confidence
            },
            "processingTime": round(total_time, 2)
        }

    except HTTPException:
        raise

    except Exception as e:

        print(
            f"[OCR ERROR] {type(e).__name__}: {str(e)}",
            flush=True
        )

        raise HTTPException(
            status_code=500,
            detail=f"OCR processing failed: {str(e)}"
        )
