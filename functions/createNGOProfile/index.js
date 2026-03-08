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
    const userId = claims.sub;
    if (!userId) return { statusCode: 401, headers: CORS_HEADERS, body: JSON.stringify({ error: "Unauthorized" }) };

    const body = JSON.parse(event.body || "{}");
    const { ngoName, registrationNumber, trainingType, verificationDocUrl, contactPerson, location } = body;

    if (!ngoName || !registrationNumber) {
      return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: "ngoName and registrationNumber are required" }) };
    }

    const ngoProfile = {
      ngoId: randomUUID(),
      userId,
      ngoName,
      registrationNumber,
      trainingType: trainingType || [],
      verificationDocUrl: verificationDocUrl || null,
      contactPerson: contactPerson || null,
      location: location || null,
      isAdminVerified: false,
      canUploadModules: false,
      canAssignCounsellors: false,
      canViewLearnerProgress: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await docClient.send(new PutCommand({ TableName: process.env.NGO_TABLE, Item: ngoProfile }));

    // Also update user record
    const userRecord = { userId, userType: "ngo", ngoId: ngoProfile.ngoId, updatedAt: new Date().toISOString() };
    await docClient.send(new PutCommand({ TableName: process.env.USERS_TABLE, Item: userRecord }));

    return { statusCode: 201, headers: CORS_HEADERS, body: JSON.stringify({ message: "NGO profile created", ngoProfile }) };
  } catch (err) {
    console.error("CreateNGOProfile error:", err);
    return { statusCode: 500, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
  }
};
