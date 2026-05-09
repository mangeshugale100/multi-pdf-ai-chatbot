import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { HuggingFaceTransformersEmbeddings } from "@langchain/community/embeddings/huggingface_transformers";
import { FaissStore } from "@langchain/community/vectorstores/faiss";
import fs from "fs/promises";
import path from "path";

const VECTOR_STORE_PATH = "faiss_index";

// Local embeddings model
const embeddings = new HuggingFaceTransformersEmbeddings({
  modelName: "Xenova/all-MiniLM-L6-v2",
});

let vectorStore = null;

export const processPDFs = async (files) => {
  let allDocs = [];
  
  for (const file of files) {
    const loader = new PDFLoader(file.path);
    const docs = await loader.load();
    allDocs = allDocs.concat(docs);
    // Cleanup temporary file
    try {
      await fs.unlink(file.path);
    } catch (e) {
      console.error(`Failed to delete temp file: ${file.path}`, e);
    }
  }

  const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
  });

  const splitDocs = await textSplitter.splitDocuments(allDocs);

  // If vectorStore exists in memory, just add docs
  if (vectorStore) {
    await vectorStore.addDocuments(splitDocs);
  } else {
    // Try to load from disk, if fails create NEW
    try {
      // Check if folder and index files exist
      const stats = await fs.stat(VECTOR_STORE_PATH);
      if (stats.isDirectory()) {
         vectorStore = await FaissStore.load(VECTOR_STORE_PATH, embeddings);
         await vectorStore.addDocuments(splitDocs);
      } else {
         throw new Error("Vector Store path is not a directory");
      }
    } catch (e) {
      console.log("Creating new vector store...");
      vectorStore = await FaissStore.fromDocuments(splitDocs, embeddings);
    }
  }

  await vectorStore.save(VECTOR_STORE_PATH);
  return { success: true, count: splitDocs.length };
};

export const getVectorStore = async () => {
  if (!vectorStore) {
    try {
      vectorStore = await FaissStore.load(VECTOR_STORE_PATH, embeddings);
    } catch (e) {
      console.log("No vector store found yet. Upload PDFs first.");
      return null;
    }
  }
  return vectorStore;
};
