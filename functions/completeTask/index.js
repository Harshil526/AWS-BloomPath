"use strict";
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, UpdateCommand } = require("@aws-sdk/lib-dynamodb");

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
    if (!claims.sub) return { statusCode: 401, headers: CORS_HEADERS, body: JSON.stringify({ error: "Unauthorized" }) };

    const { applicationId, piecesCompleted, proofUrl } = JSON.parse(event.body || "{}");
    if (!applicationId) return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: "applicationId required" }) };

    await docClient.send(new UpdateCommand({
      TableName: process.env.APPLICATIONS_TABLE,
      Key: { applicationId },
      UpdateExpression: "SET #s = :status, piecesCompleted = :pc, proofUrl = :proof, completedAt = :now",
      ExpressionAttributeNames: { "#s": "status" },
      ExpressionAttributeValues: { ":status": "submitted", ":pc": piecesCompleted || 0, ":proof": proofUrl || null, ":now": new Date().toISOString() },
    }));

    return { statusCode: 200, headers: CORS_HEADERS, body: JSON.stringify({ message: "Task marked complete" }) };
  } catch (err) {
    return { statusCode: 500, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
  }
};
