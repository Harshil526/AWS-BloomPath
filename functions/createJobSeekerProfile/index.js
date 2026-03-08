"use strict";
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand, GetCommand, UpdateCommand } = require("@aws-sdk/lib-dynamodb");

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
      return { statusCode: 401, headers: CORS_HEADERS, body: JSON.stringify({ error: "Unauthorized" }) };
    }

    const body = JSON.parse(event.body || "{}");
    const {
      name, age, location, education, skills, workPreferences,
      familyConstraints, emergencyContact, idProofUrl,
    } = body;

    if (!name || !location) {
      return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: "name and location are required" }) };
    }

    const profile = {
      userId,
      userType: "job_seeker",
      name,
      age: age || null,
      location,
      education: education || null,
      skills: skills || [],
      workPreferences: workPreferences || [],
      familyConstraints: familyConstraints || false,
      emergencyContact: emergencyContact || null,
      idProofUrl: idProofUrl || null,
      isVerified: false,
      verificationStatus: idProofUrl ? "pending" : "unsubmitted",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await docClient.send(new PutCommand({ TableName: process.env.USERS_TABLE, Item: profile }));

    return {
      statusCode: 201,
      headers: CORS_HEADERS,
      body: JSON.stringify({ message: "Job seeker profile created", profile }),
    };
  } catch (err) {
    console.error("CreateJobSeekerProfile error:", err);
    return { statusCode: 500, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
  }
};
