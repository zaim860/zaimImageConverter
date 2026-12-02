# Image Converter

Convert PNG / JPG / WebP images entirely in the browser (Canvas API). Nothing is uploaded, there is no backend, so hosting is free.

## Run locally
```bash
npm install
npm run dev     # http://localhost:3000
```

## Deploy for free (pick one)
**Vercel** – push to GitHub, import the repo at vercel.com, click Deploy. (Hobby plan is free.)
**Cloudflare Pages** – build command `npm run build`, output directory `out`.
**GitHub Pages** – `npm run build`, publish the `out/` folder. If hosted under `/repo-name`, add
`basePath: '/repo-name'` to `next.config.mjs`.

## Ideas to extend
AVIF output, HEIC input (heic2any), rotate/crop, strip metadata.
