import os
import uuid
from typing import Dict

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.concurrency import run_in_threadpool

from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.response import ResponseModel
from app.utils.storage import storage

router = APIRouter()


@router.post("/upload", response_model=ResponseModel[Dict[str, str]], status_code=status.HTTP_201_CREATED)
async def upload_file(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
) -> ResponseModel[Dict[str, str]]:
    """
    Upload a file to MinIO storage.
    Returns the filename and a local URL to retrieve it.
    """
    try:
        # Generate unique filename to prevent collisions
        original_filename = file.filename or "unknown"
        extension = os.path.splitext(original_filename)[1]
        unique_filename = f"{uuid.uuid4()}{extension}"

        # Upload to MinIO
        # Run synchronous MinIO operation in a thread pool to avoid blocking the event loop
        # We pass file.file which is the underlying binary file-like object
        await run_in_threadpool(
            storage.upload_file,
            file.file,
            unique_filename,
            file.content_type or "application/octet-stream",
        )

        return ResponseModel(code=201, message="File uploaded successfully", data={
            "filename": unique_filename,
            "url": f"/api/v1/files/{unique_filename}",
        })
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to upload file: {str(e)}",
        )


@router.get("/{filename}", response_model=ResponseModel[Dict[str, str]])
async def get_file_url(
    filename: str,
    current_user: User = Depends(get_current_user),
) -> ResponseModel[Dict[str, str]]:
    """
    Get a presigned URL for a file.
    """
    try:
        url = await run_in_threadpool(storage.get_presigned_url, filename)
        return ResponseModel(code=200, message="File URL retrieved successfully", data={"url": url})
    except Exception as e:
        # MinIO might raise error if bucket doesn't exist or other issues
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"File not found or error generating URL: {str(e)}",
        )
