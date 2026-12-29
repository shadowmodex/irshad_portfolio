import { consoleProxy } from "./console-proxy.ts";
import { portfolio, portfolioHost } from "./portfolio.ts";

// Mount only the paths documented in PRODUCTION-OWNER-SETUP. Never forward browser
// headers, identities or query strings to the public catalogue.
export async function storeRoutes(
	req: Request,
	ref: string,
	desktop: ReadonlySet<string> = new Set(),
	send: (req: Request) => Promise<Response> = fetch,
) {
	const url = new URL(req.url);
	if (url.pathname.startsWith("/api/v1/")) return consoleProxy(req, ref, send);
	if (url.origin !== "https://" + portfolioHost)
		return new Response(null, { status: 404 });
	const read = async (path: string) => {
		if (
			!/^[a-z]{20}$/.test(ref) ||
			["envijpqtkuzermlqtihf", "sktylalassegqlepybtq"].includes(ref)
		)
			throw Error();
		const response = await send(
			new Request(
				"https://" + ref + ".supabase.co/functions/v1/shadow-api/v1/" + path,
				{
					redirect: "error",
					cache: "no-store",
					signal: AbortSignal.timeout(6000),
				},
			),
		);
		if (response.status === 404 || response.status === 410) return null;
		if (!response.ok) throw Error();
		return response.json();
	};
	try {
		return await portfolio(
			req,
			async (slug) => {
				const match = await read("resolve/" + slug);
				if (
					!match ||
					match.status !== "published" ||
					match.slug !== slug ||
					!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(match.appId)
				)
					return null;
				const item = await read("apps/" + match.appId);
				if (
					!item ||
					item.appId !== match.appId ||
					item.slug !== slug ||
					typeof item.title !== "string" ||
					!item.title.trim() ||
					!["app", "game", "preview", "extension"].includes(item.kind)
				)
					return null;
				return {
					slug,
					title: item.title,
					kind: item.kind === "extension" ? "extension" : "app",
					desktopUrl: item.desktopUrl,
					availability:
						item.kind === "preview" || !item.release
							? "preview"
							: item.availability,
				};
			},
			desktop,
		);
	} catch {
		return new Response(null, {
			status: 503,
			headers: { "cache-control": "no-store" },
		});
	}
}
