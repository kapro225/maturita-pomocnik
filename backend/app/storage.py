import os
import uuid
from pathlib import Path

from app.config import Settings


class LocalStorage:
    """Lokální úložiště pro vývoj. V produkci se nepoužívá."""

    def __init__(self, directory: str):
        self.root = Path(directory)
        self.root.mkdir(parents=True, exist_ok=True)

    def new_key(self, user_id: int, otazka_id: int) -> str:
        return f"uzivatele/{user_id}/otazky/{otazka_id}/{uuid.uuid4().hex}.pdf"

    def save(self, key: str, data: bytes) -> None:
        path = self.root / key
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)

    def delete(self, key: str) -> None:
        path = self.root / key
        if path.exists():
            os.remove(path)

    def file_path(self, key: str) -> Path:
        return self.root / key

    def presigned_url(self, key: str) -> str | None:
        return None


class R2Storage:
    def __init__(self, settings: Settings):
        import boto3

        self.bucket = settings.r2_bucket
        self.client = boto3.client(
            "s3",
            endpoint_url=settings.r2_endpoint,
            aws_access_key_id=settings.r2_access_key_id,
            aws_secret_access_key=settings.r2_secret_access_key,
            region_name="auto",
        )

    def new_key(self, user_id: int, otazka_id: int) -> str:
        return f"uzivatele/{user_id}/otazky/{otazka_id}/{uuid.uuid4().hex}.pdf"

    def save(self, key: str, data: bytes) -> None:
        self.client.put_object(
            Bucket=self.bucket, Key=key, Body=data, ContentType="application/pdf"
        )

    def delete(self, key: str) -> None:
        self.client.delete_object(Bucket=self.bucket, Key=key)

    def presigned_url(self, key: str) -> str | None:
        return self.client.generate_presigned_url(
            "get_object",
            Params={"Bucket": self.bucket, "Key": key},
            ExpiresIn=300,
        )


def make_storage(settings: Settings):
    if settings.r2_bucket and settings.r2_endpoint:
        return R2Storage(settings)
    if settings.database_url.startswith("postgresql"):
        raise RuntimeError("Na produkci musí být nastavené R2 úložiště (R2_BUCKET, R2_ENDPOINT).")
    return LocalStorage(settings.local_pdf_dir)
