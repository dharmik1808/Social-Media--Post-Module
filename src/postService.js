import crypto from "crypto";
import { loadPosts, savePosts } from "./storage.js";
import {
  InMemoryCache,
  makeEngagementCacheKey,
  makeFeedCacheKey,
} from "./cache.js";

/**
 * Service layer for managing posts and engagement
 * Handles business logic, caching, and data persistence
 */
export class PostService {
  // Cache TTLs - keeping them short for now, might adjust based on usage
  feedTtlMs = 5000; // 5 seconds
  engagementTtlMs = 5000; // 5 seconds

  constructor(cache = new InMemoryCache()) {
    this.cache = cache;
  }

  async createPost(input) {
    const posts = await loadPosts();
    const now = new Date().toISOString();
    const id = this.generateId();
    const post = {
      id,
      userId: input.userId,
      content: input.content,
      mediaUrls: input.mediaUrls ?? [],
      createdAt: now,
      likes: 0,
      shares: 0,
      comments: [],
    };
    posts.push(post);
    this.sortPostsInPlace(posts);
    await savePosts(posts);
    this.invalidateCachesForPosts([post.id]);
    return post;
  }

  async getPost(postId) {
    const posts = await loadPosts();
    return posts.find((p) => p.id === postId) ?? null;
  }

  async getFeed(query) {
    const { userIds, limit, cursor } = query;
    
    // Check cache first
    const cacheKey = makeFeedCacheKey(userIds, limit, cursor);
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return cached;
    }

    // Load all posts and filter by userIds if provided
    const posts = await loadPosts();
    const filtered = posts.filter((p) => userIds.length === 0 || userIds.includes(p.userId));
    
    // Sort by createdAt desc, then by id for stable ordering
    this.sortPostsInPlace(filtered);

    // Cursor-based pagination: find the cursor post and start after it
    let startIndex = 0;
    if (cursor) {
      const cursorIndex = filtered.findIndex((p) => p.id === cursor);
      if (cursorIndex >= 0) {
        startIndex = cursorIndex + 1; // Start after the cursor post
      }
      // If cursor not found, start from beginning (could happen if post was deleted)
    }

    const items = filtered.slice(startIndex, startIndex + limit);
    // Only set nextCursor if we got a full page
    const nextCursor = items.length === limit ? (items[items.length - 1]?.id ?? null) : null;
    const page = { items, nextCursor };

    // Cache the result
    this.cache.set(cacheKey, page, this.feedTtlMs);
    return page;
  }

  async likePost(postId, userId) {
    const posts = await loadPosts();
    const post = posts.find((p) => p.id === postId);
    if (!post) return null;

    // Increment likes counter
    post.likes += 1;
    await savePosts(posts);
    
    // Invalidate cache since engagement changed
    this.invalidateCachesForPosts([postId]);
    return this.computeEngagementCounts(post);
  }

  async unlikePost(postId, userId) {
    const posts = await loadPosts();
    const post = posts.find((p) => p.id === postId);
    if (!post) return null;

    // Decrement likes, but don't go below 0
    post.likes = Math.max(0, post.likes - 1);
    await savePosts(posts);
    this.invalidateCachesForPosts([postId]);
    return this.computeEngagementCounts(post);
  }

  async sharePost(postId, userId) {
    const posts = await loadPosts();
    const post = posts.find((p) => p.id === postId);
    if (!post) return null;

    post.shares += 1;
    await savePosts(posts);
    this.invalidateCachesForPosts([postId]);
    return this.computeEngagementCounts(post);
  }

  async addComment(postId, userId, text) {
    const posts = await loadPosts();
    const post = posts.find((p) => p.id === postId);
    if (!post) return null;

    const now = new Date().toISOString();
    const comment = {
      id: this.generateId(),
      postId,
      userId,
      text,
      createdAt: now,
    };
    post.comments.push(comment);
    await savePosts(posts);
    this.invalidateCachesForPosts([postId]);
    return comment;
  }

  async getEngagementCounts(postId) {
    const cacheKey = makeEngagementCacheKey(postId);
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return cached;
    }
    const posts = await loadPosts();
    const post = posts.find((p) => p.id === postId);
    if (!post) return null;

    const counts = this.computeEngagementCounts(post);
    this.cache.set(cacheKey, counts, this.engagementTtlMs);
    return counts;
  }

  computeEngagementCounts(post) {
    return {
      postId: post.id,
      likes: post.likes,
      shares: post.shares,
      comments: post.comments.length,
    };
  }

  /**
   * Invalidate cache entries for specific posts
   * Also clears feed cache since posts changed (could optimize this later)
   */
  invalidateCachesForPosts(postIds) {
    for (const postId of postIds) {
      const key = makeEngagementCacheKey(postId);
      this.cache.delete(key);
    }
    // Clear all feed caches - simple but safe approach
    // TODO: Could be more granular and only invalidate affected feed queries
    this.cache.clear();
  }

  /**
   * Sort posts by createdAt (newest first), then by id for stable ordering
   * This ensures deterministic pagination even when timestamps are identical
   */
  sortPostsInPlace(posts) {
    posts.sort((a, b) => {
      if (a.createdAt === b.createdAt) {
        // Secondary sort by id for stability
        return a.id.localeCompare(b.id);
      }
      // Primary sort: newest first (descending)
      return a.createdAt < b.createdAt ? 1 : -1;
    });
  }

  /**
   * Generate a unique ID for posts/comments
   * Using crypto.randomBytes for better randomness than Math.random()
   */
  generateId() {
    return crypto.randomBytes(8).toString("hex");
  }
}
