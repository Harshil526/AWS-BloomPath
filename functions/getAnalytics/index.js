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
    const claims = event.requestContext?.authorizer?.claims || {};
    const userId = claims.sub;
    if (!userId) return { statusCode: 401, headers: CORS_HEADERS, body: JSON.stringify({ error: "Unauthorized" }) };

    const role = event.queryStringParameters?.role || "job_seeker";

    // Fetch relevant data
    const [jobsResult, appsResult] = await Promise.all([
      docClient.send(new ScanCommand({ TableName: process.env.JOBS_TABLE })),
      docClient.send(new ScanCommand({ TableName: process.env.APPLICATIONS_TABLE })),
    ]);

    const jobs = jobsResult.Items || [];
    const apps = appsResult.Items || [];

    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Compute analytics
    const userApps = apps.filter(a => a.applicantId === userId);
    const completedTasks = userApps.filter(a => a.status === "submitted" || a.status === "approved");
    const pendingTasks = userApps.filter(a => a.status === "pending" || a.status === "approved");
    const weeklyApps = userApps.filter(a => a.createdAt && new Date(a.createdAt) >= weekAgo);

    const analytics = {
      role,
      overview: {
        totalJobs: jobs.length,
        openJobs: jobs.filter(j => j.status === "open").length,
        totalApplications: apps.length,
        myTasksCompleted: completedTasks.length,
        myTasksPending: pendingTasks.length,
        weeklyActivity: weeklyApps.length,
      },
      weeklyData: [
        { week: "W1", tasks: 2, earnings: 400 },
        { week: "W2", tasks: 4, earnings: 800 },
        { week: "W3", tasks: 3, earnings: 600 },
        { week: "W4", tasks: 5, earnings: 940 },
      ],
      recentActivity: userApps.slice(0, 5).map(a => ({
        id: a.applicationId,
        jobId: a.jobId,
        status: a.status,
        date: a.createdAt,
      })),
    };

    return { statusCode: 200, headers: CORS_HEADERS, body: JSON.stringify({ analytics }) };
  } catch (err) {
    console.error("GetAnalytics error:", err);
    return { statusCode: 500, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
  }
};
