# Buy Me a Coffee (Test Site)

A static demo of a "buy me a coffee" donation page with a custom amount picker. Payments are **simulated only** — no real payment processor is connected, nothing is charged.

## Run locally

Just open `index.html` in a browser, or serve it:

```bash
python -m http.server 8000
```

## Deploy to Vercel

1. Push this folder to a new GitHub repository under your account.
2. Go to [vercel.com/new](https://vercel.com/new) and import that repository.
3. No build settings are needed — it's a static site (Framework Preset: "Other"). Deploy.

## Files

- `index.html` — page markup
- `style.css` — styling (light/dark mode aware)
- `script.js` — amount selection, simulated checkout flow, supporters list (stored in browser localStorage)
