import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await params;
    
    // Get query parameters for filtering
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get("q") || undefined;
    const mediaType = searchParams.get("mediaType") || undefined; // TEXT, IMAGE, VIDEO, FILE, AUDIO
    const sender = searchParams.get("sender") || undefined;
    
    // Build where clause
    const whereClause: Prisma.MessageWhereInput = { chatRoomId: roomId };
    
    if (query) {
      whereClause.messageText = {
        contains: query,
      };
    }
    
    if (mediaType) {
      if (mediaType === "MEDIA") {
        whereClause.mediaType = {
          in: ["IMAGE", "VIDEO", "AUDIO"],
        };
      } else {
        whereClause.mediaType = mediaType;
      }
    }
    
    if (sender) {
      whereClause.senderName = sender;
    }
    
    // Fetch room
    const room = await prisma.chatRoom.findUnique({
      where: { id: roomId },
    });
    
    if (!room) {
      return NextResponse.json({ success: false, error: "Room not found" }, { status: 404 });
    }
    
    // Fetch messages
    const messages = await prisma.message.findMany({
      where: whereClause,
      orderBy: {
        id: "asc", // Keep insertion order
      },
    });
    
    // Get unique senders for filtering options in frontend
    const senders = await prisma.message.findMany({
      where: { chatRoomId: roomId },
      distinct: ["senderName"],
      select: { senderName: true },
    });
    
    const senderList = senders
      .map((s) => s.senderName)
      .filter((name) => name !== "System");

    return NextResponse.json({
      success: true,
      room,
      messages,
      senders: senderList,
    });
  } catch (error) {
    console.error("Error fetching room details:", error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to fetch room details" },
      { status: 500 }
    );
  }
}
