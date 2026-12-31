/**
 * The bytes of a package file. Files saved inside a world come as `data:` addresses and are read from the address
 * itself: a page that allows only its own requests (a strict connect-src) would refuse to fetch them.
 */
export async function fileBytes(url: string): Promise<ArrayBuffer> {
  const saved = /^data:[^,]*;base64,/.exec(url);
  if (saved) return Uint8Array.from(atob(url.slice(saved[0].length)), (letter) => letter.charCodeAt(0)).buffer;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Package file answered ${response.status}.`);
  return response.arrayBuffer();
}
