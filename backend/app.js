import express from 'express';
import 'dotenv/config';
import router from './routes/index.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', router);

// Root route to serve the frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Diagnostic route
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', time: new Date().toISOString() });
});

// Test upload page
app.get('/test_upload.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'test_upload.html'));
});

app.listen(port, () => {
  console.log(`Multi-PDF Chatbot server listening at http://localhost:${port}`);
});