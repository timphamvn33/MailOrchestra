# Gmail API Endpoints

## Base URL
`/api/gmail`

## Endpoints

### 1. Get Unread Emails
**GET** `/unread`

Retrieve unread emails with optional filtering and sorting.

Message details are fetched with at most five requests in parallel per backend
process. Results are cached in memory for up to 30 seconds, separately by user,
connected Gmail credential, filters, and page. Message actions invalidate that
user's cached pages in the handling process. Changes made directly in Gmail may
take up to 30 seconds to appear.

The cache is process-local: in multi-worker or multi-instance deployments, an
action on one process does not invalidate another process's cache, which can
remain stale until its 30-second expiry.

**Query Parameters:**
- `sort` (string, optional): Sort order - `"latest"` (newest first) or `"oldest"` (oldest first). Default: `"latest"`
- `start_date` (string, optional): Filter by start date in `YYYY-MM-DD` format (inclusive)
- `end_date` (string, optional): Filter by end date in `YYYY-MM-DD` format (inclusive)
- `page_token` (string, optional): Pagination token for fetching next page
- `inbox_only` (boolean, optional): Restrict results to the inbox, excluding archived messages. Default: `false`.

The web inbox sets `inbox_only=true` so archived messages do not reappear after reloading.

**Example:**
```
GET /api/gmail/unread?sort=latest&start_date=2024-01-01&end_date=2024-12-31
```

**Response:**
```json
{
  "messages": [
    {
      "id": "...",
      "sender": "...",
      "subject": "...",
      "date": "...",
      "snippet": "...",
      "body": "...",
      "starred": true
    }
  ],
  "next_page_token": "...",
  "total_count": 25
}
```

---

### 2. Mark Message as Read
**POST** `/messages/{message_id}/read`

Mark a single message as read.

**Parameters:**
- `message_id` (path, required): The Gmail message ID

**Response:**
```json
{
  "success": true,
  "message_id": "..."
}
```

---

### 3. Mark Message as Unread
**POST** `/messages/{message_id}/unread`

Mark a single message as unread.

**Parameters:**
- `message_id` (path, required): The Gmail message ID

**Response:**
```json
{
  "success": true,
  "message_id": "..."
}
```

---

### 4. Delete Message
**DELETE** `/messages/{message_id}`

Move a message to Gmail Trash. This does not permanently delete it.

**Parameters:**
- `message_id` (path, required): The Gmail message ID

**Response:**
```json
{
  "success": true,
  "message_id": "..."
}
```

---

### 5. Archive Message
**POST** `/messages/{message_id}/archive`

Archive a message (remove from inbox).

**Parameters:**
- `message_id` (path, required): The Gmail message ID

**Response:**
```json
{
  "success": true,
  "message_id": "..."
}
```

---

### 6. Star/Unstar Message
**POST** `/messages/{message_id}/star`

Star or unstar a message.

**Query Parameters:**
- `starred` (boolean, optional): `true` to star, `false` to unstar. Default: `true`

**Parameters:**
- `message_id` (path, required): The Gmail message ID

**Response:**
```json
{
  "success": true,
  "message_id": "...",
  "starred": true
}
```

---

### 7. Search Emails
**GET** `/search`

Search emails by query.

**Query Parameters:**
- `q` (string, required): Search query (e.g., `"subject:hello"`, `"from:user@example.com"`)
- `sort` (string, optional): Sort order - `"latest"` or `"oldest"`. Default: `"latest"`

**Examples:**
```
GET /api/gmail/search?q=subject:hello
GET /api/gmail/search?q=from:user@example.com&sort=oldest
```

**Response:**
```json
{
  "messages": [...],
  "total_count": 10
}
```

---

### 8. Filter by Sender
**GET** `/from/{sender}`

Filter emails from a specific sender.

**Parameters:**
- `sender` (path, required): The sender's email address

**Query Parameters:**
- `sort` (string, optional): Sort order - `"latest"` or `"oldest"`. Default: `"latest"`

**Example:**
```
GET /api/gmail/from/user@example.com?sort=latest
```

**Response:**
```json
{
  "messages": [...],
  "total_count": 5
}
```

---

## Sorting Options

- **Latest (newest first):** `sort=latest` - Shows most recent emails at the top
- **Oldest (oldest first):** `sort=oldest` - Shows oldest emails at the top

## Date Format

All dates should be in `YYYY-MM-DD` format:
- Example: `2024-01-15`

## Authentication

All endpoints require authentication. The user must be logged in and have connected their Gmail account.

## Error Responses

- **400 Bad Request:** Missing or invalid parameters
- **401 Unauthorized:** Gmail authorization expired; user needs to reconnect
- **502 Bad Gateway:** Gmail API error or connection issue

