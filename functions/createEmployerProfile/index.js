"use strict";
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand } = require("@aws-sdk/lib-dynamodb");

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
    if (!userId) return { statusCode: 401, headers: CORS_HEADERS, body: JSON.stringify({ error: "Unauthorized" }) };

    const body = JSON.parse(event.body || "{}");
    const { employerType, ...fields } = body;

    if (!employerType || !["shg", "small_business"].includes(employerType)) {
      return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: "employerType must be 'shg' or 'small_business'" }) };
    }

    let profile;
    if (employerType === "shg") {
      const { shgName, registrationId, leaderDetails, workType, verificationDocUrl } = fields;
      if (!shgName || !registrationId) {
        return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: "shgName and registrationId required" }) };
      }
      profile = {
        userId,
        userType: "employer",
        employerType: "shg",
        shgName,
        registrationId,
        leaderDetails: leaderDetails || null,
        workType: workType || [],
        verificationDocUrl: verificationDocUrl || null,
        isVerified: false,
        verificationStatus: "pending",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    } else {
      const { businessName, gstOrBusinessId, workType, verificationProofUrl } = fields;
      if (!businessName) {
        return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: "businessName required" }) };
      }
      profile = {
        userId,
        userType: "employer",
        employerType: "small_business",
        businessName,
        gstOrBusinessId: gstOrBusinessId || null,
        workType: workType || [],
        verificationProofUrl: verificationProofUrl || null,
        isVerified: false,
        verificationStatus: "pending",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    await docClient.send(new PutCommand({ TableName: process.env.USERS_TABLE, Item: profile }));

    return { statusCode: 201, headers: CORS_HEADERS, body: JSON.stringify({ message: "Employer profile created", profile }) };
  } catch (err) {
    console.error("CreateEmployerProfile error:", err);
    return { statusCode: 500, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
  }
};
