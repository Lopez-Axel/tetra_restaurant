This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Despliegue en Vercel

El proyecto está listo para desplegarse como una app Next.js con pnpm. El navegador
sigue llamando a `/api/*` en el mismo origen y Next.js reenvía esas peticiones al
backend, así que no hace falta configurar CORS en el backend.

1. Importa el repositorio en Vercel. El preset **Next.js** y el comando de
   instalación con pnpm se detectan desde `vercel.json`.
2. Define la variable de entorno `BACKEND_URL` para Production y Preview:
   `http://prrestv-production.up.railway.app:8080`
   (sin barra final). Si el backend pasa a servirse por HTTPS en el puerto 443,
   cambia el valor a `https://prrestv-production.up.railway.app`).
3. Despliega.

`lib/config/backend.ts` resuelve la URL así: `BACKEND_URL` → host de Railway en
Vercel → `http://localhost:8080` en local. Por eso la variable es opcional, pero
se recomienda declararla para dejar el entorno explícito.

Nota: las conexiones SSE (`/orders/status-stream`, `/restaurantTable/status-stream`)
atraviesan el proxy de Vercel; si el plan o la configuración de la plataforma corta
respuestas largas, configura el backend para permitir el origen del frontend y usa
la URL del backend directamente en `NEXT_PUBLIC_API_BASE_URL`.

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
