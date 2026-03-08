"use strict";
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand, GetCommand } = require("@aws-sdk/lib-dynamodb");

const client = new DynamoDBClient({ region: process.env.REGION || "us-east-1" });
const docClient = DynamoDBDocumentClient.from(client);

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Access-Control-Allow-Methods": "POST,PUT,OPTIONS",
  "Content-Type": "application/json",
};

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 200, headers: CORS_HEADERS, body: "" };
  try {
    const claims = event.requestContext?.authorizer?.claims || {};
    const userId = claims.sub;
    if (!userId) return { statusCode: 401, headers: CORS_HEADERS, body: JSON.stringify({ error: "Unauthorized" }) };

    const body = JSON.parse(event.body || "{}");

    // Get existing profile
    const existing = await docClient.send(new GetCommand({ TableName: process.env.USERS_TABLE, Key: { userId } }));
    const current = existing.Item || {};

    const updated = {
      ...current,
      userId,
      ...body,
      updatedAt: new Date().toISOString(),
    };

    await docClient.send(new PutCommand({ TableName: process.env.USERS_TABLE, Item: updated }));

    return { statusCode: 200, headers: CORS_HEADERS, body: JSON.stringify({ message: "Profile updated", profile: updated }) };
  } catch (err) {
    console.error("UpdateProfile error:", err);
    return { statusCode: 500, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
  }
};
