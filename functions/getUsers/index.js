"use strict";
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, ScanCommand } = require("@aws-sdk/lib-dynamodb");

const client = new DynamoDBClient({ region: process.env.REGION || "us-east-1" });
const docClient = DynamoDBDocumentClient.from(client);

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Access-Control-Allow-Methods": "GET,OPTIONS",
  "Content-Type": "application/json",
};

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 200, headers: CORS_HEADERS, body: "" };
  try {
    const [usersResult, jobsResult, appsResult] = await Promise.all([
      docClient.send(new ScanCommand({ TableName: process.env.USERS_TABLE })),
      docClient.send(new ScanCommand({ TableName: process.env.JOBS_TABLE })),
      docClient.send(new ScanCommand({ TableName: process.env.APPLICATIONS_TABLE })),
    ]);

    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        users: usersResult.Items || [],
        jobs: jobsResult.Items || [],
        applications: appsResult.Items || [],
        counts: {
          users: (usersResult.Items || []).length,
          jobs: (jobsResult.Items || []).length,
          applications: (appsResult.Items || []).length,
        }
      }),
    };
  } catch (err) {
    console.error("GetUsers error:", err);
    return { statusCode: 500, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
  }
};