"use strict";
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, UpdateCommand, GetCommand } = require("@aws-sdk/lib-dynamodb");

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
    const body = JSON.parse(event.body || "{}");
    const { action, userId, applicationId, isVerified, status } = body;

    if (action === "verifyUser" && userId) {
      await docClient.send(new UpdateCommand({
        TableName: process.env.USERS_TABLE,
        Key: { userId },
        UpdateExpression: "SET isVerified = :v, verificationStatus = :s, updatedAt = :t",
        ExpressionAttributeValues: {
          ":v": isVerified,
          ":s": isVerified ? "verified" : "rejected",
          ":t": new Date().toISOString(),
        },
      }));
      return { statusCode: 200, headers: CORS_HEADERS, body: JSON.stringify({ message: "User verification updated" }) };
    }

    if (action === "updateApplication" && applicationId) {
      await docClient.send(new UpdateCommand({
        TableName: process.env.APPLICATIONS_TABLE,
        Key: { applicationId },
        UpdateExpression: "SET #s = :s, updatedAt = :t",
        ExpressionAttributeNames: { "#s": "status" },
        ExpressionAttributeValues: {
          ":s": status,
          ":t": new Date().toISOString(),
        },
      }));
      return { statusCode: 200, headers: CORS_HEADERS, body: JSON.stringify({ message: "Application updated" }) };
    }

    return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: "Unknown action" }) };
  } catch (err) {
    console.error("AdminAction error:", err);
    return { statusCode: 500, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
  }
};