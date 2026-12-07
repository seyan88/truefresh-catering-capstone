import cv2
from pathlib import Path


BASE_DIR = Path(__file__).parent
DATASET_DIR = BASE_DIR / "dataset"


OUTPUT_DIR = BASE_DIR / "preprocessed"

def preprocess_image(image_path):
    image = cv2.imread(str(image_path))

    if image is None:
        print(f"Gagal membaca: {image_path.name}")
        return None

    
    height, width = image.shape[:2]
    max_size = 2000

    if max(height, width) > max_size:
        scale = max_size / max(height, width)
        image = cv2.resize(
            image,
            (int(width * scale), int(height * scale))
        )

    
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)

    
    clahe = cv2.createCLAHE(
        clipLimit=2.0,
        tileGridSize=(8, 8)
    )
    enhanced = clahe.apply(gray)

    return enhanced


def main():
    for receipt_type in ["printed", "handwriting"]:
        input_folder = DATASET_DIR / receipt_type
        output_folder = OUTPUT_DIR / receipt_type
        output_folder.mkdir(parents=True, exist_ok=True)

        images = list(input_folder.glob("*"))

        for image_path in images:
            if image_path.suffix.lower() not in [".jpg", ".jpeg", ".png"]:
                continue

            result = preprocess_image(image_path)

            if result is not None:
                output_path = output_folder / image_path.name
                cv2.imwrite(str(output_path), result)
                print(f"Berhasil: {image_path.name}")

    print("Preprocessing selesai!")


if __name__ == "__main__":
    main()