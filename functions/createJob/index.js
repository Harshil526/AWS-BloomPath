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
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers: CORS_HEADERS, body: "" };
  }

  try {
    const claims = event.requestContext?.authorizer?.claims || {};
    const organizationId = claims.sub;

    if (!organizationId) {
      return {
        statusCode: 401,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: "Unauthorized" }),
      };
    }

    const body = JSON.parse(event.body || "{}");
    const { title, description, organizationType, requiredSkills, locationType, payPerUnit, pieceRate, deadline } = body;

    if (!title || !description || !organizationType) {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: "title, description, and organizationType are required" }),
      };
    }

    if (!["ngo", "shg"].includes(organizationType)) {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: "organizationType must be 'ngo' or 'shg'" }),
      };
    }

    const job = {
      jobId: randomUUID(),
      title,
      description,
      organizationId,
      organizationType,
      requiredSkills: requiredSkills || [],
      locationType: locationType || "remote",
      payPerUnit: payPerUnit || pieceRate || 0,
      deadline: deadline || null,
      status: "open",
      createdAt: new Date().toISOString(),
    };

    await docClient.send(
      new PutCommand({
        TableName: process.env.JOBS_TABLE,
        Item: job,
      })
    );

    return {
      statusCode: 201,
      headers: CORS_HEADERS,
      body: JSON.stringify({ message: "Job created successfully", job }),
    };
  } catch (err) {
    console.error("CreateJob error:", err);
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: "Failed to create job", details: err.message }),
    };
  }
};
