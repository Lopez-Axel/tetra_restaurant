/**
 * URL base del backend Spring Boot.
 *
 * - En desarrollo local se usa el backend de siempre (`localhost:8080`).
 * - En Vercel se usa por defecto el backend desplegado en Railway.
 * - `BACKEND_URL` siempre tiene prioridad, así que puedes apuntar a otro
 *   entorno sin tocar código.
 *
 * El valor se normaliza sin barra final para poder concatenar rutas.
 */
const DEV_BACKEND_URL = "http://localhost:8080";
const VERCEL_BACKEND_URL = "http://prrestv-production.up.railway.app:8080";

export const BACKEND_URL = (
  process.env.BACKEND_URL ??
  (process.env.VERCEL ? VERCEL_BACKEND_URL : DEV_BACKEND_URL)
).replace(/\/+$/, "");
