/**
 * Opens a calendar (.ics) so the phone's own Calendar app offers to add the events.
 * The text is posted to /api/export-ics, which answers with a text/calendar response;
 * in iPhone Safari that triggers the native "Add All" sheet for the built-in Calendar.
 */
export function openInCalendar(ics: string, name: string): void {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = '/api/export-ics';
  form.target = '_blank';
  form.style.display = 'none';
  for (const [k, v] of [
    ['ics', ics],
    ['name', name],
  ]) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = k;
    input.value = v;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
  form.remove();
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
