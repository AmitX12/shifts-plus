/**
 * Saves a text file. In an installed iOS PWA a blob download is unreliable,
 * so there we hand the file to the system share sheet (which offers Calendar / Files).
 */
export async function saveFile(name: string, text: string, mime: string): Promise<void> {
  const file = new File([text], name, { type: mime });
  const standalone =
    (navigator as unknown as { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;

  if (standalone && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      // otherwise fall through to a normal download
    }
  }

  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
