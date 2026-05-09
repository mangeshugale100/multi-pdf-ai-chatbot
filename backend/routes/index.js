import express from "express";
import multer from "multer";
import path from "path";

import { askRAG } from "../services/ai/ragChain.js";
import { processPDFs } from "../services/ai/pdfProcessor.js";

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: (req, file, cb) => {
    // Only accept PDF files
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

router.post("/chat", async (req, res) => {
  const { message } = req.body;
  const response = await askRAG(message);
  res.status(200).json(response);
});

// Upload endpoint for PDF files - accepts any file field name
router.post("/upload", upload.any(), async (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  
  const file = req.files[0]; // Take the first file
  
  try {
    // Process the uploaded PDF
    await processPDFs([file]);
    
    res.status(200).json({ 
      message: 'File uploaded and processed successfully',
      filename: file.filename,
      originalname: file.originalname,
      size: file.size,
      path: file.path,
      fieldname: file.fieldname
    });
  } catch (error) {
    console.error('Error processing PDF:', error);
    res.status(500).json({ 
      error: 'Error processing PDF file',
      details: error.message 
    });
  }
});

export default router;