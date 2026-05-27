"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { 
  Search, Plus, Image as ImageIcon, 
  Film, FileText, Download, MessageSquare, 
  ExternalLink, Eye, X, Volume2, Loader2,
  RefreshCw
} from "lucide-react";
import ImportModal from "@/components/import-modal";

interface ChatRoom {
  id: string;
  title: string;
  avatar: string | null;
  lastMessage: string | null;
  lastMessageTime: string | null;
  createdAt: string;
  _count?: {
    messages: number;
  };
}

interface Message {
  id: number;
  chatRoomId: string;
  senderName: string;
  timestamp: string;
  messageText: string | null;
  isSelf: boolean;
  mediaType: "TEXT" | "IMAGE" | "VIDEO" | "FILE" | "AUDIO";
  mediaPath: string | null;
  mediaName: string | null;
  mediaSize: number | null;
}

export default function Dashboard() {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [activeRoom, setActiveRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [senders, setSenders] = useState<string[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  
  // Search & Filter state
  const [roomSearch, setRoomSearch] = useState("");
  const [messageSearch, setMessageSearch] = useState("");
  const [senderFilter, setSenderFilter] = useState("");
  const [mediaTypeFilter, setMediaTypeFilter] = useState<"ALL" | "TEXT" | "IMAGE" | "VIDEO" | "FILE" | "AUDIO">("ALL");
  const [roomFilterTab, setRoomFilterTab] = useState<"ALL" | "PERSONAL" | "GROUP">("ALL");
  const [inspectorTab, setInspectorTab] = useState<"PHOTOS" | "VIDEOS" | "FILES">("PHOTOS");
  
  // Lightbox modal state
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch Rooms
  const fetchRooms = async (selectRoomId?: string) => {
    try {
      setLoadingRooms(true);
      const res = await fetch("/api/rooms");
      const data = await res.json();
      if (data.success) {
        setRooms(data.rooms);
        if (selectRoomId) {
          setActiveRoomId(selectRoomId);
        } else if (data.rooms.length > 0 && !activeRoomId) {
          setActiveRoomId(data.rooms[0].id);
        }
      }
    } catch (err) {
      console.error("Failed to fetch rooms", err);
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchRooms();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch Messages helper
  const fetchActiveRoomMessages = async (roomId: string, keepFilters = false) => {
    try {
      setLoadingMessages(true);
      const res = await fetch(`/api/rooms/${roomId}`);
      const data = await res.json();
      if (data.success) {
        setMessages(data.messages);
        setSenders(data.senders);
        setActiveRoom(data.room);
        
        if (!keepFilters) {
          // Reset filters when switching rooms
          setMessageSearch("");
          setSenderFilter("");
          setMediaTypeFilter("ALL");
        }
      }
    } catch (err) {
      console.error("Failed to fetch messages", err);
    } finally {
      setLoadingMessages(false);
    }
  };

  // Fetch Messages when activeRoomId changes
  useEffect(() => {
    if (!activeRoomId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchActiveRoomMessages(activeRoomId);
  }, [activeRoomId]);

  // Handle manual refresh
  const handleRefresh = async () => {
    await fetchRooms(activeRoomId || undefined);
    if (activeRoomId) {
      await fetchActiveRoomMessages(activeRoomId, true);
    }
  };

  // Scroll to bottom on message load
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Helper: Format Date for Sidebar List
  const formatTime = (timeStr: string | null) => {
    if (!timeStr) return "";
    const date = new Date(timeStr);
    const now = new Date();
    
    // If today, return HH:MM
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    
    // If yesterday, return 'Yesterday'
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) {
      return "Yesterday";
    }
    
    // Otherwise return MM/DD/YY
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  // Helper: Format Date for Chat Timeline
  const formatChatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  // Helper: Get File Size text
  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  // Handle Import Success
  const handleImportSuccess = (newRoomId: string) => {
    fetchRooms(newRoomId);
  };

  // Filters calculation
  const filteredRooms = rooms.filter(room => {
    const matchesSearch = room.title.toLowerCase().includes(roomSearch.toLowerCase());
    
    // LINE heuristic: Group chats usually contain symbols or common keywords, or we can check titles.
    // For now we support standard filters. We display all if ALL selected.
    if (roomFilterTab === "GROUP") {
      // Heuristic: has multiple participants, or contains underscores/spaces commonly used in group names
      return matchesSearch && (room.title.includes("_") || room.title.includes("&") || room.title.includes("Group"));
    }
    if (roomFilterTab === "PERSONAL") {
      return matchesSearch && !(room.title.includes("_") || room.title.includes("&") || room.title.includes("Group"));
    }
    return matchesSearch;
  });

  const filteredMessages = messages.filter(msg => {
    const matchesSearch = msg.messageText
      ? msg.messageText.toLowerCase().includes(messageSearch.toLowerCase())
      : false;
    const matchesSender = senderFilter ? msg.senderName === senderFilter : true;
    const matchesMediaType = mediaTypeFilter !== "ALL" ? msg.mediaType === mediaTypeFilter : true;

    // If messageSearch is empty, don't filter out media messages by text search
    const textPass = messageSearch ? matchesSearch : true;

    return textPass && matchesSender && matchesMediaType;
  });

  // Extract media items for the active room (Photos, Videos, Files)
  const roomPhotos = messages.filter(m => m.mediaType === "IMAGE" && m.mediaPath);
  const roomVideos = messages.filter(m => m.mediaType === "VIDEO" && m.mediaPath);
  const roomFiles = messages.filter(m => m.mediaType === "FILE" && m.mediaPath);

  // Group Messages by Date
  const groupedMessages: { [key: string]: Message[] } = {};
  filteredMessages.forEach(msg => {
    const dateKey = new Date(msg.timestamp).toISOString().split("T")[0];
    if (!groupedMessages[dateKey]) {
      groupedMessages[dateKey] = [];
    }
    groupedMessages[dateKey].push(msg);
  });

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-gray-100">
      
      {/* Top Navbar */}
      <header className="flex justify-between items-center w-full px-6 h-16 bg-white border-b border-gray-200 shrink-0 z-10">
        <div className="flex items-center gap-8">
          <span className="text-2xl font-heading font-black text-line tracking-tight">KebDee</span>
          <div className="relative hidden md:block w-96">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input 
              className="w-full bg-gray-50 border border-gray-200 rounded-full py-1.5 pl-10 pr-4 text-sm font-sans placeholder-gray-400 focus:outline-hidden focus:border-line focus:ring-1 focus:ring-line transition-all" 
              placeholder="Search chat rooms..." 
              type="text"
              value={roomSearch}
              onChange={(e) => setRoomSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Live Sync Indicator */}
          <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200/50 rounded-full px-3 py-1.5 text-emerald-800 text-[10px] font-heading font-black tracking-wider uppercase shadow-2xs">
            <span className="relative flex h-1.5 w-1.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
            </span>
            Live Syncing
          </div>

          <button 
            onClick={handleRefresh}
            className="p-2 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-full transition-all active:scale-90"
            title="Refresh Chats"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button 
            onClick={() => setIsImportOpen(true)}
            className="bg-line hover:bg-line-dark text-white font-heading font-semibold text-xs px-5 py-2.5 rounded-full hover:shadow-md hover:shadow-line/10 active:scale-95 transition-all flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Import Chat
          </button>
        </div>
      </header>

      {/* Main Workspace (3-Column Layout) */}
      <main className="flex flex-1 overflow-hidden">

        {/* Column 1: Chat Room List */}
        <aside className="w-80 flex flex-col border-r border-gray-200 bg-white shrink-0">
          <div className="p-4 border-b border-gray-100 space-y-3">
            <h2 className="text-lg font-heading font-bold text-gray-800">Chats</h2>
            <div className="flex gap-1.5 p-1 bg-gray-100 rounded-lg text-xs font-heading font-semibold">
              <button 
                onClick={() => setRoomFilterTab("ALL")}
                className={`flex-1 py-1.5 rounded-md text-center transition-all ${roomFilterTab === "ALL" ? "bg-white text-gray-900 shadow-xs" : "text-gray-500 hover:text-gray-900"}`}
              >
                All
              </button>
              <button 
                onClick={() => setRoomFilterTab("PERSONAL")}
                className={`flex-1 py-1.5 rounded-md text-center transition-all ${roomFilterTab === "PERSONAL" ? "bg-white text-gray-900 shadow-xs" : "text-gray-500 hover:text-gray-900"}`}
              >
                Personal
              </button>
              <button 
                onClick={() => setRoomFilterTab("GROUP")}
                className={`flex-1 py-1.5 rounded-md text-center transition-all ${roomFilterTab === "GROUP" ? "bg-white text-gray-900 shadow-xs" : "text-gray-500 hover:text-gray-900"}`}
              >
                Groups
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-gray-50 py-1">
            {loadingRooms ? (
              <div className="p-8 text-center text-gray-400 text-sm font-sans flex flex-col items-center gap-2">
                <span className="w-5 h-5 border-2 border-line border-t-transparent rounded-full animate-spin"></span>
                Loading chat list...
              </div>
            ) : filteredRooms.length === 0 ? (
              <div className="p-8 text-center text-gray-400 text-sm font-sans">
                No chats found.
              </div>
            ) : (
              filteredRooms.map((room) => {
                const isActive = room.id === activeRoomId;
                const initials = room.title.substring(0, 2).toUpperCase();
                
                return (
                  <div 
                    key={room.id}
                    onClick={() => setActiveRoomId(room.id)}
                    className={`flex items-center gap-3 px-4 py-3.5 cursor-pointer transition-all hover:bg-gray-50/80 ${isActive ? "bg-line-light/50 border-l-4 border-line" : "border-l-4 border-transparent"}`}
                  >
                    <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200/50 flex items-center justify-center font-heading font-black text-sm shrink-0 shadow-xs">
                      {initials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-baseline mb-0.5">
                        <span className="font-heading font-bold text-sm text-gray-900 truncate pr-2">{room.title}</span>
                        <span className="text-[10px] font-sans text-gray-400 shrink-0 font-medium">{formatTime(room.lastMessageTime)}</span>
                      </div>
                      <p className="text-xs text-gray-500 truncate font-sans">
                        {room.lastMessage || "No messages"}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Column 2: Chat Simulator */}
        <section className="flex-1 flex flex-col bg-[#8cabd9] relative overflow-hidden">
          
          {activeRoomId && activeRoom ? (
            <>
              {/* Chat Header */}
              <div className="h-16 flex items-center justify-between px-6 bg-white border-b border-gray-200 shrink-0 z-10">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200/50 flex items-center justify-center font-heading font-black text-xs">
                    {activeRoom.title.substring(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-heading font-bold text-sm text-gray-900">{activeRoom.title}</h3>
                    <p className="text-[10px] text-line font-bold uppercase tracking-wider">Archive Viewer</p>
                  </div>
                </div>
                
                {/* Message Search & Filters */}
                <div className="flex items-center gap-3">
                  <div className="relative w-48 hidden sm:block">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 w-3.5 h-3.5" />
                    <input
                      className="w-full bg-gray-50 border border-gray-200 rounded-full py-1.5 pl-8 pr-3 text-xs font-sans placeholder-gray-400 focus:outline-hidden focus:border-line focus:ring-1 focus:ring-line transition-all"
                      placeholder="Search messages..."
                      type="text"
                      value={messageSearch}
                      onChange={(e) => setMessageSearch(e.target.value)}
                    />
                  </div>
                  
                  {/* Sender filter drop-down */}
                  <select
                    value={senderFilter}
                    onChange={(e) => setSenderFilter(e.target.value)}
                    className="bg-gray-50 border border-gray-200 rounded-lg py-1.5 px-2.5 text-xs font-sans focus:outline-hidden focus:border-line"
                  >
                    <option value="">All Senders</option>
                    {senders.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>

                  {/* Media Type filter */}
                  <select
                    value={mediaTypeFilter}
                    onChange={(e) => setMediaTypeFilter(e.target.value as "ALL" | "TEXT" | "IMAGE" | "VIDEO" | "FILE" | "AUDIO")}
                    className="bg-gray-50 border border-gray-200 rounded-lg py-1.5 px-2.5 text-xs font-sans focus:outline-hidden focus:border-line"
                  >
                    <option value="ALL">All Types</option>
                    <option value="TEXT">Text Only</option>
                    <option value="IMAGE">Photos</option>
                    <option value="VIDEO">Videos</option>
                    <option value="AUDIO">Audio</option>
                    <option value="FILE">Files</option>
                  </select>
                </div>
              </div>

              {/* Message History Scroller */}
              <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
                {loadingMessages ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-white/80 font-sans text-sm gap-2">
                    <Loader2 className="w-6 h-6 animate-spin text-white" />
                    Loading messages...
                  </div>
                ) : filteredMessages.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-white/70 font-sans text-sm">
                    No matching messages found in this chat.
                  </div>
                ) : (
                  Object.keys(groupedMessages).map((dateKey) => (
                    <div key={dateKey} className="space-y-4">
                      
                      {/* Timeline Date Divider */}
                      <div className="flex justify-center my-3">
                        <span className="bg-black/15 text-white text-[10px] font-heading font-semibold px-3 py-1 rounded-full uppercase tracking-wider">
                          {formatChatDate(dateKey)}
                        </span>
                      </div>

                      {/* Messages loop */}
                      {groupedMessages[dateKey].map((msg) => {
                        if (msg.senderName === "System") {
                          return (
                            <div key={msg.id} className="flex justify-center">
                              <span className="bg-black/10 text-white/90 text-xs font-sans px-4 py-1.5 rounded-lg max-w-[80%] text-center">
                                {msg.messageText}
                              </span>
                            </div>
                          );
                        }

                        const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                        if (msg.isSelf) {
                          // Outgoing Message (Self)
                          return (
                            <div key={msg.id} className="flex flex-col items-end gap-1 max-w-[75%] ml-auto">
                              
                              {/* Bubble rendering */}
                              {msg.mediaType === "TEXT" && (
                                <div className="bg-[#86e59e] text-gray-900 px-4 py-2.5 rounded-2xl rounded-tr-xs shadow-xs text-sm font-sans whitespace-pre-wrap break-words">
                                  {msg.messageText}
                                </div>
                              )}

                              {msg.mediaType === "IMAGE" && msg.mediaPath && (
                                <div 
                                  onClick={() => setLightboxImg(msg.mediaPath)}
                                  className="relative rounded-2xl rounded-tr-xs overflow-hidden shadow-xs cursor-zoom-in hover:opacity-95 transition-opacity max-w-sm border border-emerald-400 bg-white"
                                >
                                  <img src={msg.mediaPath} alt="Photo" className="max-h-60 w-auto object-contain" />
                                  <div className="absolute inset-0 bg-black/10 hover:bg-transparent flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                                    <Eye className="w-6 h-6 text-white drop-shadow-sm" />
                                  </div>
                                </div>
                              )}

                              {msg.mediaType === "VIDEO" && msg.mediaPath && (
                                <div className="rounded-2xl rounded-tr-xs overflow-hidden shadow-xs border border-emerald-400 max-w-sm bg-black">
                                  <video src={msg.mediaPath} controls className="max-h-60 w-full" />
                                </div>
                              )}

                              {msg.mediaType === "AUDIO" && msg.mediaPath && (
                                <div className="bg-[#86e59e] px-4 py-2.5 rounded-2xl rounded-tr-xs shadow-xs flex items-center gap-3 border border-emerald-400 max-w-xs">
                                  <Volume2 className="w-5 h-5 text-emerald-800 shrink-0" />
                                  <audio src={msg.mediaPath} controls className="w-48 h-8 scale-90 origin-left" />
                                </div>
                              )}

                              {msg.mediaType === "FILE" && (
                                <div className="bg-[#86e59e] p-3 rounded-2xl rounded-tr-xs shadow-xs border border-emerald-400 max-w-sm flex items-center gap-3 text-gray-900">
                                  <div className="w-9 h-9 bg-emerald-700 text-white rounded-lg flex items-center justify-center shrink-0">
                                    <FileText className="w-5 h-5" />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs font-bold truncate">{msg.mediaName}</p>
                                    <p className="text-[10px] text-emerald-800">{formatFileSize(msg.mediaSize)} • Document</p>
                                  </div>
                                  {msg.mediaPath ? (
                                    <a 
                                      href={msg.mediaPath} 
                                      download={msg.mediaName || "file"}
                                      className="p-1.5 bg-emerald-600 hover:bg-emerald-700 rounded-full text-white transition-colors"
                                    >
                                      <Download className="w-4 h-4" />
                                    </a>
                                  ) : (
                                    <span className="text-[10px] text-gray-400 font-sans">Missing</span>
                                  )}
                                </div>
                              )}

                              {/* Message metadata */}
                              <span className="text-[9px] text-white/70 font-semibold mr-1">{time}</span>
                            </div>
                          );
                        } else {
                          // Incoming Message (Others)
                          return (
                            <div key={msg.id} className="flex items-start gap-2.5 max-w-[75%]">
                              <div className="w-8 h-8 rounded-full bg-gray-300 text-gray-600 border border-gray-400/20 flex items-center justify-center font-heading font-black text-[10px] shrink-0 shadow-xs mt-4">
                                {msg.senderName.substring(0, 2).toUpperCase()}
                              </div>
                              <div className="flex flex-col items-start gap-1">
                                <span className="text-[10px] text-white/80 font-bold ml-1">{msg.senderName}</span>
                                
                                {/* Bubble rendering */}
                                {msg.mediaType === "TEXT" && (
                                  <div className="bg-white text-gray-900 px-4 py-2.5 rounded-2xl rounded-tl-xs shadow-xs text-sm font-sans whitespace-pre-wrap break-words">
                                    {msg.messageText}
                                  </div>
                                )}

                                {msg.mediaType === "IMAGE" && msg.mediaPath && (
                                  <div 
                                    onClick={() => setLightboxImg(msg.mediaPath)}
                                    className="relative rounded-2xl rounded-tl-xs overflow-hidden shadow-xs cursor-zoom-in hover:opacity-95 transition-opacity max-w-sm border border-gray-200 bg-white"
                                  >
                                    <img src={msg.mediaPath} alt="Photo" className="max-h-60 w-auto object-contain" />
                                    <div className="absolute inset-0 bg-black/10 hover:bg-transparent flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                                      <Eye className="w-6 h-6 text-white drop-shadow-sm" />
                                    </div>
                                  </div>
                                )}

                                {msg.mediaType === "VIDEO" && msg.mediaPath && (
                                  <div className="rounded-2xl rounded-tl-xs overflow-hidden shadow-xs border border-gray-200 max-w-sm bg-black">
                                    <video src={msg.mediaPath} controls className="max-h-60 w-full" />
                                  </div>
                                )}

                                {msg.mediaType === "AUDIO" && msg.mediaPath && (
                                  <div className="bg-white px-4 py-2.5 rounded-2xl rounded-tl-xs shadow-xs flex items-center gap-3 border border-gray-200 max-w-xs">
                                    <Volume2 className="w-5 h-5 text-gray-600 shrink-0" />
                                    <audio src={msg.mediaPath} controls className="w-48 h-8 scale-90 origin-left" />
                                  </div>
                                )}

                                {msg.mediaType === "FILE" && (
                                  <div className="bg-white p-3 rounded-2xl rounded-tl-xs shadow-xs border border-gray-100 max-w-sm flex items-center gap-3 text-gray-900">
                                    <div className="w-9 h-9 bg-gray-200 text-gray-600 rounded-lg flex items-center justify-center shrink-0">
                                      <FileText className="w-5 h-5" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-xs font-bold truncate">{msg.mediaName}</p>
                                      <p className="text-[10px] text-gray-500">{formatFileSize(msg.mediaSize)} • Document</p>
                                    </div>
                                    {msg.mediaPath ? (
                                      <a 
                                        href={msg.mediaPath} 
                                        download={msg.mediaName || "file"}
                                        className="p-1.5 bg-gray-100 hover:bg-gray-200 rounded-full text-gray-600 transition-colors"
                                      >
                                        <Download className="w-4 h-4" />
                                      </a>
                                    ) : (
                                      <span className="text-[10px] text-gray-400 font-sans">Missing</span>
                                    )}
                                  </div>
                                )}

                                {/* Message timestamp */}
                                <span className="text-[9px] text-white/70 font-semibold ml-1">{time}</span>
                              </div>
                            </div>
                          );
                        }
                      })}

                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-[#8cabd9]">
              <div className="w-20 h-20 rounded-full bg-white/10 text-white flex items-center justify-center mb-4">
                <MessageSquare className="w-10 h-10" />
              </div>
              <h3 className="text-xl font-heading font-bold text-white mb-2">No Active Chat</h3>
              <p className="text-sm text-white/80 max-w-sm font-sans mb-6">
                Select a chat room from the sidebar, or import a new LINE chat archive `.txt` file to start.
              </p>
              <button
                onClick={() => setIsImportOpen(true)}
                className="bg-white hover:bg-gray-50 text-gray-800 font-heading font-semibold text-sm px-6 py-3 rounded-full shadow-lg flex items-center gap-2 hover:scale-105 active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4 text-line" />
                Import LINE Chat
              </button>
            </div>
          )}
        </section>

        {/* Column 3: Media Inspector */}
        {activeRoomId && activeRoom && (
          <aside className="w-80 border-l border-gray-200 bg-white flex flex-col shrink-0">
            <div className="p-4 border-b border-gray-100">
              <h3 className="font-heading font-bold text-sm text-gray-900">Media Inspector</h3>
              <p className="text-xs text-gray-400 truncate mt-0.5">Assets in {activeRoom.title}</p>
            </div>
            
            {/* Inspector Tab Bar */}
            <div className="flex border-b border-gray-100 text-xs font-heading font-semibold">
              <button 
                onClick={() => setInspectorTab("PHOTOS")}
                className={`flex-1 py-3 text-center border-b-2 transition-all ${inspectorTab === "PHOTOS" ? "border-line text-line" : "border-transparent text-gray-500 hover:text-gray-900"}`}
              >
                Photos ({roomPhotos.length})
              </button>
              <button 
                onClick={() => setInspectorTab("VIDEOS")}
                className={`flex-1 py-3 text-center border-b-2 transition-all ${inspectorTab === "VIDEOS" ? "border-line text-line" : "border-transparent text-gray-500 hover:text-gray-900"}`}
              >
                Videos ({roomVideos.length})
              </button>
              <button 
                onClick={() => setInspectorTab("FILES")}
                className={`flex-1 py-3 text-center border-b-2 transition-all ${inspectorTab === "FILES" ? "border-line text-line" : "border-transparent text-gray-500 hover:text-gray-900"}`}
              >
                Files ({roomFiles.length})
              </button>
            </div>

            {/* Inspector Tab Scroller */}
            <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
              
              {/* Tab 1: PHOTOS */}
              {inspectorTab === "PHOTOS" && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-heading font-bold text-gray-700">Images</span>
                    {roomPhotos.length > 0 && (
                      <Link 
                        href={`/gallery?roomId=${activeRoomId}`}
                        className="text-line hover:underline text-xs flex items-center gap-1 font-heading font-bold"
                      >
                        See All
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                  {roomPhotos.length === 0 ? (
                    <p className="text-xs text-gray-400 font-sans py-4 text-center">No photos in this chat.</p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {roomPhotos.slice(0, 9).map((msg) => (
                        <div 
                          key={msg.id}
                          onClick={() => msg.mediaPath && setLightboxImg(msg.mediaPath)}
                          className="relative aspect-square rounded-lg overflow-hidden border border-gray-150 cursor-pointer hover:opacity-90 transition-opacity bg-gray-50 flex items-center justify-center"
                        >
                          {msg.mediaPath ? (
                            <img src={msg.mediaPath} alt="Photo" className="w-full h-full object-cover" />
                          ) : (
                            <ImageIcon className="w-4 h-4 text-gray-400" />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: VIDEOS */}
              {inspectorTab === "VIDEOS" && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-heading font-bold text-gray-700">Recent Videos</span>
                    {roomVideos.length > 0 && (
                      <Link 
                        href={`/gallery?roomId=${activeRoomId}`}
                        className="text-line hover:underline text-xs flex items-center gap-1 font-heading font-bold"
                      >
                        See All
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                  {roomVideos.length === 0 ? (
                    <p className="text-xs text-gray-400 font-sans py-4 text-center">No videos in this chat.</p>
                  ) : (
                    <div className="space-y-2">
                      {roomVideos.slice(0, 5).map((msg) => (
                        <div key={msg.id} className="border border-gray-200 rounded-lg p-2 bg-gray-50 flex items-center gap-3">
                          <div className="w-10 h-10 bg-gray-900 rounded-md flex items-center justify-center shrink-0 text-white">
                            <Film className="w-5 h-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-gray-800 truncate">{msg.mediaName || "Video"}</p>
                            <p className="text-[10px] text-gray-400 font-sans">{formatFileSize(msg.mediaSize)}</p>
                          </div>
                          {msg.mediaPath && (
                            <a href={msg.mediaPath} download className="p-1 text-gray-400 hover:text-line hover:bg-gray-100 rounded-full transition-all">
                              <Download className="w-4 h-4" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: FILES */}
              {inspectorTab === "FILES" && (
                <div className="space-y-4">
                  <span className="text-xs font-heading font-bold text-gray-700 block">Recent Documents</span>
                  {roomFiles.length === 0 ? (
                    <p className="text-xs text-gray-400 font-sans py-4 text-center">No documents in this chat.</p>
                  ) : (
                    <div className="space-y-2">
                      {roomFiles.map((msg) => (
                        <div key={msg.id} className="border border-gray-150 rounded-lg p-2.5 bg-gray-50 flex items-center gap-3 hover:bg-gray-100/50 transition-colors">
                          <div className="w-9 h-9 bg-gray-200 text-gray-500 rounded-md flex items-center justify-center shrink-0">
                            <FileText className="w-5 h-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-gray-800 truncate">{msg.mediaName}</p>
                            <p className="text-[10px] text-gray-400 font-sans">{formatFileSize(msg.mediaSize)} • Document</p>
                          </div>
                          {msg.mediaPath && (
                            <a href={msg.mediaPath} download className="p-1 text-gray-400 hover:text-line hover:bg-gray-200 rounded-full transition-all">
                              <Download className="w-4 h-4" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

            </div>
          </aside>
        )}

      </main>

      {/* Lightbox / Full-screen Image viewer */}
      {lightboxImg && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4">
          <button 
            onClick={() => setLightboxImg(null)}
            className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 text-white rounded-full transition-all"
          >
            <X className="w-6 h-6" />
          </button>
          <img src={lightboxImg} alt="Lightbox Preview" className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl" />
        </div>
      )}

      {/* Import Modal Overlay */}
      <ImportModal 
        isOpen={isImportOpen} 
        onClose={() => setIsImportOpen(false)}
        onImportSuccess={handleImportSuccess}
      />

    </div>
  );
}
