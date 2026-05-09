import { ChatGroq } from "@langchain/groq";
import { ChatPromptTemplate, MessagesPlaceholder } from "@langchain/core/prompts";
import { RunnableSequence, RunnablePassthrough } from "@langchain/core/runnables";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { getVectorStore } from "./pdfProcessor.js";
import { AIMessage, HumanMessage } from "@langchain/core/messages";
import fs from "fs/promises";
import path from "path";

const formatDocumentsAsString = (documents) => {
  return documents.map((doc) => doc.pageContent).join("\n\n");
};

const llm = new ChatGroq({
  model: "llama-3.3-70b-versatile",
  apiKey: process.env.GROQ_API_KEY,
  temperature: 0,
});

const HISTORY_FILE = "chat_history.json";

const loadHistory = async () => {
  try {
    const data = await fs.readFile(HISTORY_FILE, "utf-8");
    const json = JSON.parse(data);
    return json.map(m => m.type === "human" ? new HumanMessage(m.content) : new AIMessage(m.content));
  } catch (e) {
    return [];
  }
};

const saveHistory = async (messages) => {
  const data = messages.map(m => ({
    type: m._getType(), // 'human' or 'ai'
    content: m.content
  }));
  await fs.writeFile(HISTORY_FILE, JSON.stringify(data, null, 2));
};

// Simplified persistent history object
const chatHistory = {
  getMessages: async () => await loadHistory(),
  addMessage: async (message) => {
    const history = await loadHistory();
    history.push(message);
    await saveHistory(history);
  }
};

export const askRAG = async (question) => {
  const vectorStore = await getVectorStore();
  if (!vectorStore) {
    return "Please upload some PDF documents first so I can answer your questions based on them.";
  }

  const retriever = vectorStore.asRetriever();

  // 1. Contextualize Question Chain
  const contextualizeQSystemPrompt = `
    Given a chat history and the latest user question
    which might reference context in the chat history,
    formulate a standalone question which can be understood
    without the chat history. Do NOT answer the question,
    just reformulate it if needed and otherwise return it as is.`;

  const contextualizeQPrompt = ChatPromptTemplate.fromMessages([
    ["system", contextualizeQSystemPrompt],
    new MessagesPlaceholder("chat_history"),
    ["human", "{input}"],
  ]);

  const contextualizeChain = contextualizeQPrompt
    .pipe(llm)
    .pipe(new StringOutputParser());

  // 2. Answer Chain
  const systemPrompt = `
    You are an assistant for question-answering tasks.
    Use the following context to answer the question. If you don't know the answer, say that you
    don't know. Do not use any other information.

    Context: {context}`;

  const qaPrompt = ChatPromptTemplate.fromMessages([
    ["system", systemPrompt],
    new MessagesPlaceholder("chat_history"),
    ["human", "{input}"],
  ]);

  const ragChain = RunnableSequence.from([
    {
      context: async (input) => {
        const history = input.chat_history;
        const query = input.input;
        // If history exists, contextualize the question first
        const standaloneQ = history.length > 0
          ? await contextualizeChain.invoke({ chat_history: history, input: query })
          : query;
        const docs = await retriever.invoke(standaloneQ);
        return formatDocumentsAsString(docs);
      },
      input: (input) => input.input,
      chat_history: (input) => input.chat_history,
    },
    qaPrompt,
    llm,
    new StringOutputParser(),
  ]);

  const history = await chatHistory.getMessages();
  const answer = await ragChain.invoke({
    chat_history: history,
    input: question,
  });

  // Update history
  await chatHistory.addMessage(new HumanMessage(question));
  await chatHistory.addMessage(new AIMessage(answer));

  return {
    answer: answer,
    history: await chatHistory.getMessages()
  };
};

export const getChatHistory = async () => {
  return await chatHistory.getMessages();
};
