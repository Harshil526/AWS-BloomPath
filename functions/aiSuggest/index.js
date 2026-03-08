"use strict";
const { BedrockRuntimeClient, InvokeModelCommand } = require("@aws-sdk/client-bedrock-runtime");

const bedrockClient = new BedrockRuntimeClient({
  region: process.env.REGION || "us-east-1",
});

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Content-Type": "application/json",
};

const MODEL_ID = process.env.BEDROCK_MODEL_ID || "anthropic.claude-3-sonnet-20240229-v1:0";

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers: CORS_HEADERS, body: "" };
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const { prompt, context } = body;

    if (!prompt) {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: "prompt is required" }),
      };
    }

    const systemPrompt = `You are an AI assistant for BloomPath, a platform empowering rural women in India 
through livelihood opportunities, skill development, and community support. 
You help users with:
- Job recommendations based on their skills
- Guidance on SHG (Self-Help Group) activities and microjobs
- NGO training module suggestions
- Career counselling for women
- Information about government schemes

Always respond in a supportive, encouraging manner. Keep responses concise and actionable.
${context ? `\nContext: ${context}` : ""}`;

    const requestBody = {
      anthropic_version: "bedrock-2023-05-31",
      max_tokens: 1024,
      system: systemPrompt,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
    };

    const command = new InvokeModelCommand({
      modelId: MODEL_ID,
      contentType: "application/json",
      accept: "application/json",
      body: JSON.stringify(requestBody),
    });

    const response = await bedrockClient.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));

    const suggestion =
      responseBody.content?.[0]?.text || "Sorry, I could not generate a suggestion at this time.";

    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        suggestion,
        modelId: MODEL_ID,
        usage: responseBody.usage || null,
      }),
    };
  } catch (err) {
    console.error("AiSuggest error:", err);

    // Handle specific Bedrock errors
    if (err.name === "AccessDeniedException") {
      return {
        statusCode: 403,
        headers: CORS_HEADERS,
        body: JSON.stringify({
          error: "Bedrock model access denied. Ensure the model is enabled in us-east-1.",
        }),
      };
    }

    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: "AI suggestion failed", details: err.message }),
    };
  }
};
