"use strict";
const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const { randomUUID } = require("crypto");

const s3Client = new S3Client({ region: process.env.REGION || "us-east-1" });

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Content-Type": "application/json",
};

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "image/gif",
];

const UPLOAD_FOLDERS = {
  resume: "resumes",
  ngo_verification: "ngo-verification",
  shg_document: "shg-documents",
  work_proof: "work-proofs",
  avatar: "avatars",
  id_proof: "id-proofs",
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
    const { fileType, uploadType, fileName } = body;

    if (!fileType || !uploadType) {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: "fileType and uploadType are required" }),
      };
    }

    if (!ALLOWED_TYPES.includes(fileType)) {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: `File type not allowed. Allowed: ${ALLOWED_TYPES.join(", ")}` }),
      };
    }

    const folder = UPLOAD_FOLDERS[uploadType] || "misc";
    const extension = fileType.split("/")[1] || "bin";
    const key = `${folder}/${userId}/${randomUUID()}-${fileName || `upload.${extension}`}`;

    const command = new PutObjectCommand({
      Bucket: process.env.UPLOADS_BUCKET,
      Key: key,
      ContentType: fileType,
    });

    const signedUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 }); // 5 minutes

    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        uploadUrl: signedUrl,
        key,
        publicUrl: `https://${process.env.UPLOADS_BUCKET}.s3.${process.env.REGION}.amazonaws.com/${key}`,
      }),
    };
  } catch (err) {
    console.error("UploadUrl error:", err);
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: "Failed to generate upload URL", details: err.message }),
    };
  }
};