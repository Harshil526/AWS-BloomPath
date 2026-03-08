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
      groupName,
      registrationNumber,
      district,
      state,
      contactPerson,
      mobile,
      membersCount,
      specialization,
      description,
      bankAccount,
    } = body;

    if (!groupName || !registrationNumber || !district || !state) {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({
          error: "groupName, registrationNumber, district, and state are required",
        }),
      };
    }

    const shg = {
      shgId: randomUUID(),
      userId,
      groupName,
      registrationNumber,
      district,
      state,
      contactPerson: contactPerson || null,
      mobile: mobile || null,
      membersCount: membersCount ? parseInt(membersCount, 10) : 0,
      specialization: specialization || null,
      description: description || null,
      bankAccount: bankAccount || null,
      isVerified: false,
      rating: 0,
      createdAt: new Date().toISOString(),
    };

    await docClient.send(
      new PutCommand({
        TableName: process.env.SHG_TABLE,
        Item: shg,
        ConditionExpression: "attribute_not_exists(shgId)",
      })
    );

    return {
      statusCode: 201,
      headers: CORS_HEADERS,
      body: JSON.stringify({ message: "SHG registered successfully. Pending verification.", shg }),
    };
  } catch (err) {
    console.error("CreateSHG error:", err);
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: "Failed to register SHG", details: err.message }),
    };
  }
};
