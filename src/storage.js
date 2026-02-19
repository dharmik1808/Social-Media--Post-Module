import { promises as fs } from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const POSTS_FILE = path.join(DATA_DIR, "posts.json");

/**
 * Ensure the data directory and posts.json file exist
 * Creates them if they don't exist yet
 */
async function ensureDataFile() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(POSTS_FILE);
  } catch {
    // File doesn't exist, create it with empty posts array
    const initial = { posts: [] };
    await fs.writeFile(POSTS_FILE, JSON.stringify(initial, null, 2), "utf8");
  }
}

/**
 * Load all posts from the JSON file
 * Handles both old format (array) and new format ({ posts: [] })
 */
export async function loadPosts() {
  await ensureDataFile();
  const raw = await fs.readFile(POSTS_FILE, "utf8");
  const parsed = JSON.parse(raw);
  
  // Support both formats for backwards compatibility
  if (Array.isArray(parsed)) {
    return parsed;
  }
  return parsed.posts ?? [];
}

export async function savePosts(posts) {
  await ensureDataFile();
  const payload = { posts };
  await fs.writeFile(POSTS_FILE, JSON.stringify(payload, null, 2), "utf8");
}
