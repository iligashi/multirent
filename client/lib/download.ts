import api from '@/lib/api';

/**
 * Fetches a file from the API with the signed-in user's token and saves it under `fileName`.
 * A download rather than a new tab, so no popup blocker stops it after the request.
 */
export async function downloadFile(path: string, fileName: string) {
  const { data } = await api.get<Blob>(path, { responseType: 'blob' });
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Long enough for the browser to start the download.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
