/** Pagination helpers shared by list endpoints. Page size is capped so a
 *  client cannot force unbounded result sets. */
export interface PageRequest {
  page: number; // 1-based
  pageSize: number;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface Paginated<T> {
  items: T[];
  pagination: PageMeta;
}

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;

export function normalizePageRequest(
  input?: Partial<PageRequest> | null,
): PageRequest & { offset: number; limit: number } {
  const page = Math.max(1, Math.floor(input?.page ?? 1) || 1);
  const rawSize = Math.floor(input?.pageSize ?? DEFAULT_PAGE_SIZE) || DEFAULT_PAGE_SIZE;
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, rawSize));
  return { page, pageSize, offset: (page - 1) * pageSize, limit: pageSize };
}

export function paginate<T>(
  items: T[],
  totalItems: number,
  request: PageRequest,
): Paginated<T> {
  return {
    items,
    pagination: {
      page: request.page,
      pageSize: request.pageSize,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / request.pageSize)),
    },
  };
}
