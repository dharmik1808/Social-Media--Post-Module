# Social Media Post Module

A minimal Node.js backend that simulates core post-management functionality for a social media platform. Built as a practical assignment demonstrating clean architecture, caching strategies, and cursor-based pagination.

## Getting Started

### Prerequisites

- Node.js 18+ and npm.

### Install

```bash
npm install
```

### Development server

```bash
npm run dev
```

Server runs on `http://localhost:3000` by default.

### Run (production)

```bash
npm start
```

## API Overview

- **POST** `/posts` – create a post
  - Body: `{ "content": "text", "mediaUrls": ["optional-url"] }`
- **GET** `/posts/:id` – get a single post
- **GET** `/feed?userIds=user-1,user-2&limit=10&cursor=<postId>` – cursor-based feed
- **POST** `/posts/:id/like` – like a post
- **POST** `/posts/:id/unlike` – unlike a post
- **POST** `/posts/:id/share` – increment share counter
- **POST** `/posts/:id/comments` – add a comment
  - Body: `{ "text": "comment text" }`
- **GET** `/posts/:id/engagement` – get likes/shares/comments counts (cached)

**Note:** User identity is currently mocked with a static `user-1` identifier. In a production system, this would be replaced with proper authentication middleware.

## Data Storage

Posts are stored in a JSON file at `data/posts.json`. The file is created automatically on first write. This approach works well for the assignment scope, but in production you'd want to use a proper database (PostgreSQL, MongoDB, etc.) for better concurrency handling and scalability.

## Quick Start Example

1. Start the server:
   ```bash
   npm run dev
   ```
   The server will start on `http://localhost:3000`

2. Create a post:
   ```bash
   curl -X POST http://localhost:3000/posts ^
     -H "Content-Type: application/json" ^
     -d "{ \"content\": \"Hello world\" }"
   ```
   Or using PowerShell:
   ```powershell
   Invoke-RestMethod -Uri http://localhost:3000/posts -Method POST -ContentType "application/json" -Body '{"content":"Hello world"}'
   ```

3. Use the returned `id` to interact with the post:
   - Get feed: `GET /feed?limit=10`
   - Like: `POST /posts/{id}/like`
   - Comment: `POST /posts/{id}/comments` with `{"text":"Nice post!"}`
   - Get engagement: `GET /posts/{id}/engagement`

## Design Notes

See `DESIGN.md` for architecture, caching, pagination, and concurrency considerations.

