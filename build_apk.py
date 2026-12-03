"""
Build and sign Stock Studio Android APK (v1 JAR + v2 APK Signature Scheme).
Usage: python build_apk.py
"""
import base64
import datetime
import hashlib
import os
import struct
import zipfile
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.serialization import pkcs7
from cryptography.x509.oid import NameOID

ROOT = Path(__file__).resolve().parent
APP_DIR = ROOT / "app"
TPL_DIR = ROOT / "apk_template"
SIGN_DIR = ROOT / "signing"
OUT_APK = ROOT / "stock-studio.apk"

KEY_PATH = SIGN_DIR / "stockstudio.key.pem"
CERT_PATH = SIGN_DIR / "stockstudio.cert.pem"

APK_SIG_BLOCK_MAGIC = b"APK Sig Block 42"
APK_SIG_SCHEME_V2_ID = 0x7109871A
VERITY_PADDING_BLOCK_ID = 0x42726577
SIG_ALG_RSA_PKCS1_V1_5_WITH_SHA256 = 0x0103
CHUNK_SIZE = 1024 * 1024


def ensure_signing_key():
    SIGN_DIR.mkdir(parents=True, exist_ok=True)
    if KEY_PATH.exists() and CERT_PATH.exists():
        key = serialization.load_pem_private_key(KEY_PATH.read_bytes(), password=None)
        cert = x509.load_pem_x509_certificate(CERT_PATH.read_bytes())
        return key, cert

    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    subject = issuer = x509.Name([
        x509.NameAttribute(NameOID.COMMON_NAME, "Stock Studio"),
        x509.NameAttribute(NameOID.ORGANIZATION_NAME, "Stock Studio Inventory"),
    ])
    now = datetime.datetime.now(datetime.timezone.utc)
    cert = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(issuer)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(days=1))
        .not_valid_after(now + datetime.timedelta(days=365 * 25))
        .sign(key, hashes.SHA256())
    )
    KEY_PATH.write_bytes(
        key.private_bytes(
            serialization.Encoding.PEM,
            serialization.PrivateFormat.PKCS8,
            serialization.NoEncryption(),
        )
    )
    CERT_PATH.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    return key, cert


def lp(data: bytes) -> bytes:
    """Length-prefixed (uint32 LE) byte sequence per APK Signature Scheme v2."""
    return struct.pack("<I", len(data)) + data


def compute_v2_chunked_sha256(s1: bytes, s3: bytes, s4_patched: bytes) -> bytes:
    """Compute APK Signature Scheme v2 chunked SHA-256 root digest."""
    chunk_digests = []
    for section in (s1, s3, s4_patched):
        offset = 0
        n = len(section)
        if n == 0:
            continue
        while offset < n:
            chunk = section[offset : offset + CHUNK_SIZE]
            h = hashlib.sha256()
            h.update(b"\xa5")
            h.update(struct.pack("<I", len(chunk)))
            h.update(chunk)
            chunk_digests.append(h.digest())
            offset += len(chunk)

    top = hashlib.sha256()
    top.update(b"\x5a")
    top.update(struct.pack("<I", len(chunk_digests)))
    for d in chunk_digests:
        top.update(d)
    return top.digest()


def build_jar_v1_files(entries: list[tuple[str, bytes]], key, cert) -> list[tuple[str, bytes]]:
    mf_lines = ["Manifest-Version: 1.0", "Created-By: Stock Studio Builder", ""]
    sf_entries = []
    for name, data in entries:
        b64_sha256 = base64.b64encode(hashlib.sha256(data).digest()).decode("ascii")
        section = f"Name: {name}\r\nSHA-256-Digest: {b64_sha256}\r\n\r\n"
        mf_lines.append(f"Name: {name}")
        mf_lines.append(f"SHA-256-Digest: {b64_sha256}")
        mf_lines.append("")
        sec_digest = base64.b64encode(hashlib.sha256(section.encode("utf-8")).digest()).decode("ascii")
        sf_entries.append(f"Name: {name}\r\nSHA-256-Digest: {sec_digest}\r\n\r\n")

    mf_bytes = ("\r\n".join(mf_lines)).encode("utf-8")
    mf_digest = base64.b64encode(hashlib.sha256(mf_bytes).digest()).decode("ascii")
    sf_header = (
        "Signature-Version: 1.0\r\n"
        "Created-By: Stock Studio Builder\r\n"
        f"SHA-256-Digest-Manifest: {mf_digest}\r\n"
        "X-Android-APK-Signed: 2\r\n\r\n"
    )
    sf_bytes = (sf_header + "".join(sf_entries)).encode("utf-8")

    rsa_bytes = (
        pkcs7.PKCS7SignatureBuilder()
        .set_data(sf_bytes)
        .add_signer(cert, key, hashes.SHA256())
        .sign(serialization.Encoding.DER, [pkcs7.PKCS7Options.DetachedSignature, pkcs7.PKCS7Options.NoAttributes])
    )

    return [
        ("META-INF/MANIFEST.MF", mf_bytes),
        ("META-INF/STOCKSTU.SF", sf_bytes),
        ("META-INF/STOCKSTU.RSA", rsa_bytes),
    ]


