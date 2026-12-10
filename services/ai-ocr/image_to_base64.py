import base64
import sys
from pathlib import Path

# Ambil lokasi foto dari argumen terminal
if len(sys.argv) < 2:
    print("Cara penggunaan:")
    print('python image_to_base64.py "lokasi_foto.jpg"')
    sys.exit(1)

image_path = Path(sys.argv[1]).resolve()

# Pastikan file foto tersedia
if not image_path.exists():
    print(f"Foto tidak ditemukan: {image_path}")
    sys.exit(1)

# Baca foto dan ubah menjadi Base64
image_base64 = base64.b64encode(
    image_path.read_bytes()
).decode("utf-8")

# Simpan hasil Base64 ke file teks
output_path = Path("nota_base64.txt")
output_path.write_text(
    image_base64,
    encoding="utf-8"
)

print("Base64 berhasil dibuat!")
print(f"Foto sumber: {image_path}")
print(f"File Base64: {output_path.resolve()}")