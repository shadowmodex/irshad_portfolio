import { storeRoutes } from "./store-routes.ts";
import { portfolioHost } from "./portfolio.ts";

// Return undefined for the existing site's router. Never trust forwarded host headers.
export async function shadowEntry(
	request: Request,
	ref: string,
	consoleHtml: string,
	send: (request: Request) => Promise<Response> = fetch,
): Promise<Response | undefined> {
	const url = new URL(request.url);
	if (url.origin !== "https://" + portfolioHost) return;
	const path = url.pathname;
	const consolePage = /^\/console(?:\/|$)/.test(path);
	const api = /^\/api\/v1\/(owner|assets)\//.test(path);
	if (
		!consolePage &&
		!api &&
		!/^\/(?:support|privacy|delete-account|shadow-store|\.well-known\/assetlinks\.json|app\/[^/]+)$/.test(
			path,
		)
	)
		return;
	if (consolePage) {
		if (path.startsWith("/console/assets/"))
			return new Response(null, { status: 404 });
		if (!["GET", "HEAD"].includes(request.method))
			return new Response(null, { status: 405 });
		if (
			!/^[a-z]{20}$/.test(ref) ||
			["envijpqtkuzermlqtihf", "sktylalassegqlepybtq"].includes(ref)
		)
			return new Response(null, {
				status: 503,
				headers: { "cache-control": "no-store" },
			});
		return new Response(request.method === "HEAD" ? null : consoleHtml, {
			headers: {
				"Content-Type": "text/html; charset=utf-8",
				"Cache-Control": "private, no-store",
				"Referrer-Policy": "no-referrer",
				"X-Robots-Tag": "noindex, nofollow",
				"Content-Security-Policy":
					"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",
			},
		});
	}
	return storeRoutes(request, ref, new Set(), send);
}