def write_aligned_zip(entries: list[tuple[str, bytes, int]]) -> bytes:
    """Write ZIP with 4-byte alignment for all STORED entries (e.g. resources.arsc, PNGs)."""
    import io
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        for name, data, comp in entries:
            zi = zipfile.ZipInfo(name, date_time=(2026, 12, 1, 12, 0, 0))
            zi.compress_type = comp
            zi.create_system = 3
            zi.external_attr = 0o644 << 16
            if comp == zipfile.ZIP_STORED:
                # Local header is 30 + len(name) + len(extra) bytes before data
                header_end = buf.tell() + 30 + len(name.encode("utf-8"))
                pad = (4 - (header_end % 4)) % 4
                if pad:
                    zi.extra = b"\x00" * pad
            zf.writestr(zi, data, compress_type=comp)
    return buf.getvalue()


def sign_apk_v2(zip_bytes: bytes, key, cert) -> bytes:
    eocd_pos = zip_bytes.rfind(b"PK\x05\x06")
    assert eocd_pos != -1, "EOCD not found"
    cd_size, cd_off = struct.unpack_from("<II", zip_bytes, eocd_pos + 12)

    s1 = zip_bytes[:cd_off]
    s3 = zip_bytes[cd_off:eocd_pos]
    s4 = zip_bytes[eocd_pos:]

    # For digest calculation, EOCD's CD offset is set to offset of APK Signing Block (= cd_off)
    # Since zip_bytes already has EOCD CD offset == cd_off, s4 is already exact!
    root_digest = compute_v2_chunked_sha256(s1, s3, s4)

    digests = lp(lp(struct.pack("<I", SIG_ALG_RSA_PKCS1_V1_5_WITH_SHA256) + lp(root_digest)))
    cert_der = cert.public_bytes(serialization.Encoding.DER)
    certs = lp(lp(cert_der))
    attrs = lp(b"")
    signed_data = digests + certs + attrs

    sig = key.sign(signed_data, padding.PKCS1v15(), hashes.SHA256())
    signatures = lp(lp(struct.pack("<I", SIG_ALG_RSA_PKCS1_V1_5_WITH_SHA256) + lp(sig)))
    pub_der = key.public_key().public_bytes(
        serialization.Encoding.DER,
        serialization.PublicFormat.SubjectPublicKeyInfo,
    )
    signer = lp(signed_data) + signatures + lp(pub_der)
    v2_value = lp(lp(signer))

    pair_v2 = struct.pack("<QI", 4 + len(v2_value), APK_SIG_SCHEME_V2_ID) + v2_value

    # Pad APK Signing Block so total block size is a multiple of 4096 bytes (standard apksigner convention)
    # Total block = 8 (size_top) + len(pairs) + 8 (size_bot) + 16 (magic)
    base_total = 8 + len(pair_v2) + 24
    rem = (len(s1) + base_total) % 4096
    pad_pair = b""
    if rem != 0:
        need = 4096 - rem
        if need < 12:
            need += 4096
        pad_data = b"\x00" * (need - 12)
        pad_pair = struct.pack("<QI", 4 + len(pad_data), VERITY_PADDING_BLOCK_ID) + pad_data

    pairs = pair_v2 + pad_pair
    size_of_block = len(pairs) + 24  # pairs + uint64 size + 16-byte magic
    signing_block = struct.pack("<Q", size_of_block) + pairs + struct.pack("<Q", size_of_block) + APK_SIG_BLOCK_MAGIC

    new_cd_off = cd_off + len(signing_block)
    new_s4 = s4[:16] + struct.pack("<I", new_cd_off) + s4[20:]
    return s1 + signing_block + s3 + new_s4


