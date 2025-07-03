// server.js - TuneSwap Analytics Backend
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { MongoClient } = require("mongodb");
require("dotenv").config();

const app = express();
app.set('trust proxy', 1); // Confía en el primer proxy (Vercel)
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(
  cors({
    origin: [
      "chrome-extension://*",
      "https://tuneswap.xyz",
      "https://analytics.tuneswap.xyz",
      "https://tuneswap.netlify.app",
    ],
  })
);
app.use(express.json({ limit: "10mb" }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: "Too many requests from this IP",
});
app.use("/analytics", limiter);

// Database connection para serverless
let db = null;
let client = null;
async function getDb() {
  if (db) return db;
  if (!client) {
    client = await MongoClient.connect(process.env.MONGODB_URI, { useUnifiedTopology: true });
  }
  db = client.db('tuneswap_analytics');
  return db;
}

// Analytics endpoints
app.post("/analytics", async (req, res) => {
  try {
    const eventData = req.body;

    // Validate required fields
    if (!eventData.event || !eventData.userId || !eventData.timestamp) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Add server timestamp
    eventData.serverTimestamp = new Date();

    // Store in database
    const db = await getDb();
    await db.collection("events").insertOne(eventData);

    // Update user analytics in real-time
    await updateUserAnalytics(eventData);

    res.status(200).json({ success: true });
  } catch (error) {
    console.error("Error storing analytics:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get dashboard data
app.get("/analytics/dashboard", async (req, res) => {
  try {
    const [
      totalUsers,
      totalConversions,
      dailyConversions,
      topSongs,
      topWebsites,
      successRate,
      realtimeActivity,
    ] = await Promise.all([
      getTotalUsers(),
      getTotalConversions(),
      getDailyConversions(),
      getTopSongs(),
      getTopWebsites(),
      getSuccessRate(),
      getRealtimeActivity(),
    ]);

    res.json({
      totalUsers,
      totalConversions,
      dailyConversions,
      successRate,
      topSongs,
      topWebsites,
      realtimeActivity,
    });
  } catch (error) {
    console.error("Error getting dashboard data:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get usage statistics for a date range
app.get("/analytics/usage", async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const db = await getDb();
    const usageData = await db
      .collection("events")
      .aggregate([
        {
          $match: {
            event: "conversion",
            timestamp: {
              $gte: new Date(startDate),
              $lte: new Date(endDate),
            },
          },
        },
        {
          $group: {
            _id: {
              date: {
                $dateToString: { format: "%Y-%m-%d", date: "$timestamp" },
              },
            },
            conversions: { $sum: 1 },
            uniqueUsers: { $addToSet: "$userId" },
          },
        },
        {
          $project: {
            date: "$_id.date",
            conversions: 1,
            uniqueUsers: { $size: "$uniqueUsers" },
          },
        },
        { $sort: { "_id.date": 1 } },
      ])
      .toArray();

    res.json(usageData);
  } catch (error) {
    console.error("Error getting usage data:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get geographic distribution
app.get("/analytics/geography", async (req, res) => {
  try {
    const db = await getDb();
    const geoData = await db
      .collection("events")
      .aggregate([
        {
          $match: { event: "conversion" },
        },
        {
          $group: {
            _id: "$country",
            conversions: { $sum: 1 },
            uniqueUsers: { $addToSet: "$userId" },
          },
        },
        {
          $project: {
            country: "$_id",
            conversions: 1,
            uniqueUsers: { $size: "$uniqueUsers" },
          },
        },
        { $sort: { conversions: -1 } },
      ])
      .toArray();

    res.json(geoData);
  } catch (error) {
    console.error("Error getting geography data:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Helper functions
async function updateUserAnalytics(eventData) {
  try {
    const db = await getDb();
    await db.collection("users").updateOne(
      { userId: eventData.userId },
      {
        $set: {
          lastActivity: eventData.timestamp,
          country: eventData.country,
          extensionVersion: eventData.extensionVersion,
        },
        $inc: {
          totalEvents: 1,
          [`events.${eventData.event}`]: 1,
        },
      },
      { upsert: true }
    );
  } catch (error) {
    console.error("Error updating user analytics:", error);
  }
}

async function getTotalUsers() {
  const db = await getDb();
  return await db.collection("users").countDocuments();
}

async function getTotalConversions() {
  const db = await getDb();
  return await db.collection("events").countDocuments({ event: "conversion" });
}

async function getDailyConversions() {
  const db = await getDb();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return await db.collection("events").countDocuments({
    event: "conversion",
    timestamp: { $gte: today },
  });
}

async function getTopSongs() {
  const db = await getDb();
  return await db
    .collection("events")
    .aggregate([
      {
        $match: {
          event: "conversion",
          "conversion.songTitle": { $exists: true, $ne: "" },
        },
      },
      {
        $group: {
          _id: {
            title: "$conversion.songTitle",
            artist: "$conversion.artistName",
          },
          conversions: { $sum: 1 },
        },
      },
      {
        $project: {
          title: "$_id.title",
          artist: "$_id.artist",
          conversions: 1,
        },
      },
      { $sort: { conversions: -1 } },
      { $limit: 10 },
    ])
    .toArray();
}

async function getTopWebsites() {
  const db = await getDb();
  return await db
    .collection("events")
    .aggregate([
      {
        $match: {
          event: "page_visit",
          "page.hostname": { $exists: true },
        },
      },
      {
        $group: {
          _id: {
            hostname: "$page.hostname",
            category: "$page.pageCategory",
          },
          conversions: { $sum: 1 },
        },
      },
      {
        $project: {
          hostname: "$_id.hostname",
          category: "$_id.category",
          conversions: 1,
        },
      },
      { $sort: { conversions: -1 } },
      { $limit: 10 },
    ])
    .toArray();
}

async function getSuccessRate() {
  const db = await getDb();
  const totalConversions = await db
    .collection("events")
    .countDocuments({ event: "conversion" });
  const successfulConversions = await db.collection("events").countDocuments({
    event: "conversion",
    "conversion.success": true,
  });

  return totalConversions > 0
    ? Math.round((successfulConversions / totalConversions) * 100 * 10) / 10
    : 0;
}

async function getRealtimeActivity() {
  const db = await getDb();
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

  return await db
    .collection("events")
    .find({
      event: "conversion",
      timestamp: { $gte: oneHourAgo },
    })
    .sort({ timestamp: -1 })
    .limit(10)
    .project({
      "conversion.songTitle": 1,
      "conversion.artistName": 1,
      "conversion.sourceWebsite": 1,
      timestamp: 1,
    })
    .toArray();
}

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error("Unhandled error:", error);
  res.status(500).json({ error: "Internal server error" });
});

// Start server
app.listen(PORT, () => {
  console.log(`TuneSwap Analytics Server running on port ${PORT}`);
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("SIGTERM received, shutting down gracefully");
  process.exit(0);
});

module.exports = app;
