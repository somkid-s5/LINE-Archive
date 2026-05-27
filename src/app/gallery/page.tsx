"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { 
  ArrowLeft, Film, Image as ImageIcon, Download, 
  Search, Calendar, User, Eye, X, Filter, Loader2
} from "lucide-react";

interface MediaItem {
  id: number;
  senderName: string;
  timestamp: string;
  mediaType: "IMAGE" | "VIDEO" | "AUDIO" | "FILE";
  mediaPath: string | null;
  mediaName: string | null;
  mediaSize: number | null;
}

interface ChatRoom {
  id: string;
  title: string;
}

function GalleryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roomId = searchParams.get("roomId");

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(roomId);
  const [activeRoomTitle, setActiveRoomTitle] = useState("KebDee Media Gallery");
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [senders, setSenders] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [mediaSearch, setMediaSearch] = useState("");
  const [selectedSender, setSelectedSender] = useState("");
  const [selectedType, setSelectedType] = useState<"ALL" | "IMAGE" | "VIDEO">("ALL");
  const [sortBy, setSortBy] = useState<"NEWEST" | "OLDEST">("NEWEST");

  // Lightbox
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  // Fetch all rooms for the selector
  useEffect(() => {
    const fetchRooms = async () => {
      try {
        const res = await fetch("/api/rooms");
        const data = await res.json();
        if (data.success) {
          setRooms(data.rooms);
          if (!activeRoomId && data.rooms.length > 0) {
            setActiveRoomId(data.rooms[0].id);
          }
        }
      } catch (err) {
        console.error("Failed to load rooms", err);
      }
    };
    fetchRooms();
  }, [activeRoomId]);

  // Fetch room media
  useEffect(() => {
    if (!activeRoomId) return;

    const fetchMedia = async () => {
      try {
        setLoading(true);
        // Fetch room messages with media only
        const res = await fetch(`/api/rooms/${activeRoomId}?mediaType=MEDIA`);
        const data = await res.json();
        if (data.success) {
          setMedia(data.messages);
          setSenders(data.senders);
          setActiveRoomTitle(data.room.title);
        }
      } catch (err) {
        console.error("Failed to load room media", err);
      } finally {
        setLoading(false);
      }
    };

    fetchMedia();
  }, [activeRoomId]);

  // Handler for room change
  const handleRoomChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    setActiveRoomId(id);
    // Update URL query param silently
    router.replace(`/gallery?roomId=${id}`);
  };

  // Filter & Sort implementation
  const filteredMedia = media
    .filter((item) => {
      if (!item.mediaPath) return false;

      const nameMatch = item.mediaName
        ? item.mediaName.toLowerCase().includes(mediaSearch.toLowerCase())
        : true;
      
      const senderMatch = selectedSender ? item.senderName === selectedSender : true;
      
      const typeMatch =
        selectedType === "ALL"
          ? ["IMAGE", "VIDEO"].includes(item.mediaType)
          : item.mediaType === selectedType;

      return nameMatch && senderMatch && typeMatch;
    })
    .sort((a, b) => {
      const timeA = new Date(a.timestamp).getTime();
      const timeB = new Date(b.timestamp).getTime();
      return sortBy === "NEWEST" ? timeB - timeA : timeA - timeB;
    });

  // Group media by date (e.g. YYYY-MM-DD)
  const groupedMedia: { [key: string]: MediaItem[] } = {};
  filteredMedia.forEach((item) => {
    const dateKey = new Date(item.timestamp).toISOString().split("T")[0];
    if (!groupedMedia[dateKey]) {
      groupedMedia[dateKey] = [];
    }
    groupedMedia[dateKey].push(item);
  });

  const formatHeaderDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "";
    const mb = bytes / (1024 * 1024);
    return mb.toFixed(1) + " MB";
  };

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      
      {/* Header */}
      <header className="bg-white border-b border-gray-200 py-4 px-6 sticky top-0 z-25 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-xs">
        <div className="flex items-center gap-4 w-full sm:w-auto">
          <Link 
            href="/"
            className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500 hover:text-gray-900 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-xl font-heading font-black text-gray-900 truncate">
              {activeRoomTitle} - Media Gallery
            </h1>
            <p className="text-xs text-gray-400 font-sans mt-0.5">
              Browse all images and videos in this chat room
            </p>
          </div>
        </div>

        {/* Room selector */}
        <div className="flex items-center gap-3 w-full sm:w-auto self-end">
          <label className="text-xs font-heading font-bold text-gray-400 uppercase tracking-wider hidden md:block">Chat Room</label>
          <select
            value={activeRoomId || ""}
            onChange={handleRoomChange}
            className="bg-gray-50 border border-gray-200 rounded-lg py-2 px-3 text-sm font-heading font-semibold text-gray-700 focus:outline-hidden focus:border-line"
          >
            {rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.title}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Control Filter Bar */}
      <section className="bg-white border-b border-gray-150 py-3.5 px-6 flex flex-col md:flex-row gap-4 items-center justify-between z-20">
        
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Search filenames..."
            value={mediaSearch}
            onChange={(e) => setMediaSearch(e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded-lg py-2 pl-9 pr-4 text-xs font-sans placeholder-gray-400 focus:outline-hidden focus:border-line focus:ring-1 focus:ring-line transition-all"
          />
        </div>

        {/* Filters and sorting */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end">
          
          {/* Sender Filter */}
          <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg py-1.5 px-2.5">
            <User className="w-3.5 h-3.5 text-gray-400" />
            <select
              value={selectedSender}
              onChange={(e) => setSelectedSender(e.target.value)}
              className="bg-transparent border-none text-xs font-heading font-semibold text-gray-600 focus:ring-0 focus:outline-hidden"
            >
              <option value="">All Senders</option>
              {senders.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </div>

          {/* Media Type Filter */}
          <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg py-1.5 px-2.5">
            <Filter className="w-3.5 h-3.5 text-gray-400" />
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value as "ALL" | "IMAGE" | "VIDEO")}
              className="bg-transparent border-none text-xs font-heading font-semibold text-gray-600 focus:ring-0 focus:outline-hidden"
            >
              <option value="ALL">Photos & Videos</option>
              <option value="IMAGE">Photos Only</option>
              <option value="VIDEO">Videos Only</option>
            </select>
          </div>

          {/* Sorting */}
          <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg py-1.5 px-2.5">
            <Calendar className="w-3.5 h-3.5 text-gray-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "NEWEST" | "OLDEST")}
              className="bg-transparent border-none text-xs font-heading font-semibold text-gray-600 focus:ring-0 focus:outline-hidden"
            >
              <option value="NEWEST">Newest First</option>
              <option value="OLDEST">Oldest First</option>
            </select>
          </div>

        </div>

      </section>

      {/* Media Grid */}
      <main className="flex-1 p-6 overflow-y-auto">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400 font-sans text-sm gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-line" />
            Loading media assets...
          </div>
        ) : filteredMedia.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-250/50 shadow-xs max-w-lg mx-auto">
            <ImageIcon className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <h3 className="text-sm font-heading font-bold text-gray-800 mb-1">No media files found</h3>
            <p className="text-xs text-gray-500 font-sans">
              No photos or videos match your current search and filters.
            </p>
          </div>
        ) : (
          <div className="space-y-8 max-w-6xl mx-auto">
            {Object.keys(groupedMedia).map((dateKey) => (
              <div key={dateKey} className="space-y-4">
                
                {/* Date Heading */}
                <h2 className="text-xs font-heading font-black text-gray-400 uppercase tracking-widest border-b border-gray-200 pb-2">
                  {formatHeaderDate(dateKey)}
                </h2>

                {/* Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {groupedMedia[dateKey].map((item) => {
                    const isVid = item.mediaType === "VIDEO";
                    
                    return (
                      <div 
                        key={item.id}
                        className="group relative bg-white border border-gray-200 rounded-xl overflow-hidden shadow-xs hover:shadow-md hover:border-gray-300 transition-all duration-200 aspect-square"
                      >
                        {/* Media display */}
                        {isVid ? (
                          <div className="w-full h-full bg-black relative flex items-center justify-center">
                            <video src={item.mediaPath!} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/30 flex items-center justify-center group-hover:bg-black/50 transition-colors">
                              <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center text-white border border-white/20 shadow-xs">
                                <Film className="w-5 h-5 fill-white" />
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div 
                            onClick={() => setLightboxImg(item.mediaPath)}
                            className="w-full h-full relative cursor-zoom-in overflow-hidden bg-gray-50 flex items-center justify-center"
                          >
                            <img 
                              src={item.mediaPath!} 
                              alt={item.mediaName || "Photo"} 
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-350"
                            />
                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100 duration-200">
                              <Eye className="w-6 h-6 text-white drop-shadow-sm" />
                            </div>
                          </div>
                        )}

                        {/* Overlay info on hover */}
                        <div className="absolute bottom-0 inset-x-0 p-3 bg-linear-to-t from-black/80 via-black/50 to-transparent text-white opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-end">
                          <p className="text-[10px] font-bold truncate mb-0.5">{item.mediaName}</p>
                          <div className="flex justify-between items-center text-[8px] font-medium text-gray-300">
                            <span className="truncate max-w-[60%]">From: {item.senderName}</span>
                            <span>{formatFileSize(item.mediaSize)}</span>
                          </div>
                          
                          {/* Quick download button */}
                          <a 
                            href={item.mediaPath!} 
                            download={item.mediaName || "media"}
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-3 bottom-3 p-1.5 bg-line hover:bg-line-dark rounded-full text-white transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                        </div>

                      </div>
                    );
                  })}
                </div>

              </div>
            ))}
          </div>
        )}
      </main>

      {/* Lightbox */}
      {lightboxImg && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4">
          <button 
            onClick={() => setLightboxImg(null)}
            className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 text-white rounded-full transition-all"
          >
            <X className="w-6 h-6" />
          </button>
          <img src={lightboxImg} alt="Lightbox Preview" className="max-w-full max-h-[90vh] object-contain rounded-lg" />
        </div>
      )}

    </div>
  );
}

export default function MediaGallery() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-screen bg-gray-50 text-gray-500 font-sans">
        <Loader2 className="w-6 h-6 animate-spin text-line" />
        Loading gallery environment...
      </div>
    }>
      <GalleryContent />
    </Suspense>
  );
}
