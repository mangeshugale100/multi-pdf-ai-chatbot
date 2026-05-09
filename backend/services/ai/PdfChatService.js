import { ChatGroq } from "@langchain/groq";
import { MemorySaver } from "@langchain/core/memory";
import { ConversationChain } from "@langchain/core/chains";

const memory = new MemorySaver();


const model = new ChatGroq({
  apiKey: process.env.GROQ_API_KEY  ,
  model: "llama-3.3-70b-versatile",
  temperature: 0.7,
});

const chain = new ConversationChain({
  llm: model,
  memory: memory,
});

export async function askAI(message) {
  const response = await chain.call({ input: message });
  return response.text;
}