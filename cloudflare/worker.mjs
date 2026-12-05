function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, x-demo-reset-secret",
    },
  });
}

function safeCompare(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function parseLineChat(text, selfName = "") {
  const lines = text.split(/\r?\n/);
  let roomTitle = "LINE Imported Chat";
  const messages = [];
  let currentDateStr = "";

  const titlePatterns = [
    /\[LINE\] Chat history with (.*)/i,
    /\[LINE\] Chat with (.*)/i,
    /LINE Chat History with (.*)/i,
    /Chat history with (.*)/i,
  ];
  const datePattern = /^(\d{4})[\/\-\.](\d{2})[\/\-\.](\d{2})(?:\([A-Za-z]+\))?/;
  const messagePattern = /^(\d{1,2}:\d{2})\t([^\t]+)\t(.*)$/;
  const systemPattern = /^(\d{1,2}:\d{2})\t([^\t]+)$/;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trimEnd();
    if (!line) continue;

    if (i < 5) {
      let matchedTitle = false;
      for (const pattern of titlePatterns) {
        const match = line.match(pattern);
        if (match) {
          roomTitle = match[1].trim();
          matchedTitle = true;
          break;
        }
      }
      if (matchedTitle) continue;
    }

    const dateMatch = line.match(datePattern);
    if (dateMatch) {
      currentDateStr = `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}`;
      continue;
    }

    const msgMatch = line.match(messagePattern);
    if (msgMatch) {
      if (!currentDateStr) {
        currentDateStr = new Date().toISOString().split("T")[0];
      }
      const timeStr = msgMatch[1].padStart(5, "0");
      const senderName = msgMatch[2].trim();
      const content = msgMatch[3];
      const timestamp = new Date(`${currentDateStr}T${timeStr}:00+07:00`).toISOString();
      const isSelf = selfName ? senderName === selfName : false;

      let mediaType = "TEXT";
      let mediaName = null;
      let messageText = content;

      if (content === "[Photo]" || content === "[รูปภาพ]") {
        mediaType = "IMAGE";
        messageText = null;
      } else if (content === "[Video]" || content === "[วิดีโอ]") {
        mediaType = "VIDEO";
        messageText = null;
      } else if (content === "[Audio]" || content === "[ไฟล์เสียง]") {
        mediaType = "AUDIO";
        messageText = null;
      } else {
        const fileMatch =
          content.match(/^\[File\] (.*)$/i) || content.match(/^\[ไฟล์\] (.*)$/i);
        if (fileMatch) {
          mediaType = "FILE";
          mediaName = fileMatch[1].trim();
          messageText = null;
        }
      }

      messages.push({
        senderName,
        timestamp,
        messageText,
        isSelf,
        mediaType,
        mediaName,
      });
      continue;
    }

    const sysMatch = line.match(systemPattern);
    if (sysMatch) {
      if (!currentDateStr) {
        currentDateStr = new Date().toISOString().split("T")[0];
      }
      const timeStr = sysMatch[1].padStart(5, "0");
      messages.push({
        senderName: "System",
        timestamp: new Date(`${currentDateStr}T${timeStr}:00+07:00`).toISOString(),
        messageText: sysMatch[2].trim(),
        isSelf: false,
        mediaType: "TEXT",
        mediaName: null,
      });
    }
  }

  return { roomTitle, messages };
}

