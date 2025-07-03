# TuneSwap Analytics Backend

🎵 Analytics API backend for TuneSwap Chrome extension.

## 🚀 Features

- **Real-time Analytics**: Collect and process extension usage data
- **RESTful API**: Clean endpoints for dashboard consumption
- **Privacy-focused**: Anonymized data collection
- **Scalable**: In-memory storage with MongoDB option
- **CORS Enabled**: Works with Chrome extensions
- **Rate Limited**: Prevents abuse

## 📡 API Endpoints

### Analytics Collection
```http
POST /analytics
Content-Type: application/json

{
  "event": "conversion",
  "userId": "user_123...",
  "timestamp": "2024-01-01T12:00:00.000Z",
  "conversion": {
    "spotifyUrl": "https://open.spotify.com/track/...",
    "songTitle": "Anti-Hero",
    "artistName": "Taylor Swift",
    "spotifyType": "track",
    "appleMusicUrl": "https://music.apple.com/search?term=...",
    "sourceWebsite": "twitter.com",
    "success": true
  },
  "country": "PE",
  "extensionVersion": "1.0.0"
}
```

### Dashboard Data
```http
GET /analytics/dashboard
```

### Health Check
```http
GET /health
```

## 🛠️ Setup

### Local Development
```bash
git clone https://github.com/your-username/tuneswap-backend.git
cd tuneswap-backend
npm install
cp .env.example .env
npm run dev
```

### Environment Variables
```bash
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/tuneswap
```

## 🚀 Deployment

### Vercel (Recommended)
```bash
npm install -g vercel
vercel
```

Made with ❤️ for TuneSwap