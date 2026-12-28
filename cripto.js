// Cifra las copias con AES-256-GCM. La clave sale de la contraseña con PBKDF2; la contraseña no se guarda.
const MARCA = 'LIBRETA1';
const VUELTAS = 600000;
const a64 = (b) => btoa(Array.from(new Uint8Array(b), (x) => String.fromCharCode(x)).join(''));
const de64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));

export async function crearLlave(contrasena, sal = a64(crypto.getRandomValues(new Uint8Array(16)))) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(contrasena.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  return { sal, clave: a64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: de64(sal), iterations: VUELTAS }, base, 256)) };
}

export const esContrasena = async (texto, llave) => (await crearLlave(texto, llave.sal)).clave === llave.clave;

const importar = (llave, uso) => crypto.subtle.importKey('raw', de64(llave.clave), 'AES-GCM', false, [uso]);

export async function cifrar(texto, llave) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const datos = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await importar(llave, 'encrypt'), new TextEncoder().encode(texto));
  return [MARCA, llave.sal, a64(iv), a64(datos)].join('.');
}

export const esCopia = (t) => /^LIBRETA1(\.[A-Za-z0-9+/=]+){3}$/.test(t.trim());

// Falla si la contraseña no es correcta o si alguien ha tocado el archivo.
export async function descifrar(copia, contrasena) {
  const [, sal, iv, datos] = copia.trim().split('.');
  const llave = await crearLlave(contrasena, sal);
  const texto = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: de64(iv) }, await importar(llave, 'decrypt'), de64(datos));
  return { texto: new TextDecoder('utf-8', { ignoreBOM: true }).decode(texto), llave };
}
