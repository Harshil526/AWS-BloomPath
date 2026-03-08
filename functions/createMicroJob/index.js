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
    const organizationId = claims.sub;
    if (!organizationId) return { statusCode: 401, headers: CORS_HEADERS, body: JSON.stringify({ error: "Unauthorized" }) };

    const body = JSON.parse(event.body || "{}");
    const {
      title, description, category, ratePerPiece, shgMargin,
      minPieces, totalPiecesAvailable, requiredSkills,
      samplePhotoUrl, deadline,
    } = body;

    if (!title || !description || !ratePerPiece) {
      return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: "title, description, ratePerPiece required" }) };
    }

    const margin = parseFloat(shgMargin || 15) / 100;
    const workerRate = Math.round(parseFloat(ratePerPiece) * (1 - margin));

    const microJob = {
      jobId: randomUUID(),
      organizationId,
      organizationType: "shg",
      jobLabel: "Community Jobs",
      title,
      description,
      category: category || "General",
      ratePerPiece: parseFloat(ratePerPiece),
      shgMarginPercent: parseFloat(shgMargin || 15),
      workerRate,
      minPieces: parseInt(minPieces || 1),
      totalPiecesAvailable: parseInt(totalPiecesAvailable || 100),
      piecesAssigned: 0,
      piecesCompleted: 0,
      requiredSkills: requiredSkills || [],
      samplePhotoUrl: samplePhotoUrl || null,
      deadline: deadline || null,
      status: "open",
      createdAt: new Date().toISOString(),
    };

    await docClient.send(new PutCommand({ TableName: process.env.JOBS_TABLE, Item: microJob }));

    return { statusCode: 201, headers: CORS_HEADERS, body: JSON.stringify({ message: "MicroJob created", microJob }) };
  } catch (err) {
    console.error("CreateMicroJob error:", err);
    return { statusCode: 500, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
  }
};
