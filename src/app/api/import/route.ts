import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseLineChat, ParsedMessage } from "@/utils/lineParser";
import fs from "fs/promises";
import path from "path";

// Helpers to identify file types
const getExtension = (filename: string) => path.extname(filename).toLowerCase();
const isImage = (filename: string) => [".jpg", ".jpeg", ".png", ".gif", ".webp", ".heic"].includes(getExtension(filename));
const isVideo = (filename: string) => [".mp4", ".mov", ".avi", ".mkv", ".3gp", ".webm"].includes(getExtension(filename));
const isAudio = (filename: string) => [".m4a", ".mp3", ".wav", ".aac"].includes(getExtension(filename));

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const txtFile = formData.get("txtFile") as File | null;
    const mediaFiles = formData.getAll("mediaFiles") as File[];
    const selfName = (formData.get("selfName") as string) || "";

    if (!txtFile) {
      return NextResponse.json({ success: false, error: "Missing chat log text file" }, { status: 400 });
    }

    // 1. Read and parse the text file
    const txtContent = await txtFile.text();
    const parsedChat = parseLineChat(txtContent, selfName);
    const roomTitle = parsedChat.roomTitle;

    // 2. Create or find the ChatRoom
    let chatRoom = await prisma.chatRoom.findFirst({
      where: { title: roomTitle },
    });

    if (chatRoom) {
      // Clear old messages and re-import (clean slate)
      await prisma.message.deleteMany({
        where: { chatRoomId: chatRoom.id },
      });
      // Optionally clean up its old storage directory if desired
      const oldStorageDir = path.join(process.cwd(), "public", "storage", chatRoom.id);
      try {
        await fs.rm(oldStorageDir, { recursive: true, force: true });
      } catch (e) {
        console.warn("Could not delete old storage folder:", e);
      }
    } else {
      chatRoom = await prisma.chatRoom.create({
        data: { title: roomTitle },
      });
    }

    const roomId = chatRoom.id;
    const storageDir = path.join(process.cwd(), "public", "storage", roomId);
    await fs.mkdir(storageDir, { recursive: true });

    // 3. Save all uploaded media files to the public storage directory
    const savedFiles: { name: string; size: number; isImg: boolean; isVid: boolean; isAud: boolean }[] = [];
    for (const file of mediaFiles) {
      if (!file.name || file.size === 0) continue;
      
      const filePath = path.join(storageDir, file.name);
      const buffer = Buffer.from(await file.arrayBuffer());
      await fs.writeFile(filePath, buffer);
      
      savedFiles.push({
        name: file.name,
        size: file.size,
        isImg: isImage(file.name),
        isVid: isVideo(file.name),
        isAud: isAudio(file.name),
      });
    }

    // 4. Pair media files to messages
    // We will do a two-pass matching:
    // Pass 1: Match files by exact filename (for FILE) or timestamp-pattern in name (for IMAGE, VIDEO, AUDIO)
    const matchedFiles = new Set<string>();
    const pairedPaths = new Map<number, { path: string; name: string; size: number }>();

    const getTimestampMatch = (msg: ParsedMessage, category: "IMAGE" | "VIDEO" | "AUDIO") => {
      const date = msg.timestamp;
      const year = date.getFullYear().toString();
      const month = (date.getMonth() + 1).toString().padStart(2, '0');
      const day = date.getDate().toString().padStart(2, '0');
      const hour = date.getHours().toString().padStart(2, '0');
      const minute = date.getMinutes().toString().padStart(2, '0');

      const formatted1 = `${year}${month}${day}_${hour}${minute}`;
      const formatted2 = `${year}-${month}-${day}-${hour}-${minute}`;

      return savedFiles.find((f) => {
        if (matchedFiles.has(f.name)) return false;
        
        // Match appropriate file category
        if (category === "IMAGE" && !f.isImg) return false;
        if (category === "VIDEO" && !f.isVid) return false;
        if (category === "AUDIO" && !f.isAud) return false;

        const nameLower = f.name.toLowerCase();
        
        // Exact timestamp string match
        if (nameLower.includes(formatted1) || nameLower.includes(formatted2)) return true;

        // Loose component match
        return (
          nameLower.includes(year) &&
          nameLower.includes(month) &&
          nameLower.includes(day) &&
          nameLower.includes(hour) &&
          nameLower.includes(minute)
        );
      });
    };

    // First pass loop
    parsedChat.messages.forEach((msg, idx) => {
      if (msg.mediaType === "TEXT") return;

      if (msg.mediaType === "FILE" && msg.mediaName) {
        const found = savedFiles.find((f) => f.name.toLowerCase() === msg.mediaName!.toLowerCase());
        if (found) {
          matchedFiles.add(found.name);
          pairedPaths.set(idx, {
            path: `/storage/${roomId}/${found.name}`,
            name: found.name,
            size: found.size,
          });
        }
      } else if (msg.mediaType === "IMAGE" || msg.mediaType === "VIDEO" || msg.mediaType === "AUDIO") {
        const found = getTimestampMatch(msg, msg.mediaType);
        if (found) {
          matchedFiles.add(found.name);
          pairedPaths.set(idx, {
            path: `/storage/${roomId}/${found.name}`,
            name: found.name,
            size: found.size,
          });
        }
      }
    });

    // Pass 2: Sequential matching fallback for unmatched media
    const unmatchedImages = savedFiles.filter((f) => f.isImg && !matchedFiles.has(f.name));
    const unmatchedVideos = savedFiles.filter((f) => f.isVid && !matchedFiles.has(f.name));
    const unmatchedAudios = savedFiles.filter((f) => f.isAud && !matchedFiles.has(f.name));

    let imgIdx = 0;
    let vidIdx = 0;
    let audIdx = 0;

    parsedChat.messages.forEach((msg, idx) => {
      if (pairedPaths.has(idx)) return; // already paired in Pass 1

      if (msg.mediaType === "IMAGE" && imgIdx < unmatchedImages.length) {
        const found = unmatchedImages[imgIdx++];
        matchedFiles.add(found.name);
        pairedPaths.set(idx, {
          path: `/storage/${roomId}/${found.name}`,
          name: found.name,
          size: found.size,
        });
      } else if (msg.mediaType === "VIDEO" && vidIdx < unmatchedVideos.length) {
        const found = unmatchedVideos[vidIdx++];
        matchedFiles.add(found.name);
        pairedPaths.set(idx, {
          path: `/storage/${roomId}/${found.name}`,
          name: found.name,
          size: found.size,
        });
      } else if (msg.mediaType === "AUDIO" && audIdx < unmatchedAudios.length) {
        const found = unmatchedAudios[audIdx++];
        matchedFiles.add(found.name);
        pairedPaths.set(idx, {
          path: `/storage/${roomId}/${found.name}`,
          name: found.name,
          size: found.size,
        });
      }
    });

    // 5. Build database message insertion payloads
    const dbMessages = parsedChat.messages.map((msg, idx) => {
      const pairInfo = pairedPaths.get(idx);
      return {
        chatRoomId: roomId,
        senderName: msg.senderName,
        timestamp: msg.timestamp,
        messageText: msg.messageText,
        isSelf: msg.isSelf,
        mediaType: msg.mediaType,
        mediaPath: pairInfo ? pairInfo.path : null,
        mediaName: pairInfo ? pairInfo.name : msg.mediaName || null,
        mediaSize: pairInfo ? pairInfo.size : null,
      };
    });

    // Batch insert messages in SQLite (createMany is supported in Prisma 7)
    await prisma.message.createMany({
      data: dbMessages,
    });

    // 6. Update ChatRoom metadata (lastMessage, lastMessageTime)
    const lastMsg = parsedChat.messages[parsedChat.messages.length - 1];
    let lastMsgText = "";
    if (lastMsg) {
      if (lastMsg.mediaType === "TEXT") {
        lastMsgText = lastMsg.messageText || "";
      } else {
        lastMsgText = `[${lastMsg.mediaType}]`;
      }
    }

    await prisma.chatRoom.update({
      where: { id: roomId },
      data: {
        lastMessage: lastMsgText ? lastMsgText.substring(0, 100) : null,
        lastMessageTime: lastMsg ? lastMsg.timestamp : null,
      },
    });

    return NextResponse.json({
      success: true,
      roomId,
      roomTitle,
      messageCount: dbMessages.length,
      mediaFileCount: mediaFiles.length,
      pairedCount: pairedPaths.size,
    });
  } catch (error) {
    console.error("Import API Error:", error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to import chat" },
      { status: 500 }
    );
  }
}
export const maxDuration = 60; // Extend duration for large imports if supported
