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
    const userId = claims.sub;

    if (!userId) {
      return {
        statusCode: 401,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: "Unauthorized" }),
      };
    }

    const body = JSON.parse(event.body || "{}");
    const {
      organizationName,
      registrationNumber,
      focusArea,
      location,
      contactPerson,
      contactEmail,
      description,
      website,
    } = body;

    if (!organizationName || !registrationNumber || !contactEmail) {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({
          error: "organizationName, registrationNumber, and contactEmail are required",
        }),
      };
    }

    const ngo = {
      ngoId: randomUUID(),
      userId,
      organizationName,
      registrationNumber,
      focusArea: focusArea || null,
      location: location || null,
      contactPerson: contactPerson || null,
      contactEmail,
      description: description || null,
      website: website || null,
      isVerified: false,
      modulesPublished: 0,
      totalLearners: 0,
      createdAt: new Date().toISOString(),
    };

    await docClient.send(
      new PutCommand({
        TableName: process.env.NGO_TABLE,
        Item: ngo,
        ConditionExpression: "attribute_not_exists(ngoId)",
      })
    );

    return {
      statusCode: 201,
      headers: CORS_HEADERS,
      body: JSON.stringify({ message: "NGO registered successfully. Pending verification.", ngo }),
    };
  } catch (err) {
    console.error("CreateNGO error:", err);
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: "Failed to register NGO", details: err.message }),
    };
  }
};
