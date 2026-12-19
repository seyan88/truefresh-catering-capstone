import os

os.environ["OMP_NUM_THREADS"] = "2"
os.environ["MKL_NUM_THREADS"] = "2"
os.environ["FLAGS_use_mkldnn"] = "0"

import time
import cv2
import numpy as np

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.concurrency import run_in_threadpool
from paddleocr import PaddleOCR

MAX_IMAGE_SIZE = 1024

app = FastAPI(
    title="True Fresh Catering - OCR API",
    description="API pembacaan nota belanja menggunakan PaddleOCR",
    version="1.3.0"
)

print("[INIT] Memuat model PP-OCRv5 Mobile...", flush=True)

ocr = PaddleOCR(
    text_detection_model_name="PP-OCRv5_mobile_det",
    text_recognition_model_name="latin_PP-OCRv5_mobile_rec",
    use_textline_orientation=False,
    use_doc_unwarping=False,
    use_doc_orientation_classify=False,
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

    try:
        if not file.content_type or not file.content_type.startswith("image/"):
            raise HTTPException(
                status_code=400,
                detail="File harus berupa gambar."
            )

        image_bytes = await file.read()

        if not image_bytes:
            raise HTTPException(
                status_code=400,
                detail="File gambar kosong."
            )

        print(
            f"[OCR] File diterima: {file.filename}, "
            f"ukuran: {len(image_bytes)} bytes",
            flush=True
        )

        image_array = np.frombuffer(image_bytes, np.uint8)

        image = cv2.imdecode(
            image_array,
            cv2.IMREAD_COLOR
        )

        if image is None:
            raise HTTPException(
                status_code=400,
                detail="Gambar tidak dapat dibaca."
            )

        original_height, original_width = image.shape[:2]

        print(
            f"[OCR] Ukuran gambar asli: "
            f"{original_width}x{original_height}",
            flush=True
        )

        resize_start = time.time()

        height, width = image.shape[:2]
        max_dimension = max(height, width)

        if max_dimension > MAX_IMAGE_SIZE:
            scale = MAX_IMAGE_SIZE / max_dimension

            new_width = max(1, int(width * scale))
            new_height = max(1, int(height * scale))

            image = cv2.resize(
                image,
                (new_width, new_height),
                interpolation=cv2.INTER_AREA
            )

        resize_time = time.time() - resize_start

        print(
            f"[OCR] Ukuran setelah resize: "
            f"{image.shape[1]}x{image.shape[0]}",
            flush=True
        )

        print(
            f"[OCR] Resize selesai dalam {resize_time:.2f} detik.",
            flush=True
        )

        print("[OCR] Mulai proses prediksi...", flush=True)

        prediction_start = time.time()

        # Jalankan inferensi CPU sinkron di threadpool agar /health tetap responsif 200 OK
        result = await run_in_threadpool(ocr.predict, image)

        prediction_time = time.time() - prediction_start

        print(
            f"[OCR] Prediksi selesai dalam "
            f"{prediction_time:.2f} detik.",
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
                if not text or not str(text).strip():
                    continue

                confidence = 0.0

                if index < len(scores):
                    try:
                        confidence = float(scores[index])
                    except (TypeError, ValueError):
                        confidence = 0.0

                extracted_lines.append({
                    "text": str(text).strip(),
                    "confidence": round(confidence, 4)
                })

        raw_text = "\n".join(
            line["text"] for line in extracted_lines
        )

        total_lines = len(extracted_lines)

        if total_lines > 0:
            avg_confidence = sum(
                line["confidence"]
                for line in extracted_lines
            ) / total_lines
        else:
            avg_confidence = 0.0

        total_time = time.time() - start_time

        print(
            f"[OCR] Total baris: {total_lines}",
            flush=True
        )

        print(
            f"[OCR] Rata-rata confidence: "
            f"{avg_confidence:.3f}",
            flush=True
        )

        print(
            f"[OCR] Waktu resize: {resize_time:.2f} detik",
            flush=True
        )

        print(
            f"[OCR] Waktu prediksi: "
            f"{prediction_time:.2f} detik",
            flush=True
        )

        print(
            f"[OCR] Selesai. Total waktu: "
            f"{total_time:.2f} detik.",
            flush=True
        )

        return {
            "success": True,
            "filename": file.filename,
            "data": {
                "rawText": raw_text,
                "totalLines": total_lines,
                "lines": extracted_lines,
                "avgConfidence": round(avg_confidence, 4)
            },
            "processingTime": round(total_time, 2)
        }

    except HTTPException:
        raise

    except Exception as e:
        print(
            f"[ERROR] OCR gagal: {str(e)}",
            flush=True
        )

        raise HTTPException(
            status_code=500,
            detail=f"OCR processing failed: {str(e)}"
        )