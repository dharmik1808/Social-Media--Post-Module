import express from "express";
import { PostService } from "./postService.js";

const app = express();
const port = process.env.PORT ?? 3000;

// Middleware for parsing JSON bodies
app.use(express.json());

const postService = new PostService();

// TODO: Replace with actual auth middleware when implementing real auth
function getMockUserId() {
  return "user-1";
}

app.post("/posts", async (req, res) => {
  try {
    const { content, mediaUrls } = req.body ?? {};
    if (!content || typeof content !== "string") {
      return res.status(400).json({ error: "content is required" });
    }
    const input = {
      userId: getMockUserId(),
      content,
      mediaUrls: Array.isArray(mediaUrls) ? mediaUrls : [],
    };
    const post = await postService.createPost(input);
    console.log(`Post created: ${post.id} by ${post.userId}`);
    res.status(201).json(post);
  } catch (err) {
    console.error("Error creating post:", err);
    res.status(500).json({ error: "failed to create post" });
  }
});

app.get("/posts/:id", async (req, res) => {
  try {
    const post = await postService.getPost(req.params.id);
    if (!post) {
      return res.status(404).json({ error: "post not found" });
    }
    res.json(post);
  } catch {
    res.status(500).json({ error: "failed to load post" });
  }
});

app.get("/feed", async (req, res) => {
  try {
    // Parse userIds from query string (comma-separated)
    const userIdsParam = req.query.userIds ?? "";
    const userIds = String(userIdsParam)
      .split(",")
      .map((x) => x.trim())
      .filter((x) => x.length > 0);
    
    // Limit between 1-50 to prevent abuse
    const limit = Math.min(
      50,
      Math.max(1, parseInt(req.query.limit ?? "10", 10) || 10),
    );
    const cursor = req.query.cursor ?? null;

    const page = await postService.getFeed({ userIds, limit, cursor });
    res.json(page);
  } catch (err) {
    console.error("Error loading feed:", err);
    res.status(500).json({ error: "failed to load feed" });
  }
});

app.post("/posts/:id/like", async (req, res) => {
  try {
    const counts = await postService.likePost(req.params.id, getMockUserId());
    if (!counts) return res.status(404).json({ error: "post not found" });
    res.json(counts);
  } catch {
    res.status(500).json({ error: "failed to like post" });
  }
});

app.post("/posts/:id/unlike", async (req, res) => {
  try {
    const counts = await postService.unlikePost(req.params.id, getMockUserId());
    if (!counts) return res.status(404).json({ error: "post not found" });
    res.json(counts);
  } catch {
    res.status(500).json({ error: "failed to unlike post" });
  }
});

app.post("/posts/:id/share", async (req, res) => {
  try {
    const counts = await postService.sharePost(req.params.id, getMockUserId());
    if (!counts) return res.status(404).json({ error: "post not found" });
    res.json(counts);
  } catch {
    res.status(500).json({ error: "failed to share post" });
  }
});

app.post("/posts/:id/comments", async (req, res) => {
  try {
    const { text } = req.body ?? {};
    if (!text || typeof text !== "string") {
      return res.status(400).json({ error: "text is required" });
    }
    const comment = await postService.addComment(
      req.params.id,
      getMockUserId(),
      text,
    );
    if (!comment) return res.status(404).json({ error: "post not found" });
    res.status(201).json(comment);
  } catch {
    res.status(500).json({ error: "failed to add comment" });
  }
});

app.get("/posts/:id/engagement", async (req, res) => {
  try {
    const counts = await postService.getEngagementCounts(req.params.id);
    if (!counts) return res.status(404).json({ error: "post not found" });
    res.json(counts);
  } catch {
    res.status(500).json({ error: "failed to load engagement" });
  }
});

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
