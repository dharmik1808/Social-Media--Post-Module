## Architecture

- **HTTP layer** (`server.js`): Express-based API exposing routes for posts, feed, and engagement.
- **Domain/service layer** (`postService.js`): Encapsulates business logic for post creation, feed retrieval, likes, comments, and shares.
- **Persistence layer** (`storage.js`): Simple JSON-file storage (`data/posts.json`) for all posts and embedded comments.
- **Cache abstraction** (`cache.js`): In-memory cache with a small TTL and key helpers for feeds and engagement counts.

Responsibilities are separated so that the HTTP layer stays thin and testable, and the service layer can be reused by other entry points if needed.

## Data Model

- `Post`
  - `id`: unique identifier (random hex)
  - `userId`: ID of author (mocked IDs like `user-1`)
  - `content`: text content
  - `mediaUrls`: array of media references (URLs or identifiers)
  - `createdAt`: ISO timestamp
  - `likes`: numeric like counter
  - `shares`: numeric share counter
  - `comments`: array of embedded `Comment`
- `Comment`
  - `id`, `postId`, `userId`, `text`, `createdAt`

Posts live in a single array in `posts.json`. This is acceptable for the assignment scale and still lets us demonstrate ordering, pagination, and engagement.

## Pagination Strategy

- **Ordering**: feed is sorted by `(createdAt desc, id asc)` to provide a stable and deterministic order, even when timestamps collide.
- **Cursor**: cursor is the `id` of the last post from the previous page.
- **Page selection**:
  - Filter posts to the requested `userIds` (if provided).
  - Sort them using the stable rule above.
  - If a cursor is provided, find its index and start from the next element.
  - Return `limit` items from `startIndex`.
  - `nextCursor` is the `id` of the last item in the current page (if we returned a full page), otherwise `null`.

This guarantees:

- No duplicates across pages (we always start strictly after the cursor item).
- No gaps due to ordering changes (ordering rules are stable).
- Deterministic traversal even when new posts are appended concurrently, since each page is defined relative to a specific sorted snapshot.

## Caching Strategy

### Abstraction

`CacheClient` defines a small interface:

- `get`, `set`, `delete`, `clear`.

`InMemoryCache` implements this interface with TTL support and is used as a Redis-like in-memory cache.

### What is Cached

- **Feed pages**: keyed by user IDs + limit + cursor.
- **Engagement counts**: likes, shares, and comment counts per post ID.

Both use a short TTL (default ~5 seconds) to balance freshness and performance.

### Invalidation / Refresh

- When a post or its engagement changes (like/unlike/share/comment), we:
  - Evict the engagement cache entry for that post.
  - Clear feed cache entries (simple but safe for this scale).
- On read:
  - For feeds and engagement counts, we compute from the JSON file if not cached and then store in cache.

For a real system, we would:

- Use more granular feed keys or tags.
- Potentially update cached pages in-place or employ write-behind/streaming approaches.

## Concurrency and Consistency

- **File storage**: reads/writes are done with `await` on each request. In a real multi-process environment, we would need file-level locks or move to a proper database.
- **Race conditions**: two concurrent writes could interleave and lose updates in a pure JSON-file approach; for this assignment we assume a single process and low contention.
- **Engagement counters**: updates are performed by loading the full array, mutating the specific post, then writing back. In a production setup, these would likely be atomic increments in a database or cache store.

The code is structured so that swapping the storage layer (to a DB) or cache layer (to Redis) would be straightforward.

## Scalability Considerations

- **Horizontal scaling**:
  - A shared file is not suitable across instances; one would use a database and an external cache (Redis/Memcached).
  - The cache abstraction already anticipates plugging in such an implementation.
- **Read-heavy paths**:
  - Feed and engagement endpoints benefit from caching.
  - TTLs keep memory usage bounded and reduce recomputation.
- **Data growth**:
  - With many posts, we would want pagination and filtering to happen at the storage layer (SQL queries or indexed searches) instead of loading all posts into memory.

## Assumptions

- User identity is mocked as a static ID (`user-1`), enough to demonstrate how posts and engagement relate to users.
- Comment nesting is not required; comments are stored as a flat list per post.
- Error handling is intentionally minimal but clear enough for this exercise.

