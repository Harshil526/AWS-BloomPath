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
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers: CORS_HEADERS, body: "" };
  }

  try {
    const { organizationType, status } = event.queryStringParameters || {};

    const params = {
      TableName: process.env.JOBS_TABLE,
    };

    if (organizationType || status) {
      const filterExpressions = [];
      const expressionAttributeValues = {};

      if (organizationType) {
        filterExpressions.push("organizationType = :orgType");
        expressionAttributeValues[":orgType"] = organizationType;
      }
      if (status) {
        filterExpressions.push("#s = :status");
        expressionAttributeValues[":status"] = status;
        params.ExpressionAttributeNames = { "#s": "status" };
      }

      params.FilterExpression = filterExpressions.join(" AND ");
      params.ExpressionAttributeValues = expressionAttributeValues;
    }

    const result = await docClient.send(new ScanCommand(params));

    const jobs = (result.Items || []).sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify({ jobs, count: jobs.length }),
    };
  } catch (err) {
    console.error("GetJobs error:", err);
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: "Failed to fetch jobs", details: err.message }),
    };
  }
};
