# Multi-PDF AI Chatbot (LangChain + Groq + FAISS)

A high-performance RAG (Retrieval-Augmented Generation) application that allows you to upload multiple PDF documents and chat with them using Large Language Models (LLMs).

## 🏗️ Architecture Overview

The system is built with a decoupled architecture that combines a fast Node.js backend with a local vector database and high-speed inference via Groq.

### 1. Frontend (The User Interface)
- **Technology**: Vanilla HTML5, CSS3 (Modern Glassmorphism design), and JavaScript.
- **Role**: Handles file selection, multi-PDF uploads via `FormData`, and provides a real-time chat interface. It communicates with the backend via RESTful API endpoints.

### 2. PDF Processing Pipeline (`services/ai/pdfProcessor.js`)
When you upload a PDF, the following happens:
- **Ingestion**: `PDFLoader` reads the raw content from the uploaded file.
- **Chunking**: `RecursiveCharacterTextSplitter` breaks the text into overlapping segments (default: 1000 characters with 200 character overlap). This ensures context is preserved across splits.
- **Embedding**: Each chunk is converted into a numerical vector using `HuggingFaceTransformersEmbeddings` (specifically the `all-MiniLM-L6-v2` model running locally).
- **Storage**: The vectors are stored in a **FAISS (Facebook AI Similarity Search)** index. This index is persisted to disk in the `faiss_index/` folder, allowing it to survive server restarts.

### 3. RAG Chat Logic (`services/ai/ragChain.js`)
When you ask a question, the system uses a dual-chain approach:
- **Contextualization**: The system looks at your chat history and your latest question. It uses the LLM to reformulate the question into a "standalone question" if it references previous context (e.g., "Tell me more about *it*").
- **Retrieval**: The standalone question is used to search the FAISS vector store for the most relevant document chunks.
- **Augmentation & Generation**: The retrieved chunks are injected into a system prompt. The LLM (**Llama 3.3 70B via Groq**) then generates a concise answer based *only* on the provided context.

### 4. Backend Server (`app.js` & `routes/index.js`)
- **Framework**: Express.js.
- **Static Assets**: Serves the frontend UI from the `public/` directory.
- **Middleware**: Uses `multer` for secure local file uploads and `dotenv` for environment variable management.

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or higher recommended)
- A Groq API Key (get it at [console.groq.com](https://console.groq.com/))

### Installation
1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure your environment:
   Create/update the `.env` file in the root directory:
   ```env
   GROQ_API_KEY=your_groq_key_here
   ```

### Running the App
```bash
npm start
```
The server will start at `http://localhost:3000`.

---

## 🛠️ Tech Stack
- **Runtime**: Node.js
- **Web Framework**: Express
- **AI Framework**: LangChain.js
- **LLM Provider**: Groq (Llama 3.3 70B)
- **Vector Database**: FAISS (via `@langchain/community`)
- **Embeddings**: HuggingFace Transformers (Local)
- **File Parsing**: `pdf-parse`

---

## 📂 Project Structure
- `app.js`: Main entry point and server configuration.
- `routes/index.js`: API endpoint definitions (/upload, /chat, /history).
- `services/ai/pdfProcessor.js`: Logic for PDF parsing and vector store management.
- `services/ai/ragChain.js`: The RAG chain configuration and LLM integration.
- `public/`: Frontend assets (index.html).
- `uploads/`: Temporary storage for uploaded PDFs.
- `faiss_index/`: Persistent storage for your document vectors.
