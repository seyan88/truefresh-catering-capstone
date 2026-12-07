
from pathlib import Path
from paddleocr import PaddleOCR

BASE_DIR = Path(__file__).parent
PREPROCESSED_DIR = BASE_DIR / "preprocessed"

images = sorted(PREPROCESSED_DIR.rglob("*.jpg"))

if not images:
    print("Gambar JPG tidak ditemukan di folder preprocessed.")
    raise SystemExit

image_path = images[0]
print(f"Tes gambar: {image_path.name}")

print("Memuat PaddleOCR...")
ocr = PaddleOCR(
    lang="en",
    use_doc_orientation_classify=False,
    use_doc_unwarping=False,
    use_textline_orientation=True,
)

print("Menjalankan OCR...")
results = ocr.predict(str(image_path))

for result in results:
    texts = result["rec_texts"]
    scores = result["rec_scores"]

    for text, score in zip(texts, scores):
        print(f"{float(score):.3f} | {text}")

print("Tes PaddleOCR selesai.")
