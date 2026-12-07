
import cv2
from pathlib import Path


BASE_DIR = Path(__file__).parent / "Dataset_OCR_143"


OUTPUT_DIR = BASE_DIR / "preprocessed"


IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}


CATEGORIES = ["handwriting", "printed"]

def preprocess_image(image_path, output_path):
    
    image = cv2.imread(str(image_path))

    if image is None:
        print(f"Gagal membaca: {image_path.name}")
        return False

    
    height, width = image.shape[:2]
    max_side = 2000

    if max(height, width) > max_side:
        scale = max_side / max(height, width)
        new_width = int(width * scale)
        new_height = int(height * scale)
        image = cv2.resize(
            image,
            (new_width, new_height),
            interpolation=cv2.INTER_AREA
        )

    
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)

    
    denoised = cv2.fastNlMeansDenoising(
        gray,
        None,
        h=10,
        templateWindowSize=7,
        searchWindowSize=21
    )

    
    processed = cv2.createCLAHE(
        clipLimit=2.0,
        tileGridSize=(8, 8)
    ).apply(denoised)

    
    output_path.parent.mkdir(parents=True, exist_ok=True)

    success = cv2.imwrite(str(output_path), processed)

    return success


def main():
    total = 0
    success_count = 0
    failed_count = 0

    for category in CATEGORIES:
        input_folder = BASE_DIR / category
        output_folder = OUTPUT_DIR / category

        if not input_folder.exists():
            print(f"Folder tidak ditemukan: {input_folder}")
            continue

        images = [
            file for file in input_folder.iterdir()
            if file.is_file()
            and file.suffix.lower() in IMAGE_EXTENSIONS
        ]

        print(f"\nMemproses {category}: {len(images)} foto")

        for image_path in images:
            total += 1

            output_path = output_folder / f"{image_path.stem}.png"

            result = preprocess_image(image_path, output_path)

            if result:
                success_count += 1
            else:
                failed_count += 1

    print("\n===== PREPROCESSING SELESAI =====")
    print(f"Total foto ditemukan : {total}")
    print(f"Berhasil diproses   : {success_count}")
    print(f"Gagal diproses      : {failed_count}")
    print(f"Hasil disimpan di   : {OUTPUT_DIR}")


if __name__ == "__main__":
    main()
