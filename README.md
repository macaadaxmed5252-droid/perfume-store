# Udgoon: Fragrance & Perfume Marketplace

"Udgoon" is Somali for a beautiful scent. React storefront and admin area, Node.js (Express) API, MongoDB Atlas.

- `Backend/` Express 5, Mongoose 9, Zod. `src/shared/` holds the validation rules used by the API and the forms.
- `Frontend/` React, Vite, Tailwind CSS v4, Motion, Recharts. `worker/` is the small Cloudflare script that passes `/api` to the backend.

## Run on this PC

First time only:

1. In `Backend`: copy `.env.example` to `.env` and fill in `MONGODB_URI`, `JWT_SECRET` (the file shows how to make one), `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
2. In `Backend`: `npm install`, then `npm run seed`. It adds the first admin and 46 perfumes with photos. Running it again never overwrites your edits.

Every time, in `Backend`:

```
npm run build
npm start
```

Open http://localhost:4000. One server runs both the website and the API. Build again only after changing the website code. Ctrl+C stops it. Or double-click `Start Udgoon.cmd`, which does all of this.

Another port: `npm start 3000`, or set `PORT` in `Backend/.env` to keep it.

While editing code: `npm run dev` in `Backend` and `npm run dev` in `Frontend` (http://localhost:5173). This uses more memory because it watches every file.

## Sample customers

To see the store busy, run `npm run samples` in `Backend`. It adds 15 sample customers whose orders go through the real order code, so stock, transactions, invoices and charts all follow from them. The shared password and PIN are printed once.

Before opening the store, run `npm run samples:remove`. It deletes only those customers (`@sample.udgoon.test`) and their orders, and puts the stock back.

## Check

- `Backend`: `npm run typecheck` and `npm test`. Tests use the MongoDB installed on the PC with a throwaway folder, never Atlas.
- `Frontend`: `npm run build` (includes the typecheck).

## Deploy (free plans)

Backend on Render:

1. Put the project in a GitHub repository. In Render: New, Blueprint, choose the repository. It reads `render.yaml`.
2. Fill in `MONGODB_URI`, the three `CLOUDINARY` values, and `APP_ORIGINS` with the Cloudflare address, for example `https://udgoon.NAME.workers.dev`.
3. Copy the `PROXY_SECRET` that Render generated.

Frontend on Cloudflare:

1. Put the Render address in `BACKEND_URL` in `Frontend/wrangler.jsonc`.
2. In `Frontend`: `npx wrangler login`, `npm run deploy`, then `npx wrangler secret put PROXY_SECRET` and paste the value.

Render's free plan sleeps after 15 quiet minutes, so the first visit after that can take about a minute.

## Good to know

- Mobile money is a sandbox: no money moves, and numbers ending in `0000` are declined. A real gateway replaces `chargeSandbox` in `Backend/src/services/orders.ts`.
- An invoice appears once an order is paid: at once for mobile money, on delivery for cash. Its number is the order number with `INV` in place of `UDG`. The layout is `Frontend/src/lib/invoice.ts`, used for both the view and the PDF.
- Every chart is computed from orders in the database. In Sales Performance, Total Sales counts bottles and Total Revenue is order totals, both without cancelled orders.
- Photos are stored on Cloudinary (folder `udgoon`). MongoDB keeps only their ids.
- Login uses a signed JWT in an HttpOnly cookie: 8 hours for an admin, 7 days for a customer. Each token is tied to a session in the database, so signing out or disabling an account ends it at once.
- Phone, city and social links for the footer go in `CONTACT` in `Frontend/src/lib/brand.ts`. Empty ones stay hidden.
- There is no email service. An admin resets a forgotten password from Users and shares the temporary one.
- The store name is in `Frontend/src/lib/brand.ts` and `Frontend/index.html`; the logo is `Frontend/src/components/Logo.tsx`.
