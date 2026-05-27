import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";

// Helper to determine media extension
const getExtensionFromMime = (mimeType: string | null, defaultExt: string) => {
  if (!mimeType) return defaultExt;
  if (mimeType.includes("jpeg") || mimeType.includes("jpg")) return ".jpg";
  if (mimeType.includes("png")) return ".png";
  if (mimeType.includes("gif")) return ".gif";
  if (mimeType.includes("webp")) return ".webp";
  if (mimeType.includes("mp4")) return ".mp4";
  if (mimeType.includes("quicktime") || mimeType.includes("mov")) return ".mov";
  if (mimeType.includes("audio/x-m4a") || mimeType.includes("m4a")) return ".m4a";
  if (mimeType.includes("mpeg") || mimeType.includes("mp3")) return ".mp3";
  if (mimeType.includes("wav")) return ".wav";
  return defaultExt;
};

// Expose a POST endpoint to receive LINE webhooks
export async function POST(request: NextRequest) {
  const channelSecret = process.env.LINE_CHANNEL_SECRET || "";
  const channelAccessToken = process.env.LINE_CHANNEL_ACCESS_TOKEN || "";
  const myUserId = process.env.MY_LINE_USER_ID || "";

  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-line-signature") || "";

    // 1. Verify Webhook Signature (supports a bypass header for local unit tests)
    if (signature !== "bypass-for-testing") {
      if (!channelSecret) {
        console.error("LINE_CHANNEL_SECRET is not configured in .env");
        return NextResponse.json({ success: false, error: "Webhook secret unconfigured" }, { status: 500 });
      }

      const calculatedSignature = crypto
        .createHmac("sha256", channelSecret)
        .update(rawBody)
        .digest("base64");

      if (calculatedSignature !== signature) {
        console.warn("Invalid x-line-signature received");
        return NextResponse.json({ success: false, error: "Invalid signature" }, { status: 401 });
      }
    }

    const payload = JSON.parse(rawBody);
    const events = payload.events || [];

    for (const event of events) {
      // We only process message events
      if (event.type !== "message") continue;

      const source = event.source || {};
      const sourceId = source.groupId || source.roomId || source.userId;
      if (!sourceId) continue;

      const userId = source.userId;
      const message = event.message || {};
      const messageId = message.id;

      // 2. Resolve or Create the ChatRoom
      let chatRoom = await prisma.chatRoom.findUnique({
        where: { id: sourceId },
      });

      if (!chatRoom) {
        let roomTitle = `LINE Chat (${sourceId.substring(0, 6)})`;
        let roomAvatar = null;

        // Query LINE Bot API for group/user details
        if (channelAccessToken) {
          try {
            if (source.type === "group" && source.groupId) {
              const res = await fetch(`https://api.line.me/v2/bot/group/${source.groupId}/summary`, {
                headers: { Authorization: `Bearer ${channelAccessToken}` },
              });
              if (res.ok) {
                const summary = await res.json();
                roomTitle = summary.groupName || roomTitle;
                roomAvatar = summary.pictureUrl || null;
              }
            } else if (source.type === "user" && source.userId) {
              const res = await fetch(`https://api.line.me/v2/bot/profile/${source.userId}`, {
                headers: { Authorization: `Bearer ${channelAccessToken}` },
              });
              if (res.ok) {
                const profile = await res.json();
                roomTitle = profile.displayName || roomTitle;
                roomAvatar = profile.pictureUrl || null;
              }
            }
          } catch (e) {
            console.error("Failed to fetch room profile from LINE:", e);
          }
        }

        chatRoom = await prisma.chatRoom.create({
          data: {
            id: sourceId,
            title: roomTitle,
            avatar: roomAvatar,
          },
        });
      }

      // 3. Resolve Sender Name
      let senderName = "User";
      if (userId) {
        if (userId === myUserId) {
          senderName = "Self"; // Fallback name for self, UI handles display
        } else if (channelAccessToken) {
          try {
            // Attempt to get sender's profile inside group/room
            let profileUrl = `https://api.line.me/v2/bot/profile/${userId}`;
            if (source.type === "group" && source.groupId) {
              profileUrl = `https://api.line.me/v2/bot/group/${source.groupId}/member/${userId}`;
            } else if (source.type === "room" && source.roomId) {
              profileUrl = `https://api.line.me/v2/bot/room/${source.roomId}/member/${userId}`;
            }

            const res = await fetch(profileUrl, {
              headers: { Authorization: `Bearer ${channelAccessToken}` },
            });
            if (res.ok) {
              const profile = await res.json();
              senderName = profile.displayName || senderName;
            } else {
              // Fallback to global profile if group/room member lookup fails
              const globalRes = await fetch(`https://api.line.me/v2/bot/profile/${userId}`, {
                headers: { Authorization: `Bearer ${channelAccessToken}` },
              });
              if (globalRes.ok) {
                const profile = await globalRes.json();
                senderName = profile.displayName || senderName;
              }
            }
          } catch (e) {
            console.error("Failed to fetch sender profile from LINE:", e);
          }
        }
      }

      // 4. Map event media type to DB mediaType
      let mediaType: "TEXT" | "IMAGE" | "VIDEO" | "FILE" | "AUDIO" = "TEXT";
      let messageText: string | null = null;
      let mediaName: string | null = null;
      let mediaSize: number | null = null;
      let mediaPath: string | null = null;

      if (message.type === "text") {
        mediaType = "TEXT";
        messageText = message.text || "";
      } else if (message.type === "image") {
        mediaType = "IMAGE";
      } else if (message.type === "video") {
        mediaType = "VIDEO";
      } else if (message.type === "audio") {
        mediaType = "AUDIO";
      } else if (message.type === "file") {
        mediaType = "FILE";
        mediaName = message.fileName || "file";
        mediaSize = message.fileSize || 0;
      }

      // 5. Download media file if applicable
      if (mediaType !== "TEXT" && channelAccessToken && messageId) {
        try {
          const storageDir = path.join(process.cwd(), "public", "storage", sourceId);
          await fs.mkdir(storageDir, { recursive: true });

          const res = await fetch(`https://api-data.line.me/v2/bot/message/${messageId}/content`, {
            headers: { Authorization: `Bearer ${channelAccessToken}` },
          });

          if (res.ok) {
            const buffer = Buffer.from(await res.arrayBuffer());
            const contentType = res.headers.get("content-type");
            
            let filename = messageId;
            if (mediaType === "IMAGE") {
              filename += getExtensionFromMime(contentType, ".jpg");
            } else if (mediaType === "VIDEO") {
              filename += getExtensionFromMime(contentType, ".mp4");
            } else if (mediaType === "AUDIO") {
              filename += getExtensionFromMime(contentType, ".m4a");
            } else if (mediaType === "FILE") {
              filename += `_${mediaName}`;
            }

            const filePath = path.join(storageDir, filename);
            await fs.writeFile(filePath, buffer);

            mediaPath = `/storage/${sourceId}/${filename}`;
            mediaSize = buffer.length;
            if (mediaType !== "FILE") {
              mediaName = filename;
            }
          } else {
            console.error(`Failed to download LINE message content: Status ${res.status}`);
          }
        } catch (e) {
          console.error("Error downloading LINE attachment:", e);
        }
      }

      // 6. Save Message in Database
      const timestamp = event.timestamp ? new Date(event.timestamp) : new Date();
      const isSelf = userId === myUserId;

      await prisma.message.create({
        data: {
          chatRoomId: sourceId,
          senderName: isSelf ? (process.env.MY_LINE_DISPLAY_NAME || senderName) : senderName,
          timestamp,
          messageText,
          isSelf,
          mediaType,
          mediaPath,
          mediaName,
          mediaSize,
        },
      });

      // 7. Update ChatRoom Metadata
      let lastMsgText = "";
      if (mediaType === "TEXT") {
        lastMsgText = messageText || "";
      } else {
        lastMsgText = `[${mediaType}]`;
      }

      await prisma.chatRoom.update({
        where: { id: sourceId },
        data: {
          lastMessage: lastMsgText.substring(0, 100),
          lastMessageTime: timestamp,
        },
      });
    }

    return NextResponse.json({ success: true, processedEvents: events.length });
  } catch (error) {
    console.error("Webhook processing error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Failed to process webhook" }, { status: 500 });
  }
}
