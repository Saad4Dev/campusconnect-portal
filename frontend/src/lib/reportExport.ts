export const csvCell = (value: unknown) =>
  '"' +
  String(value ?? "")
    .replace(/^[\s]*[=+\-@]|^[\t\r]/, "'$&")
    .replaceAll('"', '""') +
  '"';
export function downloadFile(parts: BlobPart[], type: string, name: string) {
  const url = URL.createObjectURL(new Blob(parts, { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
