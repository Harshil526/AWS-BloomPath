"use strict";
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand } = require("@aws-sdk/lib-dynamodb");
const { randomUUID } = require("crypto");

const client = new DynamoDBClient({ region: process.env.REGION || "us-east-1" });
const docClient = DynamoDBDocumentClient.from(client);

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Content-Type": "application/json",
};

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 200, headers: CORS_HEADERS, body: "" };
  try {
    const claims = event.requestContext?.authorizer?.claims || {};
    const ngoId = claims.sub;
    if (!ngoId) return { statusCode: 401, headers: CORS_HEADERS, body: JSON.stringify({ error: "Unauthorized" }) };

    const body = JSON.parse(event.body || "{}");
    const { title, category, description, durationHours, skillScoreBoost, difficulty, language, contentUrl } = body;
    if (!title || !category) return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: "title and category required" }) };

    const module = {
      moduleId: randomUUID(),
      ngoId,
      title,
      category,
      description: description || null,
      durationHours: parseFloat(durationHours || 1),
      skillScoreBoost: parseInt(skillScoreBoost || 10),
      difficulty: difficulty || "beginner",
      language: language || "Hindi",
      contentUrl: contentUrl || null,
      isVerified: false,
      enrolledCount: 0,
      completionRate: 0,
      rating: 0,
      createdAt: new Date().toISOString(),
    };

    await docClient.send(new PutCommand({ TableName: process.env.NGO_TABLE, Item: { ...module, pk: `MODULE#${module.moduleId}` } }));

    return { statusCode: 201, headers: CORS_HEADERS, body: JSON.stringify({ message: "Training module created", module }) };
  } catch (err) {
    return { statusCode: 500, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
  }
};
