"use client";

import React, { useState, useRef } from "react";
import { Upload, X, FileText, Image as ImageIcon, CheckCircle2, Loader2, AlertCircle, Sparkles } from "lucide-react";
import { isDemoMode } from "@/lib/demo";

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (roomId: string) => void;
}

export default function ImportModal({ isOpen, onClose, onImportSuccess }: ImportModalProps) {
  const [txtFile, setTxtFile] = useState<File | null>(null);
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [selfName, setSelfName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progressStatus, setProgressStatus] = useState<string>("");

  const txtInputRef = useRef<HTMLInputElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const demoEnabled = isDemoMode();

  if (!isOpen) return null;

  const handleLoadSample = () => {
    const sampleTxt = [
      "[LINE] Chat history with Cloud Ops Team",
      "Saved on: 2026/12/05 10:00",
      "",
      "2026/12/05(Sat)",
      "09:10\tSomkid\tทดสอบนำเข้าไฟล์ประวัติแชท LINE ขึ้น Cloudflare D1 ครับ",
      "09:11\tNattapong\tรับทราบครับ เดี๋ยวเช็กผังระบบและไฟล์รายงานด้วยเลย",
      "09:12\tSomkid\t[รูปภาพ]",
      "09:13\tSomkid\t[ไฟล์] morning-check-report.txt",
      "09:15\tNattapong\tเรียบร้อยครับ ระบบค้นหาข้อความและ Media Gallery ทำงานครบ!",
    ].join("\n");
    const sampleFile = new File([sampleTxt], "Cloud_Ops_Team_LINE.txt", {
      type: "text/plain",
    });
    setTxtFile(sampleFile);
    setSelfName("Somkid");
    setError(null);
  };

  const handleTxtDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith(".txt")) {
      setTxtFile(file);
      setError(null);
    } else {
      setError("Please drop a valid .txt LINE chat log file.");
    }
  };

  const handleMediaDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    setMediaFiles((prev) => [...prev, ...files]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txtFile) {
      setError("Please select or drop a LINE chat log text file (.txt).");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setProgressStatus("Uploading and parsing chat log...");

    try {
      const formData = new FormData();
      formData.append("txtFile", txtFile);
      formData.append("selfName", selfName);
      
      mediaFiles.forEach((file) => {
        formData.append("mediaFiles", file);
      });

      setProgressStatus("Analyzing messages and pairing attachments... (this may take a moment)");
      const res = await fetch("/api/import", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to import chat");
      }

      setProgressStatus("Import successful!");
      setTimeout(() => {
        onImportSuccess(data.roomId);
        onClose();
      }, 1000);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Something went wrong during import.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-300"
        onClick={!isSubmitting ? onClose : undefined}
      />

      {/* Modal Content */}
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-100 flex flex-col max-h-[90vh] z-10 scale-100 transition-all duration-300">
        
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100 bg-gray-50/50">
          <div>
            <h3 className="text-xl font-heading font-bold text-gray-900">Import LINE Chat Archive</h3>
            <p className="text-xs text-gray-500 font-sans mt-0.5">Upload your chat history text and media files to view them offline</p>
          </div>
          {!isSubmitting && (
            <button 
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {demoEnabled && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-50 p-3.5 text-xs text-emerald-950">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Don&apos;t have a LINE `.txt` export handy? Load a sample chat to test D1 import.</span>
              </div>
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={isSubmitting}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500 transition cursor-pointer"
              >
                Load Sample LINE Export (.txt)
              </button>
            </div>
          )}
          {error && (
            <div className="flex items-start gap-3 p-4 bg-red-50 border-l-4 border-red-500 rounded-r-lg text-red-700 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <p className="font-sans font-medium">{error}</p>
            </div>
          )}

          {/* User LINE Name */}
          <div className="space-y-2">
            <label htmlFor="selfName" className="block text-sm font-heading font-semibold text-gray-700">
              Your LINE Display Name (Optional)
            </label>
            <input
              id="selfName"
              type="text"
              value={selfName}
              onChange={(e) => setSelfName(e.target.value)}
              placeholder="e.g. Batcat (to highlight your messages in green)"
              disabled={isSubmitting}
              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 bg-white font-sans text-sm focus:outline-hidden focus:border-line focus:ring-1 focus:ring-line transition-all"
            />
            <p className="text-xs text-gray-400 font-sans">
              Enter your display name as it appears in the chat file so we can color your messages as the sender.
            </p>
          </div>

          {/* Text File Upload (Drag & Drop) */}
          <div className="space-y-2">
            <label className="block text-sm font-heading font-semibold text-gray-700">
              LINE Chat Log (.txt) <span className="text-red-500">*</span>
            </label>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleTxtDrop}
              onClick={() => !isSubmitting && txtInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer transition-all duration-200 ${
                txtFile 
                  ? "border-line bg-line/5" 
                  : "border-gray-300 hover:border-line/70 hover:bg-gray-50"
              } ${isSubmitting ? "pointer-events-none opacity-50" : ""}`}
            >
              <input
                ref={txtInputRef}
                type="file"
                accept=".txt"
                onChange={(e) => e.target.files?.[0] && setTxtFile(e.target.files[0])}
                className="hidden"
              />
              {txtFile ? (
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 rounded-full bg-line/10 text-line flex items-center justify-center mx-auto">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="font-heading font-bold text-sm text-gray-800">{txtFile.name}</p>
                    <p className="text-xs text-gray-500 font-sans">{(txtFile.size / 1024).toFixed(1)} KB</p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setTxtFile(null);
                    }}
                    className="text-xs font-sans text-red-500 hover:underline hover:text-red-700 font-semibold"
                  >
                    Change File
                  </button>
                </div>
              ) : (
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mx-auto">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-sans">
                    <span className="font-semibold text-line hover:text-line-dark">Click to upload</span> or drag and drop
                  </div>
                  <p className="text-xs text-gray-400 font-sans">LINE exported chat log text file only (.txt)</p>
                </div>
              )}
            </div>
          </div>

          {/* Media Attachments Upload */}
          <div className="space-y-2">
            <label className="block text-sm font-heading font-semibold text-gray-700">
              Media Attachments (Optional)
            </label>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleMediaDrop}
              onClick={() => !isSubmitting && mediaInputRef.current?.click()}
              className="border-2 border-dashed border-gray-300 hover:border-line/70 hover:bg-gray-50 rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer transition-all duration-200"
            >
              <input
                ref={mediaInputRef}
                type="file"
                multiple
                accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.zip"
                onChange={(e) => {
                  if (e.target.files) {
                    const files = Array.from(e.target.files);
                    setMediaFiles((prev) => [...prev, ...files]);
                  }
                }}
                className="hidden"
              />
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mx-auto">
                  <ImageIcon className="w-6 h-6" />
                </div>
                <div className="text-sm font-sans">
                  <span className="font-semibold text-line hover:text-line-dark">Select files</span> or drag and drop folder
                </div>
                <p className="text-xs text-gray-400 font-sans">Select photos, videos, audio, or document files to associate with chat bubbles</p>
              </div>
            </div>

            {mediaFiles.length > 0 && (
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-gray-500 font-heading font-semibold mb-2">
                  <span>Selected Attachments ({mediaFiles.length} files)</span>
                  <button
                    type="button"
                    onClick={() => setMediaFiles([])}
                    className="text-red-500 hover:underline"
                  >
                    Clear All
                  </button>
                </div>
                <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-lg p-2 divide-y divide-gray-100 bg-gray-50/50">
                  {mediaFiles.map((file, idx) => (
                    <div key={idx} className="flex items-center justify-between py-1.5 text-xs">
                      <span className="font-mono text-gray-700 truncate max-w-[80%]">{file.name}</span>
                      <span className="text-gray-400 font-sans">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </form>

        {/* Footer */}
        <div className="p-6 border-t border-gray-100 bg-gray-50/50 flex flex-col md:flex-row items-center gap-4 justify-between">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 text-line animate-spin" />
                <span className="font-sans font-medium animate-pulse">{progressStatus}</span>
              </>
            ) : (
              txtFile && <span className="font-sans text-xs text-gray-500">Ready to process chat log</span>
            )}
          </div>
          <div className="flex gap-3 w-full md:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="w-full md:w-auto px-5 py-2.5 rounded-lg border border-gray-300 font-heading font-semibold text-sm text-gray-700 bg-white hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting || !txtFile}
              className="w-full md:w-auto px-6 py-2.5 rounded-lg bg-line hover:bg-line-dark text-white font-heading font-semibold text-sm shadow-md shadow-line/20 hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Start Import
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
