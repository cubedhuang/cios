import { sections, type Completions, type CompletionsResult } from './completions';

const CACHE_PREFIX = 'https://cache.cubedhuang.com/';

type Cached<T> = { data: T; lastUpdated: number };

function isComplete(data: CompletionsResult): data is CompletionsResult & { completions: Completions } {
	return 'completions' in data && sections.every((section) => Object.hasOwn(data.completions, section));
}

async function putCache(cacheKey: string, data: unknown) {
	const response = new Response(JSON.stringify(data), {
		headers: {
			'Content-Type': 'application/json',
			'Cache-Control': 's-maxage=900',
		},
	});
	await caches.default.put(cacheKey, response);
}

export async function makeCachedRequest(
	env: Env,
	ctx: ExecutionContext<unknown>,
	key: string,
	fetchData: () => Promise<CompletionsResult>,
) {
	const cache = caches.default;
	const cacheKey = `${CACHE_PREFIX}${key}`;
	const cached = await cache.match(cacheKey);
	if (cached) {
		const data = (await cached.json()) as CompletionsResult;
		if (isComplete(data)) {
			return data;
		}
	}

	const kv = env.CIOS_CACHE;
	const kvCached = (await kv.get(key, 'json')) as Cached<CompletionsResult> | null;
	const kvCachedGood = kvCached ? isComplete(kvCached.data) : false;

	const fifteenMinutes = 15 * 60 * 1000;
	const isStale = !kvCached || Date.now() - kvCached.lastUpdated > fifteenMinutes;

	if (!isStale && kvCachedGood) {
		ctx.waitUntil(putCache(cacheKey, kvCached.data));
		return kvCached.data;
	}

	let fetchedData: CompletionsResult;
	const refresh = fetchData().then(async (data) => {
		fetchedData = data;
		const writes: Promise<unknown>[] = [putCache(cacheKey, data)];
		if (isComplete(data)) {
			writes.push(
				kv.put(
					key,
					JSON.stringify({
						data,
						lastUpdated: Date.now(),
					} satisfies Cached<CompletionsResult>),
				),
			);
		}
		await Promise.all(writes);
	});

	if (kvCached && kvCachedGood) {
		ctx.waitUntil(refresh);
		return kvCached.data;
	}

	await refresh;
	return fetchedData!;
}
