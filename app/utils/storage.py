import io
from datetime import timedelta
from typing import BinaryIO, Union

from minio import Minio

from app.core.config import settings


class StorageClient:
    def __init__(self):
        self.client: Minio = None
        self.bucket_name: str = settings.MINIO_BUCKET_NAME

    def init_minio(self):
        """Initialize client and ensure bucket exists."""
        self.client = Minio(
            settings.MINIO_ENDPOINT,
            access_key=settings.MINIO_ACCESS_KEY,
            secret_key=settings.MINIO_SECRET_KEY,
            secure=settings.MINIO_SECURE,
        )
        if not self.client.bucket_exists(self.bucket_name):
            self.client.make_bucket(self.bucket_name)

    def upload_file(
        self,
        file_data: Union[bytes, BinaryIO],
        filename: str,
        content_type: str = "application/octet-stream",
    ) -> str:
        """Upload bytes/file-like object."""
        if not self.client:
            self.init_minio()

        if isinstance(file_data, bytes):
            data_stream = io.BytesIO(file_data)
            length = len(file_data)
        else:
            data_stream = file_data
            # Get file size
            if hasattr(file_data, "seek") and hasattr(file_data, "tell"):
                file_data.seek(0, 2)
                length = file_data.tell()
                file_data.seek(0)
            else:
                # If we can't determine length, we might need to read it into memory or use a different approach
                # For now, assume it's a file-like object with seek/tell
                raise ValueError("File object must support seek and tell")

        self.client.put_object(
            self.bucket_name,
            filename,
            data_stream,
            length,
            content_type=content_type,
        )
        return filename

    def get_presigned_url(self, filename: str, expires: int = 3600) -> str:
        """Generate URL for downloading."""
        if not self.client:
            self.init_minio()

        return self.client.get_presigned_url(
            "GET",
            self.bucket_name,
            filename,
            expires=timedelta(seconds=expires),
        )


storage = StorageClient()
