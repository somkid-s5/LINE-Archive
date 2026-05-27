export interface ParsedMessage {
  timeStr: string;
  senderName: string;
  messageText: string | null;
  timestamp: Date;
  isSelf: boolean;
  mediaType: 'TEXT' | 'IMAGE' | 'VIDEO' | 'FILE' | 'AUDIO';
  mediaName?: string;
}

export interface ParsedChat {
  roomTitle: string;
  messages: ParsedMessage[];
}

export function parseLineChat(text: string, selfName: string = ''): ParsedChat {
  const lines = text.split(/\r?\n/);
  let roomTitle = 'LINE Imported Chat';
  const messages: ParsedMessage[] = [];
  let currentDateStr = '';

  // Regex patterns
  const titlePatterns = [
    /\[LINE\] Chat history with (.*)/i,
    /\[LINE\] Chat with (.*)/i,
    /LINE Chat History with (.*)/i,
    /Chat history with (.*)/i,
  ];

  // Date pattern: e.g., 2026/05/23(Sat), 2026-05-23, 2026.05.23 Saturday, May 24, 2026
  // Looking for YYYY/MM/DD or YYYY-MM-DD or YYYY.MM.DD
  const datePattern = /^(\d{4})[\/\-\.](\d{2})[\/\-\.](\d{2})(?:\([A-Za-z]+\))?/;

  // Message pattern: e.g., 12:00\tSender\tMessage
  const messagePattern = /^(\d{1,2}:\d{2})\t([^\t]+)\t(.*)$/;

  // System message pattern: e.g., 12:00\tSystem info
  const systemPattern = /^(\d{1,2}:\d{2})\t([^\t]+)$/;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trimEnd();
    if (!line) continue;

    // 1. Try to match room title in the first few lines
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

    // 2. Try to match date headers
    const dateMatch = line.match(datePattern);
    if (dateMatch) {
      const year = dateMatch[1];
      const month = dateMatch[2];
      const day = dateMatch[3];
      currentDateStr = `${year}-${month}-${day}`;
      continue;
    }

    // 3. Try to match message
    const msgMatch = line.match(messagePattern);
    if (msgMatch) {
      if (!currentDateStr) {
        // Fallback date if no date header was parsed yet
        currentDateStr = new Date().toISOString().split('T')[0];
      }

      const timeStr = msgMatch[1];
      const senderName = msgMatch[2].trim();
      const content = msgMatch[3];
      const timestamp = new Date(`${currentDateStr}T${timeStr}:00`);

      const isSelf = selfName ? senderName === selfName : false;
      let mediaType: ParsedMessage['mediaType'] = 'TEXT';
      let mediaName: string | undefined;
      let messageText: string | null = content;

      // Detect media types
      if (content === '[Photo]' || content === '[รูปภาพ]') {
        mediaType = 'IMAGE';
        messageText = null;
      } else if (content === '[Video]' || content === '[วิดีโอ]') {
        mediaType = 'VIDEO';
        messageText = null;
      } else if (content === '[Audio]' || content === '[ไฟล์เสียง]') {
        mediaType = 'AUDIO';
        messageText = null;
      } else {
        // Check for file attachment: e.g., [File] filename.ext or [ไฟล์] filename.ext
        const fileMatch = content.match(/^\[File\] (.*)$/i) || content.match(/^\[ไฟล์\] (.*)$/i);
        if (fileMatch) {
          mediaType = 'FILE';
          mediaName = fileMatch[1];
          messageText = null;
        }
      }

      messages.push({
        timeStr,
        senderName,
        messageText,
        timestamp,
        isSelf,
        mediaType,
        mediaName,
      });
      continue;
    }

    // 4. Try to match system messages (e.g. 12:00\tUser joined)
    const sysMatch = line.match(systemPattern);
    if (sysMatch) {
      if (!currentDateStr) {
        currentDateStr = new Date().toISOString().split('T')[0];
      }
      const timeStr = sysMatch[1];
      const content = sysMatch[2];
      const timestamp = new Date(`${currentDateStr}T${timeStr}:00`);

      messages.push({
        timeStr,
        senderName: 'System',
        messageText: content,
        timestamp,
        isSelf: false,
        mediaType: 'TEXT',
      });
      continue;
    }

    // 5. Append to the previous message if it's a multiline message
    if (messages.length > 0) {
      const prevMsg = messages[messages.length - 1];
      // Append only if the previous message was TEXT type
      if (prevMsg.mediaType === 'TEXT') {
        prevMsg.messageText = prevMsg.messageText ? `${prevMsg.messageText}\n${line}` : line;
      }
    }
  }

  return {
    roomTitle,
    messages,
  };
}
