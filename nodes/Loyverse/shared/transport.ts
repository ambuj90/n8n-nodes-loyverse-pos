import type {
	IDataObject,
	JsonObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
} from 'n8n-workflow';
import { NodeApiError, sleep } from 'n8n-workflow';

export const LOYVERSE_BASE_URL = 'https://api.loyverse.com/v1.0';

/**
 * Page size the node asks for when paging through a list. Third-party copies of the
 * Loyverse spec list 250 as the maximum; if the API refuses it, the node drops to
 * FALLBACK_PAGE_SIZE (the documented default) and keeps going.
 */
export const PAGE_SIZE = 250;
export const FALLBACK_PAGE_SIZE = 50;

/** How many times a request is retried after HTTP 429 (Too Many Requests). */
export const MAX_RATE_LIMIT_RETRIES = 3;

type Context = IExecuteFunctions | ILoadOptionsFunctions;

interface HttpErrorLike {
	httpCode?: string | number;
	statusCode?: number;
	response?: { status?: number; headers?: Record<string, string | string[] | undefined> };
	cause?: HttpErrorLike;
	message?: string;
}

export function getStatusCode(error: unknown): number | undefined {
	const e = error as HttpErrorLike | undefined;
	if (!e) return undefined;
	const raw = e.httpCode ?? e.statusCode ?? e.response?.status ?? e.cause?.response?.status;
	const code = raw === undefined ? undefined : Number(raw);
	return Number.isFinite(code) ? code : undefined;
}

function getRetryAfterMs(error: unknown, attempt: number): number {
	const e = error as HttpErrorLike | undefined;
	const headers = e?.response?.headers ?? e?.cause?.response?.headers;
	const value = headers?.['retry-after'];
	const seconds = Number(Array.isArray(value) ? value[0] : value);
	if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds, 60) * 1000;
	return 1000 * 2 ** attempt; // 1s, 2s, 4s
}

export async function loyverseApiRequest(
	this: Context,
	method: IHttpRequestMethods,
	endpoint: string,
	qs: IDataObject = {},
	body: IDataObject | undefined = undefined,
): Promise<IDataObject> {
	const options: IHttpRequestOptions = {
		method,
		url: `${LOYVERSE_BASE_URL}${endpoint}`,
		qs: removeEmpty(qs),
		json: true,
	};

	if (body !== undefined) {
		options.body = body;
	}

	for (let attempt = 0; ; attempt++) {
		try {
			return (await this.helpers.httpRequestWithAuthentication.call(
				this,
				'loyverseApi',
				options,
			)) as IDataObject;
		} catch (error) {
			if (getStatusCode(error) === 429 && attempt < MAX_RATE_LIMIT_RETRIES) {
				await sleep(getRetryAfterMs(error, attempt));
				continue;
			}
			throw new NodeApiError(this.getNode(), error as JsonObject);
		}
	}
}

/**
 * Loyverse list endpoints return `{ <listKey>: [...], cursor?: string }`.
 * Follows the cursor until all records are read, or until `limit` records are collected.
 */
export async function loyverseApiRequestAllItems(
	this: Context,
	endpoint: string,
	listKey: string,
	qs: IDataObject = {},
	limit?: number,
	paginated = true,
): Promise<IDataObject[]> {
	const results: IDataObject[] = [];
	const query: IDataObject = { ...qs };
	let cursor: string | undefined;
	let pageSize = PAGE_SIZE;
	let isFirstPage = true;

	do {
		if (paginated) {
			const remaining = limit === undefined ? pageSize : limit - results.length;
			query.limit = Math.min(pageSize, Math.max(remaining, 1));
			if (cursor) {
				query.cursor = cursor;
			} else {
				delete query.cursor;
			}
		}

		let response: IDataObject;
		try {
			response = await loyverseApiRequest.call(this, 'GET', endpoint, query);
		} catch (error) {
			// If the API refuses our page size, retry the first page once with the default size.
			const refusedPageSize =
				paginated &&
				isFirstPage &&
				getStatusCode(error) === 400 &&
				(query.limit as number) > FALLBACK_PAGE_SIZE;
			if (!refusedPageSize) throw new NodeApiError(this.getNode(), error as JsonObject);
			pageSize = FALLBACK_PAGE_SIZE;
			query.limit = Math.min(pageSize, limit === undefined ? pageSize : limit);
			response = await loyverseApiRequest.call(this, 'GET', endpoint, query);
		}
		isFirstPage = false;

		const page = (response[listKey] as IDataObject[] | undefined) ?? [];
		results.push(...page);

		cursor = paginated ? (response.cursor as string | undefined) || undefined : undefined;
	} while (cursor && (limit === undefined || results.length < limit));

	return limit === undefined ? results : results.slice(0, limit);
}

/** Drops undefined, null and empty-string values so they are not sent as query params. */
export function removeEmpty(obj: IDataObject): IDataObject {
	const out: IDataObject = {};
	for (const [key, value] of Object.entries(obj)) {
		if (value === undefined || value === null || value === '') continue;
		out[key] = value;
	}
	return out;
}

/** Accepts "a, b ,c" or an array and returns "a,b,c" (Loyverse expects comma-separated ids). */
export function toCommaList(value: unknown): string | undefined {
	if (value === undefined || value === null || value === '') return undefined;
	const parts = Array.isArray(value) ? value : String(value).split(',');
	const cleaned = parts.map((p) => String(p).trim()).filter((p) => p !== '');
	return cleaned.length ? cleaned.join(',') : undefined;
}
