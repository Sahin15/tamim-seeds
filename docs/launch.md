# Launch tamimseeds.com

## 1. Review the public catalog

The static site uses frontend/src/catalog.jsx, frontend/public/owner-tamim.jpg and local images in frontend/public/demo. The build renders the homepage, founder profile, seed catalog, six crop pages, crop guides, farmer support and contact page as HTML. The WhatsApp buttons open draft enquiries to +91 6294 478 219. The customer sends them manually. There is no database, sign-in, admin dashboard, cart, order processing or payment collection on this site.

The existing Netlify project publishes from main automatically. Use the setup instructions below only for a fresh installation.

Run these commands from the repository root to rebuild and preview.

```powershell
npm.cmd ci --prefix frontend
npm.cmd run build:static --prefix frontend
npm.cmd run preview --prefix frontend -- --outDir dist-static
```

Open the local URL printed by Vite. Check mobile layout, every crop photo, WhatsApp drafts and the telephone link. The ordinary dev and build commands still target the original full-stack app.

## 2. Publish the static folder

Sign in to [Netlify Drop](https://app.netlify.com/drop) on a Free team. Drag only **frontend/dist-static** into the upload area. Check the assigned netlify.app address before changing DNS. Keep the assigned hostname for the www record. Free usage is capped. Check [current limits](https://www.netlify.com/pricing/) and keep paid upgrades disabled.

For future updates, upload a rebuilt folder to the same project's Deploys page. Alternatively, after pushing these files to GitHub, import the repository in Netlify using the included netlify.toml. Choose one deployment method. The build needs no environment secrets.

## 3. Connect GoDaddy

Add tamimseeds.com and www.tamimseeds.com in Netlify Domain management. Choose tamimseeds.com as primary. Complete any ownership verification requested. Save the current DNS records before editing. If GoDaddy hosts DNS, open [GoDaddy Domains](https://dcc.godaddy.com/) and select tamimseeds.com → DNS → DNS Records. Otherwise edit records at the active nameserver provider.

| Type | Name | Value |
| --- | --- | --- |
| A | @ | 75.2.60.5 |
| CNAME | www | The assigned hostname ending in .netlify.app, without https or a path |

Use the [Netlify external DNS instructions](https://docs.netlify.com/manage/domains/configure-domains/configure-external-dns/) and prefer any site-specific values shown in its dashboard. Replace conflicting parking or website records only. Preserve mail records, TXT verification records and nameservers.

## 4. Verify and maintain

Wait for DNS verification and the HTTPS certificate. Check both HTTPS addresses on mobile data and Wi-Fi, confirm www redirects to the primary domain, then retest the enquiry links. For a bad release, republish the prior working deploy. If the domain connection fails, restore the saved website records. Keep paying GoDaddy for domain renewal.
