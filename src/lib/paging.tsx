// Infinite scroll for every list: the API sends at most 20 items per request, and the next 20 are
// requested automatically when the reader nears the end of the list. No "next" buttons.
import { useCallback, useEffect, useRef, useState } from 'react'

export const PAGE_SIZE = 20
export type Page<T> = { items: T[]; next_offset: number | null; total?: number | null }
type PageMeta = { status_counts?: Record<string, number> | null } & Record<string, unknown>

/** Loads page 1 when `deps` change, then more() appends the next page. Stale responses are ignored. */
export function usePaged<T>(fetchPage: (offset: number) => Promise<Page<T> & PageMeta>, deps: unknown[]) {
  const [meta, setMeta] = useState<PageMeta>({})
  const [items, setItems] = useState<T[]>([]); const [next, setNext] = useState<number | null>(null); const [total, setTotal] = useState<number | null>(null)
  const [loading, setLoading] = useState(true); const [loadingMore, setLoadingMore] = useState(false); const [error, setError] = useState(''); const [tick, setTick] = useState(0)
  const generation = useRef(0); const busy = useRef(false); const fetcher = useRef(fetchPage); fetcher.current = fetchPage
  useEffect(() => {
    const mine = ++generation.current; setLoading(true); setError(''); busy.current = true
    fetcher.current(0).then(page => { if (mine !== generation.current) return; const { items: first, ...rest } = page; setMeta(rest); setItems(first); setNext(page.next_offset); setTotal(page.total ?? null) })
      .catch(caught => { if (mine === generation.current) { setItems([]); setNext(null); setError(caught instanceof Error && caught.message ? caught.message : 'Could not load this list.') } })
      .finally(() => { if (mine === generation.current) { setLoading(false); busy.current = false } })
  }, [...deps, tick]) // eslint-disable-line react-hooks/exhaustive-deps
  const more = useCallback(() => {
    if (next === null || busy.current) return
    const mine = generation.current; busy.current = true; setLoadingMore(true)
    fetcher.current(next).then(page => { if (mine !== generation.current) return; setItems(current => { const seen = new Set(current.map(item => (item as { id?: string }).id)); return [...current, ...page.items.filter(item => !seen.has((item as { id?: string }).id))] }); setNext(page.next_offset); if (page.total != null) setTotal(page.total) })
      .catch(() => undefined) // the sentinel stays; scrolling again retries
      .finally(() => { busy.current = false; setLoadingMore(false) })
  }, [next])
  return { items, setItems, total, setTotal, meta, hasMore: next !== null, loading, loadingMore, error, more, reload: () => setTick(value => value + 1) }
}

/** Put at the end of a list: when it comes within ~2 screens of view, the next page is fetched. */
export function AutoMore({ hasMore, loading, onMore, label = 'Loading more…' }: { hasMore: boolean; loading: boolean; onMore: () => void; label?: string }) {
  const node = useRef<HTMLDivElement>(null)
  const supported = typeof window !== 'undefined' && 'IntersectionObserver' in window
  useEffect(() => {
    if (!hasMore || loading || !supported || !node.current) return
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) onMore() }, { rootMargin: '900px 0px' })
    observer.observe(node.current); return () => observer.disconnect()
  }, [hasMore, onMore, supported, loading]) // re-armed after each page, so a short list keeps filling
  if (!hasMore) return null
  return <div ref={node} className="auto-more" aria-live="polite">{loading ? <span className="auto-more-status" role="status">{label}</span> : !supported && <button type="button" className="button button-outline button-small" onClick={onMore}>Show more</button>}</div>
}
