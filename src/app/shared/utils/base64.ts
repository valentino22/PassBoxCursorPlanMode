export const toBase64 = (value: ArrayBuffer | Uint8Array): string => {
  const buffer =
    value instanceof Uint8Array ? value : new Uint8Array(value);
  let binary = '';
  buffer.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
};

export const fromBase64 = (encoded: string): Uint8Array => {
  const binary = atob(encoded);
  const length = binary.length;
  const bytes = new Uint8Array(length);
  for (let index = 0; index < length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
};
