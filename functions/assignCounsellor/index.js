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
    if (!claims.sub) return { statusCode: 401, headers: CORS_HEADERS, body: JSON.stringify({ error: "Unauthorized" }) };

    const { counsellorName, counsellorEmail, moduleId, schedule, learnerId } = JSON.parse(event.body || "{}");
    if (!counsellorEmail || !moduleId) return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: "counsellorEmail and moduleId required" }) };

    const assignment = {
      assignmentId: randomUUID(),
      ngoId: claims.sub,
      counsellorName: counsellorName || null,
      counsellorEmail,
      moduleId,
      learnerId: learnerId || null,
      schedule: schedule || null,
      status: "active",
      createdAt: new Date().toISOString(),
    };

    await docClient.send(new PutCommand({
      TableName: process.env.NGO_TABLE,
      Item: { ...assignment, pk: `COUNSELLOR#${assignment.assignmentId}` },
    }));

    return { statusCode: 201, headers: CORS_HEADERS, body: JSON.stringify({ message: "Counsellor assigned", assignment }) };
  } catch (err) {
    return { statusCode: 500, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
  }
};