def verify_apk_v2(apk_path: Path):
    data = apk_path.read_bytes()
    eocd_pos = data.rfind(b"PK\x05\x06")
    assert eocd_pos != -1, "Missing EOCD"
    cd_size, cd_off = struct.unpack_from("<II", data, eocd_pos + 12)
    assert data[cd_off - 16 : cd_off] == APK_SIG_BLOCK_MAGIC, "Missing APK Sig Block 42"
    size_bot = struct.unpack_from("<Q", data, cd_off - 24)[0]
    blk_start = cd_off - (size_bot + 8)
    size_top = struct.unpack_from("<Q", data, blk_start)[0]
    assert size_top == size_bot, "Block size mismatch"

    s1 = data[:blk_start]
    s3 = data[cd_off:eocd_pos]
    s4 = data[eocd_pos:]
    s4_for_digest = s4[:16] + struct.pack("<I", blk_start) + s4[20:]
    expected_digest = compute_v2_chunked_sha256(s1, s3, s4_for_digest)

    # Locate v2 pair
    pos = blk_start + 8
    end = cd_off - 24
    v2_val = None
    while pos < end:
        plen = struct.unpack_from("<Q", data, pos)[0]
        pid = struct.unpack_from("<I", data, pos + 8)[0]
        if pid == APK_SIG_SCHEME_V2_ID:
            v2_val = data[pos + 12 : pos + 8 + plen]
            break
        pos += 8 + plen
    assert v2_val is not None, "Missing v2 pair"

    def read_lp(buf, off):
        l = struct.unpack_from("<I", buf, off)[0]
        return buf[off + 4 : off + 4 + l], off + 4 + l

    signers, _ = read_lp(v2_val, 0)
    signer, _ = read_lp(signers, 0)
    signed_data, o = read_lp(signer, 0)
    signatures, o = read_lp(signer, o)
    pub_der, o = read_lp(signer, o)

    digests, o2 = read_lp(signed_data, 0)
    certs, o2 = read_lp(signed_data, o2)
    first_digest, _ = read_lp(digests, 0)
    d_alg = struct.unpack_from("<I", first_digest, 0)[0]
    d_bytes, _ = read_lp(first_digest, 4)
    assert d_bytes == expected_digest, f"V2 digest mismatch! alg=0x{d_alg:04x}"

    first_sig, _ = read_lp(signatures, 0)
    s_alg = struct.unpack_from("<I", first_sig, 0)[0]
    s_bytes, _ = read_lp(first_sig, 4)
    first_cert_der, _ = read_lp(certs, 0)
    cert = x509.load_der_x509_certificate(first_cert_der)
    assert cert.public_key().public_bytes(
        serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo
    ) == pub_der, "Public key mismatch with cert"
    assert s_alg == SIG_ALG_RSA_PKCS1_V1_5_WITH_SHA256, f"Unexpected sig alg 0x{s_alg:04x}"
    cert.public_key().verify(s_bytes, signed_data, padding.PKCS1v15(), hashes.SHA256())

    # Also verify 4-byte alignment of all STORED entries in ZIP
    with zipfile.ZipFile(apk_path, "r") as zf:
        for zi in zf.infolist():
            if zi.compress_type == zipfile.ZIP_STORED:
                # Read actual local header to find exact data offset
                lh_off = zi.header_offset
                fn_len, ex_len = struct.unpack_from("<HH", data, lh_off + 26)
                data_off = lh_off + 30 + fn_len + ex_len
                assert data_off % 4 == 0, f"STORED entry {zi.filename} not 4-byte aligned (off={data_off})"

    print(f"VERIFIED OK: {apk_path.name} (v2 digest + RSA-SHA256 signature + 4-byte zipalign)")


def main():
    key, cert = ensure_signing_key()

    # Patch AndroidManifest.xml label from "Shoe Stock" (10 chars) -> "Stock Book" (10 chars) safely in-place
    manifest_raw = (TPL_DIR / "AndroidManifest.xml").read_bytes()
    old_lbl = "Shoe Stock".encode("utf-16le")
    new_lbl = "Stock Desk".encode("utf-16le")
    assert len(old_lbl) == len(new_lbl)
    if old_lbl in manifest_raw:
        manifest_raw = manifest_raw.replace(old_lbl, new_lbl, 1)

    # Strip PWA manifest + Firebase module scripts inside offline APK build
    index_html = (APP_DIR / "index.html").read_text(encoding="utf-8")
    index_html = index_html.replace('  <link rel="manifest" href="manifest.webmanifest">\n', "")
    index_html = index_html.replace('  <script src="firebase-config.js" defer></script>\n', "")
    index_html = index_html.replace('  <script type="module" src="firebase-sync.js"></script>\n', "")
    index_html = index_html.replace('  <script type="module" src="free-bg.js"></script>\n', "")

    entries_to_sign = [
        ("AndroidManifest.xml", manifest_raw, zipfile.ZIP_DEFLATED),
        ("assets/index.html", index_html.encode("utf-8"), zipfile.ZIP_DEFLATED),
        ("assets/app.css", (APP_DIR / "app.css").read_bytes(), zipfile.ZIP_DEFLATED),
        ("assets/app.js", (APP_DIR / "app.js").read_bytes(), zipfile.ZIP_DEFLATED),
        ("assets/jszip.min.js", (APP_DIR / "jszip.min.js").read_bytes(), zipfile.ZIP_DEFLATED),
        ("assets/zxing.min.js", (APP_DIR / "zxing.min.js").read_bytes(), zipfile.ZIP_DEFLATED),
        ("res/drawable/ic_launcher.png", (APP_DIR / "icon-192.png").read_bytes(), zipfile.ZIP_STORED),
        ("resources.arsc", (TPL_DIR / "resources.arsc").read_bytes(), zipfile.ZIP_STORED),
        ("classes.dex", (TPL_DIR / "classes.dex").read_bytes(), zipfile.ZIP_DEFLATED),
    ]

    v1_files = build_jar_v1_files([(n, d) for n, d, _ in entries_to_sign], key, cert)
    all_entries = entries_to_sign + [(n, d, zipfile.ZIP_DEFLATED) for n, d in v1_files]

    unsigned_zip = write_aligned_zip(all_entries)
    signed_apk = sign_apk_v2(unsigned_zip, key, cert)
    OUT_APK.write_bytes(signed_apk)
    print(f"Built {OUT_APK} ({len(signed_apk):,} bytes)")

    verify_apk_v2(OUT_APK)


if __name__ == "__main__":
    main()
