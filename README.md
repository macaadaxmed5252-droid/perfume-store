<div align="center">

<img src="docs/logo.svg" alt="Udgoon logo" width="88" />

# Udgoon

**Perfume, chosen by feeling.**

A complete perfume store: a storefront, secure checkout and an admin dashboard.<br />
*"Udgoon" is Somali for a beautiful scent.*

![React](https://img.shields.io/badge/React_19-4a1d5c?style=for-the-badge&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-4a1d5c?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_4-4a1d5c?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-c9a46a?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-c9a46a?style=for-the-badge&logo=mongodb&logoColor=white)
![Tests](https://img.shields.io/badge/API_tests-113-c9a46a?style=for-the-badge)

[Screenshots](#screenshots) · [Features](#features) · [Built with](#built-with) · [Getting started](#getting-started) · [Deployment](#deployment)

<img src="docs/screenshots/home.webp" alt="Udgoon home page" width="100%" />

</div>

## Screenshots

### Shop and product page

| Women | Product |
| :---: | :---: |
| <img src="docs/screenshots/shop.webp" alt="Women's perfumes" width="100%" /> | <img src="docs/screenshots/product.webp" alt="Product page with sizes and scent notes" width="100%" /> |

| Men | Oud |
| :---: | :---: |
| <img src="docs/screenshots/men.webp" alt="Men's perfumes" width="100%" /> | <img src="docs/screenshots/oud.webp" alt="Oud perfumes" width="100%" /> |

### Admin

| Dashboard | Products |
| :---: | :---: |
| <img src="docs/screenshots/admin.webp" alt="Admin dashboard with sales charts" width="100%" /> | <img src="docs/screenshots/admin-products.webp" alt="Product management" width="100%" /> |

### Mobile

| Home | Women | Product |
| :---: | :---: | :---: |
| <img src="docs/screenshots/m-home.webp" alt="Home on a phone" width="240" /> | <img src="docs/screenshots/m-shop.webp" alt="Women's perfumes on a phone" width="240" /> | <img src="docs/screenshots/m-product.webp" alt="Product on a phone" width="240" /> |

<sub>The admin pages show sample customers and orders, not real ones.</sub>

## Features

### For customers

- **Find a scent** by brand, name, note, scent family, strength or price. Accents do not matter: `hermes` finds *Hermès*.
- **Shop as a guest.** The bag is saved and joins the account after signing in.
- **Check out** with cash on delivery, mobile money or Mastercard (both sandbox), confirmed with a 4-digit PIN.
- **Follow every order**, cancel it before it is packed, and download a PDF invoice once it is paid.
- **Get notified** in the store at every step of an order, from confirmed to delivered.
- **Review** each perfume with stars once it has arrived.
- **Ask for help** or send a complaint about an order, and read the answer in the same place.
- **Keep** a wishlist, recently viewed perfumes and addresses.

### For the admin

- **Dashboard** with visitors, sales, orders, customers, brands, cities and payment methods, all computed from real orders.
- **Products** with photos, sizes, prices, stock and low-stock warnings.
- **Orders** that move step by step from placed to delivered.
- **New orders** on top with the minutes since they came in, and a "Too late" mark after 60 minutes without an answer.
- **Help requests**: answer customers, mark requests as solved, and see on the menu what is waiting.
- **Customers, reviews, brands and categories**, plus an activity log of admin changes.

### Security

- Passwords and PINs are hashed with scrypt, and repeated wrong attempts lock the account for 15 minutes.
- Login is a signed JWT in an HttpOnly cookie, tied to a session that can be ended at once.
- Admin and customer accounts are fully separate, and the API enforces it.
- The browser forms and the API share the same Zod validation rules.
- Requests from other sites are refused, and requests are rate limited.

## Built with

| Part | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router, TanStack Query, Motion, Recharts, jsPDF |
| **Backend** | Node.js, Express 5, TypeScript, Mongoose 9, Zod 4, jose |
| **Data** | MongoDB Atlas, with photos on Cloudinary |
| **Tests** | Vitest, against a throwaway MongoDB |
| **Hosting** | Cloudflare Workers (site) and Render (API), both on free plans |

### How it fits together

```mermaid
flowchart LR
    B([Browser]) --> C[Cloudflare Worker<br/>React site]
    C -- "/api" --> R[Render<br/>Express API]
    R --> M[(MongoDB Atlas)]
    R --> P[Cloudinary<br/>photos]
```

### Project structure

```text
perfume-store/
├── Backend/
│   ├── src/
│   │   ├── models/       Database models
│   │   ├── routes/       Store, account and admin API
│   │   ├── services/     Orders, payments, statistics, images
│   │   ├── shared/       Validation rules used by the API and the forms
│   │   └── seed/         Starting catalogue, photos and sample customers
│   └── tests/
├── Frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── lib/
│   │   └── pages/        Store, account and admin pages
│   └── worker/           Passes /api to the backend when online
├── render.yaml           Render setup
└── Start Udgoon.cmd      One-click start on Windows
```

## Getting started

### You need

- [Node.js](https://nodejs.org) 22 or newer
- A MongoDB database, for example a free [Atlas](https://www.mongodb.com/atlas) cluster
- Optional: a free [Cloudinary](https://cloudinary.com) account. Without it, photos are kept in MongoDB.

### 1. Download and install

```bash
git clone https://github.com/macaadaxmed5252-droid/perfume-store.git
cd perfume-store
npm --prefix Backend install
npm --prefix Frontend install
```

### 2. Add your settings

Copy `Backend/.env.example` to `Backend/.env` and fill in:

| Setting | What it is |
| :--- | :--- |
| `MONGODB_URI` | Your MongoDB connection string |
| `JWT_SECRET` | At least 32 random characters. The file shows how to make one. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The first admin account. The password needs 8 or more characters with a capital letter, a small letter, a number and a symbol. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Optional. Set all three or none. |

> [!WARNING]
> Never commit `Backend/.env`. It holds your passwords, and Git is already set to ignore it.

### 3. Fill the store and start it

```bash
cd Backend
npm run seed
npm run build
npm start
```

Open **http://localhost:4000**. The seed adds the admin account and 59 perfumes: 56 with photos, and 3 that stay hidden until you add a photo in the admin area. It is safe to run again: it never overwrites your edits.

> [!TIP]
> On Windows, after steps 1 and 2 and the first `npm run seed`, double-click **Start Udgoon.cmd**. It builds the site, starts the store and opens it.

### Commands

Run these in `Backend`:

| Command | What it does |
| :--- | :--- |
| `npm start` | Runs the store. `npm start 3000` uses another port. |
| `npm run dev` | Runs the API and restarts it when code changes |
| `npm run build` | Builds the website. Needed after changing the frontend. |
| `npm test` | Runs the API tests on a temporary database, never on Atlas |
| `npm run typecheck` | Checks the types |
| `npm run seed` | Adds the admin and any missing perfumes |
| `npm run samples` | Adds 15 sample customers with orders, to see the charts filled |
| `npm run samples:remove` | Removes those customers and puts their stock back |

To work on the website with live reload, run `npm run dev` in both `Backend` and `Frontend`, then open http://localhost:5173.

## Deployment

<details>
<summary><b>API on Render</b></summary>

<br />

1. In Render choose **New → Blueprint** and pick this repository. It reads `render.yaml`.
2. Fill in `MONGODB_URI`, the three `CLOUDINARY` values, and `APP_ORIGINS` with your Cloudflare address, for example `https://udgoon.NAME.workers.dev`.
3. Copy the `PROXY_SECRET` that Render generated. Cloudflare needs it.

The free plan sleeps after 15 quiet minutes, so the next visit can take about a minute.

</details>

<details>
<summary><b>Website on Cloudflare</b></summary>

<br />

1. Put the Render address in `BACKEND_URL` in `Frontend/wrangler.jsonc`.
2. In `Frontend`, run:

```bash
npx wrangler login
npm run deploy
npx wrangler secret put PROXY_SECRET
```

3. Paste the `PROXY_SECRET` from Render when asked.

</details>

<details>
<summary><b>Before opening the store</b></summary>

<br />

- Run `npm run samples:remove` if you added sample customers.
- Set your real prices and stock in the admin area.
- Add your phone, city and social links to `CONTACT` in `Frontend/src/lib/brand.ts`.
- Connect a real payment gateway in place of `chargeSandbox` and `chargeTestCard` in `Backend/src/services/orders.ts`.

</details>

## Good to know

- **Mobile money and Mastercard are a sandbox.** No money moves. Mobile numbers ending in `0000` are declined on purpose. For cards, use `5555 5555 5555 4444` with bank code `123456` (`5105 1051 0510 5100` is declined). Real cards are refused in the browser and never reach the API.
- **Visitors** are counted once a day per browser with a random id. No IP address is stored.
- **There is no email service.** An admin resets a forgotten password from *Users* and shares the temporary one.
- **To rename the store**, change `Frontend/src/lib/brand.ts`, `Frontend/index.html` and `Frontend/src/components/Logo.tsx`.

## Credits

The pictures of the house perfumes and the scenes were rendered for this project. Photos of the designer bottles come from [Unsplash](https://unsplash.com) and [Pexels](https://www.pexels.com), except:

- *Aventus*: [Alan Abdulkadir](https://www.flickr.com/photos/24326549@N04/35154608906), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), cropped
- *Le Male*: [Restrepodesign](https://commons.wikimedia.org/wiki/File:JP-Gaultier-Lemale-byRestrepo.png), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), cropped
- *Paradoxe*: [Jacek Halicki](https://commons.wikimedia.org/wiki/File:2023_Woda_perfumowana_Prada_Paradoxe_(1).jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), cropped

Some photos were retouched: backgrounds replaced, a tester sticker removed, and light and colour corrected.

Brand names belong to their owners. This project is not affiliated with them.

<div align="center">
<br />
<sub>Udgoon · Perfume, chosen by feeling</sub>
</div>
