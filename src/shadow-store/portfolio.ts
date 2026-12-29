import links from "./assetlinks.json" with { type: "json" };

export const portfolioHost = "irshadakhtar.site";
type Listing = {
	slug: string;
	title: string;
	kind: "app" | "extension";
	availability: string;
	desktopUrl?: string | null;
};
const pages = new Map([
	[
		"/shadow-store",
		[
			"Shadow Store",
			"Browse Android apps as a guest. Android asks you to confirm each installation. Public downloads are pending approval.",
		],
	],
	[
		"/support",
		[
			"Support",
			"Open Settings in Shadow Store and choose Help and support. You can also use the contact page below. Include the app name and Android version. Leave out passwords, sign-in codes and private screenshots.",
		],
	],
	[
		"/privacy",
		[
			"Privacy",
			"Browsing is available to guests. Google sign-in links your reviewer account to a Google identifier. Your ratings, reviews and public alias may appear on listings. Device alerts use a separate registration that you can turn off in Settings.",
		],
	],
	[
		"/delete-account",
		[
			"Delete account",
			"Sign in to Shadow Store with your reviewer account. Open your account settings, select Delete account and confirm. This removes your Store reviews and ratings. Your Google account is unchanged. Without access to the app, use the contact page below to request Shadow Store account deletion. Ownership must be verified. Never send a password or verification code.",
		],
	],
]);
const escapeHtml = (s: string) =>
	s
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");

// Resolve through the published catalogue and supply owner-approved desktop destinations.
export async function portfolio(
	req: Request,
	lookup: (slug: string) => Promise<Listing | null>,
	approvedDesktop: ReadonlySet<string>,
) {
	const url = new URL(req.url);
	const missing = () => new Response(null, { status: 404 });
	if (
		url.origin !== "https://" + portfolioHost ||
		!["GET", "HEAD"].includes(req.method)
	)
		return missing();
	const reply = (body: string, type: string) =>
		new Response(req.method === "HEAD" ? null : body, {
			headers: {
				"content-type": type,
				"x-content-type-options": "nosniff",
				"content-security-policy":
					"default-src 'none'; style-src 'self'; base-uri 'none'; frame-ancestors 'none'",
				"x-robots-tag": "noindex",
				"cache-control": "private, no-store",
				"referrer-policy": "no-referrer",
			},
		});
	if (url.pathname === "/.well-known/assetlinks.json")
		return reply(JSON.stringify(links), "application/json");
	let page = pages.get(url.pathname);
	let action = "";
	const slug = /^\/app\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(url.pathname)?.[1];
	if (slug && slug.length <= 80) {
		const item = await lookup(slug);
		if (!item || item.slug !== slug) return missing();
		const preview = slug === "cashtrail" || item.availability !== "available";
		if (item.kind === "extension") {
			page = [item.title, "Desktop extension"];
			const dest = item.desktopUrl;
			if (dest && dest.startsWith("https://") && approvedDesktop.has(dest))
				action =
					'<a href="' +
					escapeHtml(dest) +
					'" rel="noreferrer">Visit desktop site</a>';
		} else {
			page = [
				item.title,
				preview ? "Preview only" : "View this listing in Shadow Store.",
			];
			if (!preview)
				action =
					'<a href="https://' +
					portfolioHost +
					"/app/" +
					slug +
					'">Open in Shadow Store</a>';
		}
	}
	if (!page) return missing();
	const [title, copy] = page.map(escapeHtml);
	return reply(
		`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="stylesheet" href="/console/assets/store-pages.css"><main><a href="/">Irshad Akhtar</a><h1>${title}</h1><p>${copy}</p>${action}<p><a href="/contact">Contact Irshad</a></p><nav><a href="/shadow-store">Shadow Store</a> <a href="/support">Support</a> <a href="/privacy">Privacy</a> <a href="/delete-account">Delete account</a></nav></main></html>`,
		"text/html; charset=utf-8",
	);
}