async function seedDemoData(db) {
  await db.prepare("DELETE FROM Message").run();
  await db.prepare("DELETE FROM ChatRoom").run();

  const rooms = [
    {
      id: "room-it-infra-ops",
      title: "IT Infra Operations (Group)",
      avatar: null,
      lastMessage: "[FILE] morning-check-report.txt",
      lastMessageTime: "2026-12-05T09:15:00.000Z",
    },
    {
      id: "room-vsphere8-migration",
      title: "Core Migration · vSphere 8",
      avatar: null,
      lastMessage: "Veritas NetBackup pre-cutover snapshot verified ✓",
      lastMessageTime: "2026-12-04T17:40:00.000Z",
    },
    {
      id: "room-somkid-teamlead",
      title: "Nattapong · Team Lead",
      avatar: null,
      lastMessage: "อัปเดต Runbook บน Knowledge Hub เรียบร้อยแล้วครับ",
      lastMessageTime: "2026-12-03T16:20:00.000Z",
    },
  ];

  for (const r of rooms) {
    await db
      .prepare(
        "INSERT INTO ChatRoom (id, title, avatar, lastMessage, lastMessageTime) VALUES (?, ?, ?, ?, ?)"
      )
      .bind(r.id, r.title, r.avatar, r.lastMessage, r.lastMessageTime)
      .run();
  }

  const messages = [
    // Room 1: IT Infra Operations (Group)
    {
      chatRoomId: "room-it-infra-ops",
      senderName: "System",
      timestamp: "2026-12-05T08:00:00.000Z",
      messageText: "Somkid created the group album: Bangkok DC1 Maintenance",
      isSelf: 0,
      mediaType: "TEXT",
      mediaPath: null,
      mediaName: null,
      mediaSize: null,
    },
    {
      chatRoomId: "room-it-infra-ops",
      senderName: "Somkid",
      timestamp: "2026-12-05T08:12:00.000Z",
      messageText: "สวัสดีครับทุกคน เช้านี้ตรวจ Checkmk + InfraHealth รอบเช้าแล้ว 40+ ESXi hosts ปกติครับ",
      isSelf: 1,
      mediaType: "TEXT",
      mediaPath: null,
      mediaName: null,
      mediaSize: null,
    },
    {
      chatRoomId: "room-it-infra-ops",
      senderName: "Anan (Storage)",
      timestamp: "2026-12-05T08:18:00.000Z",
      messageText: "Pure SAN Controller CT0/CT1 latency อยู่ที่ 0.4ms ครับ เดี๋ยวส่งผัง Fibre Channel ล่าสุดให้ดู",
      isSelf: 0,
      mediaType: "TEXT",
      mediaPath: null,
      mediaName: null,
      mediaSize: null,
    },
    {
      chatRoomId: "room-it-infra-ops",
      senderName: "Anan (Storage)",
      timestamp: "2026-12-05T08:19:00.000Z",
      messageText: null,
      isSelf: 0,
      mediaType: "IMAGE",
      mediaPath: "/demo-media/dc-topology.svg",
      mediaName: "dc-topology.svg",
      mediaSize: 4820,
    },
    {
      chatRoomId: "room-it-infra-ops",
      senderName: "Kanya (DBA)",
      timestamp: "2026-12-05T08:35:00.000Z",
      messageText: "Oracle 19c RMAN archivelog backup รอบตี 2 ผ่านเรียบร้อย Data Guard sync lag 0s ค่ะ",
      isSelf: 0,
      mediaType: "TEXT",
      mediaPath: null,
      mediaName: null,
      mediaSize: null,
    },
    {
      chatRoomId: "room-it-infra-ops",
      senderName: "Somkid",
      timestamp: "2026-12-05T08:50:00.000Z",
      messageText: "อัปเดตสถานะ Rack A04 หลังตรวจหน้างานครับ อุณหภูมิและ PSU ปกติทั้งสองเฟส",
      isSelf: 1,
      mediaType: "TEXT",
      mediaPath: null,
      mediaName: null,
      mediaSize: null,
    },
    {
      chatRoomId: "room-it-infra-ops",
      senderName: "Somkid",
      timestamp: "2026-12-05T08:51:00.000Z",
      messageText: null,
      isSelf: 1,
      mediaType: "IMAGE",
      mediaPath: "/demo-media/rack-status.svg",
      mediaName: "rack-status.svg",
      mediaSize: 3910,
    },
    {
      chatRoomId: "room-it-infra-ops",
      senderName: "Preecha (Network)",
      timestamp: "2026-12-05T09:05:00.000Z",
      messageText: "Core Switch SW-CORE-01 uplink utilization < 28% ไม่มี CRC error ครับ",
      isSelf: 0,
      mediaType: "TEXT",
      mediaPath: null,
      mediaName: null,
      mediaSize: null,
    },
    {
      chatRoomId: "room-it-infra-ops",
      senderName: "Somkid",
      timestamp: "2026-12-05T09:15:00.000Z",
      messageText: null,
      isSelf: 1,
      mediaType: "FILE",
      mediaPath: "/demo-media/morning-check-report.txt",
      mediaName: "morning-check-report.txt",
      mediaSize: 1240,
    },

    // Room 2: Core Migration · vSphere 8
    {
      chatRoomId: "room-vsphere8-migration",
      senderName: "Somkid",
      timestamp: "2026-12-04T14:00:00.000Z",
      messageText: "ส่งตาราง Cutover Cluster-PROD-01 เป็น vSphere 8.0 U2 สำหรับคืนวันเสาร์นี้ครับ",
      isSelf: 1,
      mediaType: "TEXT",
      mediaPath: null,
      mediaName: null,
      mediaSize: null,
    },
    {
      chatRoomId: "room-vsphere8-migration",
      senderName: "Somkid",
      timestamp: "2026-12-04T14:01:00.000Z",
      messageText: null,
      isSelf: 1,
      mediaType: "IMAGE",
      mediaPath: "/demo-media/migration-timeline.svg",
      mediaName: "migration-timeline.svg",
      mediaSize: 4200,
    },
    {
      chatRoomId: "room-vsphere8-migration",
      senderName: "Nattapong",
      timestamp: "2026-12-04T15:10:00.000Z",
      messageText: "vMotion test ระหว่าง ESXI-PROD-01 ↔ ESXI-PROD-02 ใช้เวลาไม่ถึง 12 วินาที โอเคเลย",
      isSelf: 0,
      mediaType: "TEXT",
      mediaPath: null,
      mediaName: null,
      mediaSize: null,
    },
    {
      chatRoomId: "room-vsphere8-migration",
      senderName: "Kanya (DBA)",
      timestamp: "2026-12-04T16:30:00.000Z",
      messageText: "ยืนยันปิดแอปพลิเคชันฝั่ง Treasury Registry ก่อนทำ snapshot 01:00 น. นะคะ",
      isSelf: 0,
      mediaType: "TEXT",
      mediaPath: null,
      mediaName: null,
      mediaSize: null,
    },
    {
      chatRoomId: "room-vsphere8-migration",
      senderName: "Somkid",
      timestamp: "2026-12-04T17:40:00.000Z",
      messageText: "Veritas NetBackup pre-cutover snapshot verified ✓",
      isSelf: 1,
      mediaType: "TEXT",
      mediaPath: null,
      mediaName: null,
      mediaSize: null,
    },

    // Room 3: Nattapong · Team Lead
    {
      chatRoomId: "room-somkid-teamlead",
      senderName: "Nattapong",
      timestamp: "2026-12-03T10:15:00.000Z",
      messageText: "สมคิด เคส P2V เครื่อง Windows Server 2008 R2 ที่ทดสอบเมื่อวานบูตขึ้นปกติไหม?",
      isSelf: 0,
      mediaType: "TEXT",
      mediaPath: null,
      mediaName: null,
      mediaSize: null,
    },
    {
      chatRoomId: "room-somkid-teamlead",
      senderName: "Somkid",
      timestamp: "2026-12-03T10:22:00.000Z",
      messageText: "บูตขึ้นปกติครับพี่ แปลงด้วย Disk2vhd + StarWind V2V แล้วเช็กบริการ IIS กับฐานข้อมูลใช้งานได้ครบ",
      isSelf: 1,
      mediaType: "TEXT",
      mediaPath: null,
      mediaName: null,
      mediaSize: null,
    },
    {
      chatRoomId: "room-somkid-teamlead",
      senderName: "Nattapong",
      timestamp: "2026-12-03T14:05:00.000Z",
      messageText: "เยี่ยมเลย ฝากบันทึกขั้นตอนลง SysOps Knowledge Base เผื่อทีมเอาไว้ใช้อ้างอิงด้วยนะ",
      isSelf: 0,
      mediaType: "TEXT",
      mediaPath: null,
      mediaName: null,
      mediaSize: null,
    },
    {
      chatRoomId: "room-somkid-teamlead",
      senderName: "Somkid",
      timestamp: "2026-12-03T16:20:00.000Z",
      messageText: "อัปเดต Runbook บน Knowledge Hub เรียบร้อยแล้วครับ",
      isSelf: 1,
      mediaType: "TEXT",
      mediaPath: null,
      mediaName: null,
      mediaSize: null,
    },
  ];

  for (const m of messages) {
    await db
      .prepare(
        "INSERT INTO Message (chatRoomId, senderName, timestamp, messageText, isSelf, mediaType, mediaPath, mediaName, mediaSize) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(
        m.chatRoomId,
        m.senderName,
        m.timestamp,
        m.messageText,
        m.isSelf,
        m.mediaType,
        m.mediaPath,
        m.mediaName,
        m.mediaSize
      )
      .run();
  }

  return { rooms: rooms.length, messages: messages.length };
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization, x-demo-reset-secret",
        },
      });
    }

    const url = new URL(request.url);
    const pathname = url.pathname;

    try {
      if (request.method === "GET" && pathname === "/api/demo/status") {
        const roomsRes = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM ChatRoom").first();
        const msgsRes = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM Message").first();
        return jsonResponse({
          ok: true,
          demoMode: true,
          engine: "cloudflare-d1",
          rooms: roomsRes?.cnt ?? 0,
          messages: msgsRes?.cnt ?? 0,
        });
      }

      if (request.method === "POST" && pathname === "/api/demo/reset") {
        const authHeader = request.headers.get("authorization") || "";
        const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
        const provided = (request.headers.get("x-demo-reset-secret") || bearer).trim();
        if (!env.DEMO_RESET_SECRET || !safeCompare(provided, env.DEMO_RESET_SECRET)) {
          return jsonResponse({ success: false, error: "Unauthorized" }, 401);
        }
        const counts = await seedDemoData(env.DB);
        return jsonResponse({
          ok: true,
          resetAt: new Date().toISOString(),
          counts,
        });
      }

      if (request.method === "GET" && pathname === "/api/rooms") {
        const { results } = await env.DB.prepare(
          `SELECT r.*, (SELECT COUNT(*) FROM Message m WHERE m.chatRoomId = r.id) AS messageCount
           FROM ChatRoom r
           ORDER BY r.lastMessageTime DESC`
        ).all();

        const rooms = (results || []).map((r) => ({
          id: r.id,
          title: r.title,
          avatar: r.avatar,
          lastMessage: r.lastMessage,
          lastMessageTime: r.lastMessageTime,
          createdAt: r.createdAt,
          _count: { messages: Number(r.messageCount || 0) },
        }));

        return jsonResponse({ success: true, rooms });
      }

      const roomMatch = pathname.match(/^\/api\/rooms\/([^/]+)$/);
      if (request.method === "GET" && roomMatch) {
        const roomId = decodeURIComponent(roomMatch[1]);
        const q = url.searchParams.get("q")?.trim() || "";
        const mediaType = url.searchParams.get("mediaType")?.trim() || "";
        const sender = url.searchParams.get("sender")?.trim() || "";

        const room = await env.DB.prepare("SELECT * FROM ChatRoom WHERE id = ?")
          .bind(roomId)
          .first();
        if (!room) {
          return jsonResponse({ success: false, error: "Room not found" }, 404);
        }

        const conditions = ["chatRoomId = ?"];
        const bindings = [roomId];

        if (q) {
          conditions.push("LOWER(COALESCE(messageText, '')) LIKE LOWER(?)");
          bindings.push(`%${q}%`);
        }
        if (mediaType) {
          if (mediaType === "MEDIA") {
            conditions.push("mediaType IN ('IMAGE', 'VIDEO', 'AUDIO')");
          } else {
            conditions.push("mediaType = ?");
            bindings.push(mediaType);
          }
        }
        if (sender) {
          conditions.push("senderName = ?");
          bindings.push(sender);
        }

        const sql = `SELECT * FROM Message WHERE ${conditions.join(" AND ")} ORDER BY id ASC`;
        const { results: msgRows } = await env.DB.prepare(sql).bind(...bindings).all();

        const messages = (msgRows || []).map((m) => ({
          id: Number(m.id),
          chatRoomId: m.chatRoomId,
          senderName: m.senderName,
          timestamp: m.timestamp,
          messageText: m.messageText,
          isSelf: Boolean(m.isSelf),
          mediaType: m.mediaType,
          mediaPath: m.mediaPath,
          mediaName: m.mediaName,
          mediaSize: m.mediaSize !== null ? Number(m.mediaSize) : null,
        }));

        const { results: senderRows } = await env.DB.prepare(
          "SELECT DISTINCT senderName FROM Message WHERE chatRoomId = ? AND senderName != 'System'"
        )
          .bind(roomId)
          .all();

        const senders = (senderRows || []).map((s) => s.senderName);
        return jsonResponse({ success: true, room, messages, senders });
      }

      if (request.method === "POST" && pathname === "/api/import") {
        const formData = await request.formData();
        const txtFile = formData.get("txtFile");
        const selfName = String(formData.get("selfName") || "");

        if (!txtFile || typeof txtFile.text !== "function") {
          return jsonResponse(
            { success: false, error: "Missing chat log text file" },
            400
          );
        }

        const txtContent = await txtFile.text();
        const parsedChat = parseLineChat(txtContent, selfName);
        const limitedMessages = parsedChat.messages.slice(0, 500);
        const roomTitle = parsedChat.roomTitle;

        let existing = await env.DB.prepare("SELECT * FROM ChatRoom WHERE title = ?")
          .bind(roomTitle)
          .first();

        const roomId = existing ? existing.id : crypto.randomUUID();
        if (existing) {
          await env.DB.prepare("DELETE FROM Message WHERE chatRoomId = ?").bind(roomId).run();
        } else {
          await env.DB.prepare("INSERT INTO ChatRoom (id, title) VALUES (?, ?)")
            .bind(roomId, roomTitle)
            .run();
        }

        let pairedCount = 0;
        for (const msg of limitedMessages) {
          let mediaPath = null;
          if (msg.mediaType === "IMAGE") {
            mediaPath = "/demo-media/dc-topology.svg";
            pairedCount++;
          } else if (msg.mediaType === "FILE") {
            mediaPath = "/demo-media/morning-check-report.txt";
            pairedCount++;
          }

          await env.DB.prepare(
            "INSERT INTO Message (chatRoomId, senderName, timestamp, messageText, isSelf, mediaType, mediaPath, mediaName, mediaSize) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
          )
            .bind(
              roomId,
              msg.senderName,
              msg.timestamp,
              msg.messageText,
              msg.isSelf ? 1 : 0,
              msg.mediaType,
              mediaPath,
              msg.mediaName,
              mediaPath ? 1240 : null
            )
            .run();
        }

        const lastMsg = limitedMessages[limitedMessages.length - 1];
        const lastMsgText = lastMsg
          ? lastMsg.mediaType === "TEXT"
            ? (lastMsg.messageText || "").slice(0, 100)
            : `[${lastMsg.mediaType}]`
          : null;

        await env.DB.prepare(
          "UPDATE ChatRoom SET lastMessage = ?, lastMessageTime = ? WHERE id = ?"
        )
          .bind(lastMsgText, lastMsg ? lastMsg.timestamp : null, roomId)
          .run();

        return jsonResponse({
          success: true,
          roomId,
          roomTitle,
          messageCount: limitedMessages.length,
          mediaFileCount: 0,
          pairedCount,
        });
      }

      return jsonResponse({ success: false, error: "Not found" }, 404);
    } catch (err) {
      return jsonResponse(
        {
          success: false,
          error: err instanceof Error ? err.message : "Internal worker error",
        },
        500
      );
    }
  },
};
