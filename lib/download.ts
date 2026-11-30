export type CalEntry = [string, string, string, string, number, string]; // id, title, start, end, multiplier, note

/**
 * Opens the calendar link for these shifts. /api/export-ics answers a normal GET with a text/calendar
 * response, which iPhone Safari turns into the native "Add All" sheet for the built-in Calendar app.
 * Returns false when there are too many shifts to fit in one link.
 */
export function openInCalendar(entries: CalEntry[], name: string): boolean {
  const bytes = new TextEncoder().encode(JSON.stringify(entries));
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const d = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  if (d.length > 7000) return false;
  window.open(`${location.origin}/api/export-ics?d=${d}&n=${encodeURIComponent(name)}`, '_blank');
  return true;
}

/** Saves a text file via download, or the system share sheet inside an installed PWA. */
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
