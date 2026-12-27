/**
 * TripMate – Local Development Server
 * Run locally with: npm start  (or npm run dev)
 */
require('dotenv').config();
const app = require('./src/app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🚀 TripMate server running at http://localhost:${PORT}`);
});
