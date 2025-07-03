// initMongo.js - Seeder para MongoDB Atlas (TuneSwap)
require('dotenv').config();
const { MongoClient } = require('mongodb');

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('Error: Debes definir MONGODB_URI en tu archivo .env');
    process.exit(1);
  }
  const client = new MongoClient(uri, { useUnifiedTopology: true });

  try {
    await client.connect();
    const db = client.db('tuneswap_analytics');

    // Insertar evento de ejemplo
    await db.collection('events').insertOne({
      event: 'conversion',
      userId: 'user_123...',
      sessionId: 'session_123...',
      timestamp: new Date(),
      conversion: {
        spotifyUrl: 'https://open.spotify.com/track/123',
        songTitle: 'Anti-Hero',
        artistName: 'Taylor Swift',
        spotifyType: 'track',
        appleMusicUrl: 'https://music.apple.com/track/456',
        sourceWebsite: 'twitter.com',
        success: true
      },
      country: 'PE',
      extensionVersion: '1.0.0'
    });

    // Insertar usuario de ejemplo
    await db.collection('users').insertOne({
      userId: 'user_123...',
      lastActivity: new Date(),
      totalEvents: 45,
      events: {
        conversion: 32,
        page_visit: 13
      },
      country: 'PE',
      extensionVersion: '1.0.0'
    });

    console.log('✅ Datos de ejemplo insertados en MongoDB Atlas.');
  } catch (err) {
    console.error('Error insertando datos:', err);
  } finally {
    await client.close();
  }
}

main();
