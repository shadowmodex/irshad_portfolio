// Server-side adapter for the portfolio's /api/v1/* route. Never expose server keys to the browser.
export async function consoleProxy(
	req: Request,
	projectRef: string,
	send: (request: Request) => Promise<Response> = fetch,
) {
	const src = new URL(req.url);
	if (
		src.origin !== "https://irshadakhtar.site" ||
		!/^\/api\/v1\/(?:owner\/|assets\/)/.test(src.pathname) ||
		/%(?:2f|5c|00)/i.test(src.pathname) ||
		!/^[a-z]{20}$/.test(projectRef) ||
		["envijpqtkuzermlqtihf", "sktylalassegqlepybtq"].includes(projectRef)
	)
		return new Response(null, { status: 404 });
	if (!["GET", "HEAD", "POST", "PATCH", "DELETE", "PUT"].includes(req.method))
		return new Response(null, { status: 405 });
	if (
		req.headers.has("authorization") ||
		(!["GET", "HEAD"].includes(req.method) &&
			req.headers.get("origin") !== src.origin)
	)
		return new Response(null, { status: 403 });
	const headers = new Headers();
	for (const name of [
		"content-type",
		"accept",
		"accept-language",
		"origin",
		"x-csrf-token",
		"idempotency-key",
		"if-match",
		"if-none-match",
	]) {
		const value = req.headers.get(name);
		if (value !== null) headers.set(name, value);
	}
	const owner = src.pathname.startsWith("/api/v1/owner/");
	const cookies = (req.headers.get("cookie") ?? "")
		.split(";")
		.map((v) => v.trim())
		.filter((v) => /^__Host-(?:shadow|flow)=[A-Za-z0-9_-]+$/.test(v));
	if (owner && cookies.length) headers.set("cookie", cookies.join("; "));
	const dest =
		"https://" +
		projectRef +
		".supabase.co/functions/v1/shadow-api" +
		src.pathname.slice(4) +
		src.search;
	try {
		const upstream = await send(
			new Request(dest, {
				method: req.method,
				headers,
				redirect: "manual",
				body: req.body ? await req.arrayBuffer() : null,
				signal: AbortSignal.timeout(20000),
			}),
		);
		const result = new Headers({
			"cache-control": "no-store",
			"referrer-policy": "no-referrer",
			"x-content-type-options": "nosniff",
		});
		for (const name of [
			"content-type",
			"content-disposition",
			"etag",
			"retry-after",
		]) {
			const value = upstream.headers.get(name);
			if (value !== null) result.set(name, value);
		}
		if (owner)
			for (const cookie of upstream.headers.getSetCookie()) {
				if (/^__Host-(?:shadow|flow)=/.test(cookie))
					result.append("set-cookie", cookie);
			}
		const location = upstream.headers.get("location");
		if (location) {
			const target = new URL(location);
			if (
				!owner ||
				target.origin !== src.origin ||
				target.pathname !== "/console"
			)
				throw Error();
			result.set("location", location);
		}
		return new Response(upstream.body, {
			status: upstream.status,
			headers: result,
		});
	} catch {
		return new Response(null, {
			status: 502,
			headers: { "cache-control": "no-store" },
		});
	}
}
