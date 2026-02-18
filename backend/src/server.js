require('dotenv').config();

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const app = require("./app");

app.use(cors());
app.use(express.json({ limit: '10mb' }));
// Middleware to log each incoming API request
app.use((req, res, next) => {
  const now = new Date().toISOString();
  console.log(`[${now}] ${req.method} ${req.originalUrl}`);
  next();
});

app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

const mongoUri = process.env.MONGODB_URI || 'mongodb://admin:secret@mongo:27017/?authSource=admin';
mongoose
  .connect(mongoUri)
  .then(() => console.log('Connected to MongoDB'))
  .catch((err) => console.error('Cannot connect to mongodb', err));

const pageSchema = new mongoose.Schema(
  {
    id: String,
    name: String,
    dataUrl: String,
  },
  { _id: false }
);

const documentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    pages: { type: [pageSchema], default: [] },
  },
  { timestamps: true }
);

const Document = mongoose.model('Document', documentSchema);

app.get('/api/documents', async (req, res) => {
  try {
    const docs = await Document.find().sort({ updatedAt: -1 });
    res.json(docs);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to fetch documents' });
  }
});

app.post('/api/documents', async (req, res) => {
  try {
    const { name, pages } = req.body;
    const document = await Document.create({ name, pages });
    res.status(201).json(document);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to create document' });
  }
});

app.get('/api/documents/:id', async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }
    res.json(document);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to load document' });
  }
});

app.put('/api/documents/:id', async (req, res) => {
  try {
    const { name, pages } = req.body;
    const updated = await Document.findByIdAndUpdate(
      req.params.id,
      { name, pages },
      { new: true, runValidators: true }
    );
    if (!updated) {
      return res.status(404).json({ message: 'Document not found' });
    }
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to save document' });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Document API listening on http://localhost:${PORT}`);
});

module.exports = app;   // 👈 export app only