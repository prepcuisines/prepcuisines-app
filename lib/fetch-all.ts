// Supabase returns at most 1,000 rows per request, so page through until done.
// The query must have a stable order (end it with a unique column such as id).
export async function fetchAllRows<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>
): Promise<T[]> {
  const out: T[] = []
  const page = 1000
  for (let from = 0; ; from += page) {
    const { data, error } = await build(from, from + page - 1)
    if (error) throw new Error(error.message)
    out.push(...(data || []))
    if (!data || data.length < page) return out
  }
}
