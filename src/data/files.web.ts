/* The browser version: a download, and the browser's own file picker. */
export async function saveFile(name: string, text: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  /* Some browsers read the file a moment after the click. */
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function pickTextFile(): Promise<string | null> {
  return new Promise((done, fail) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = () => { const file = input.files?.[0]; if (file) file.text().then(done, fail); else done(null); };
    input.oncancel = () => done(null);
    input.click();
  });
}
