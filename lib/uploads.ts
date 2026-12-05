import { API_BASE_URL, ENDPOINTS, USE_MOCK_API } from "@/constants/api";
import { useAuthStore } from "@/store/auth-store";
import { validateUpload } from "./files";

export interface UploadedFile {
  name: string;
  size: number;
  mimeType: string;
  url: string;
}

/**
 * Uploads a file to S3/Cloudinary via the API (POST /uploads, multipart).
 * Validation (MIME + extension + 20 MB) runs here first; the server re-validates and scans.
 * In mock mode the file stays in the browser as an object URL.
 */
export async function uploadFile(file: File, allowed?: string[]): Promise<UploadedFile> {
  const problem = validateUpload(file, allowed);
  if (problem) throw new Error(problem);
  if (USE_MOCK_API) {
    await new Promise((r) => setTimeout(r, 400));
    return {
      name: file.name,
      size: file.size,
      mimeType: file.type,
      url: URL.createObjectURL(file),
    };
  }
  const body = new FormData();
  body.append("file", file);
  const token = useAuthStore.getState().accessToken;
  const res = await fetch(`${API_BASE_URL}${ENDPOINTS.uploads}`, {
    method: "POST",
    body,
    credentials: "include",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  const json = await res.json();
  if (!res.ok || !json.success) throw new Error(json?.error?.message ?? "Upload failed");
  return json.data as UploadedFile;
}
