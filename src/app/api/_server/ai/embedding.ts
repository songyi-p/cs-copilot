import OpenAI from "openai";

const EMBEDDING_DIMENSIONS = 1536;
const DEFAULT_MODEL = "text-embedding-3-small";

class EmbeddingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmbeddingError";
  }
}

let client: OpenAI | undefined;

function getClient(): OpenAI {
  if (client) return client;

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new EmbeddingError("EMBEDDING_API_KEY 또는 OPENAI_API_KEY가 필요합니다.");
  }

  client = new OpenAI({
    apiKey,
    timeout: 30_000,
    maxRetries: 2,
  });
  return client;
}

export async function embedText(text: string): Promise<number[]> {
  const model = process.env.EMBEDDING_MODEL || DEFAULT_MODEL;
  const openai = getClient();

  const response = await openai.embeddings.create({
    model,
    input: text,
    dimensions: EMBEDDING_DIMENSIONS,
  });

  const embedding = response.data[0]?.embedding;
  if (!embedding || embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new EmbeddingError(
      `임베딩 차원이 예상과 다릅니다. model=${model} length=${embedding?.length ?? "undefined"}`,
    );
  }
  return embedding;
}

export function toVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}
