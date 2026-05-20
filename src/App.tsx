import { useState, useRef, useEffect } from "react";
import { 
  Search, 
  Youtube, 
  FileText, 
  Sparkles, 
  Copy, 
  Check, 
  Download, 
  Loader2, 
  ExternalLink,
  ChevronRight,
  MonitorPlay,
  Languages,
  Clock,
  LogOut,
  User as UserIcon,
  Bookmark,
  Trash2,
  ArrowLeft
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import Markdown from "react-markdown";
import { auth, googleProvider } from "./lib/firebase";
import { signInWithPopup, signOut, onAuthStateChanged, User } from "firebase/auth";
import { SavedTranscript } from "./types";
import { 
  validateConnectionToFirestore, 
  saveVideoTranscript, 
  fetchUserTranscripts, 
  deleteUserTranscript 
} from "./lib/firestore-service";

import SavedLibrary from "./components/SavedLibrary";

type TranscriptData = {
  content: string;
  metadata?: {
    title?: string;
    author?: string;
    videoId?: string;
    videoUrl?: string;
  }
};


export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transcriptData, setTranscriptData] = useState<TranscriptData | null>(null);
  const [formattedTranscript, setFormattedTranscript] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [formatting, setFormatting] = useState(false);

  // Saved library integrations
  const [savedList, setSavedList] = useState<SavedTranscript[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [currentView, setCurrentView] = useState<"extract" | "library">("extract");
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    // Validate connection to Firestore on initial boot
    validateConnectionToFirestore();

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setLoadingUser(false);
      
      if (currentUser) {
        setLoadingSaved(true);
        try {
          const list = await fetchUserTranscripts();
          setSavedList(list);
        } catch (err) {
          console.error("Error loading saved transcripts:", err);
        } finally {
          setLoadingSaved(false);
        }
      } else {
        setSavedList([]);
        setCurrentView("extract");
      }
    });
    return unsubscribe;
  }, []);

  const loadSavedTranscripts = async () => {
    if (!auth.currentUser) return;
    setLoadingSaved(true);
    try {
      const list = await fetchUserTranscripts();
      setSavedList(list);
    } catch (err) {
      console.error("Error refreshing transcripts list:", err);
    } finally {
      setLoadingSaved(false);
    }
  };

  const handleSaveActiveTranscript = async () => {
    if (!user || !transcriptData) return;
    setSaving(true);
    try {
      const videoId = transcriptData.metadata?.videoId || extractVideoId(url) || "unknown";
      const videoUrl = url || `https://www.youtube.com/watch?v=${videoId}`;
      
      await saveVideoTranscript({
        videoId,
        videoUrl,
        title: transcriptData.metadata?.title || "YouTube Video",
        author: transcriptData.metadata?.author || "Channel",
        content: transcriptData.content,
        formattedContent: formattedTranscript || transcriptData.content
      });

      await loadSavedTranscripts();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err: any) {
      console.error("Failed to save transcript:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSaved = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await deleteUserTranscript(id);
      setSavedList(prev => prev.filter(item => item.id !== id));
    } catch (err) {
      console.error("Failed to delete saved transcript:", err);
    }
  };

  const handleSelectSaved = (saved: SavedTranscript) => {
    setTranscriptData({
      content: saved.content,
      metadata: {
        title: saved.title,
        author: saved.author,
        videoId: saved.videoId,
        videoUrl: saved.videoUrl
      }
    });
    setFormattedTranscript(saved.formattedContent || saved.content);
    setUrl(saved.videoUrl);
    setCurrentView("extract");
  };

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };


  const fetchTranscript = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || !user) return;

    setLoading(true);
    setError(null);
    setTranscriptData(null);
    setFormattedTranscript(null);
    setCopied(false);

    try {
      const response = await fetch("/api/transcript", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to fetch transcript");
      }

      const data = await response.json();
      const content = data.content || data.text || "No content found";
      setTranscriptData({
        content,
        metadata: {
          title: data.metadata?.title,
          author: data.metadata?.author,
          videoId: extractVideoId(url)
        }
      });
      
      // Auto-format
      handleFormat(content);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFormat = async (text: string) => {
    setFormatting(true);
    try {
      const response = await fetch("/api/formatTranscript", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: text }),
      });

      if (!response.ok) throw new Error("Failed to format");

      const data = await response.json();
      setFormattedTranscript(data.formattedTranscript);
    } catch (err: any) {
      console.error(err);
      setFormattedTranscript(text); // Fallback to raw text
    } finally {
      setFormatting(false);
    }
  };

  const extractVideoId = (url: string) => {
    const regExp = /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[7].length === 11) ? match[7] : undefined;
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadTranscript = () => {
    if (!transcriptData) return;
    const element = document.createElement("a");
    const file = new Blob([transcriptData.content], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = `transcript-${transcriptData.metadata?.videoId || 'video'}.txt`;
    document.body.appendChild(element);
    element.click();
  };

  return (
    <div className="min-h-screen bg-[#1d1e1f] text-[#E0E0E0] font-sans selection:bg-[#E2FF3B]">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 bg-[#1d1e1f]/80 backdrop-blur-md border-b border-[#3e4044]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-[#E2FF3B] border border-[#3e4044] rounded-lg flex items-center justify-center shadow-[2px_2px_0px_#101010]">
              <Youtube size={18} strokeWidth={2.5} className="text-[#1d1e1f]" />
            </div>
            <span className="font-bold text-xl tracking-tight text-white">chetchy</span>
          </div>
          <div className="flex items-center gap-4 sm:gap-6 text-sm font-medium text-[#A0A0A0]">
            {user && (
              <>
                <button 
                  onClick={() => setCurrentView("extract")}
                  className={`flex items-center gap-1.5 transition-colors font-semibold text-xs sm:text-sm ${currentView === 'extract' ? 'text-[#E2FF3B]' : 'hover:text-white text-[#A0A0A0]'}`}
                >
                  <Search size={14} className="sm:w-4 sm:h-4" />
                  <span>Extract</span>
                </button>
                <button 
                  onClick={() => {
                    setCurrentView("library");
                    loadSavedTranscripts();
                  }}
                  className={`flex items-center gap-1.5 transition-colors font-semibold text-xs sm:text-sm ${currentView === 'library' ? 'text-[#E2FF3B]' : 'hover:text-white text-[#A0A0A0]'}`}
                >
                  <Bookmark size={14} className="sm:w-4 sm:h-4" />
                  <span>Library</span>
                  <span className="bg-[#3e4044] text-white px-2 py-0.5 rounded-full text-[9px] font-bold">
                    {savedList.length}
                  </span>
                </button>
              </>
            )}
            {!user && (
              <>
                <a href="#" className="hover:text-white transition-colors hidden sm:block">Pricing</a>
                <a href="#" className="hover:text-white transition-colors hidden sm:block">Features</a>
              </>
            )}
            {loadingUser ? (
              <Loader2 className="animate-spin text-[#A0A0A0]" size={16} />
            ) : user ? (
              <button onClick={handleSignOut} className="flex items-center gap-1.5 bg-[#3e4044] text-white px-3 py-1.5 rounded-full text-xs font-semibold hover:bg-neutral-700 hover:text-white transition-all whitespace-nowrap">
                <LogOut size={12} />
                <span>Sign Out</span>
              </button>
            ) : (
              <button onClick={handleSignIn} className="bg-white text-[#1d1e1f] px-4 py-2 rounded-full text-xs font-semibold hover:bg-white/90 transition-all whitespace-nowrap">
                Sign In
              </button>
            )}
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-6 py-12">
        <AnimatePresence mode="wait">
          {currentView === "library" ? (
            <SavedLibrary 
              savedList={savedList}
              loadingSaved={loadingSaved}
              onSelect={handleSelectSaved}
              onDelete={async (id) => {
                await deleteUserTranscript(id);
                setSavedList(prev => prev.filter(item => item.id !== id));
              }}
              onClose={() => setCurrentView("extract")}
            />
          ) : (
            <motion.div
              key="extract"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-12"
            >
              {/* Hero Section */}
        <div className="text-center mb-12">
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-5xl sm:text-6xl font-bold tracking-tight mb-6 leading-[0.9] text-white"
          >
            Turn videos into <br />
            <span className="text-[#A0A0A0]">knowledge</span> in seconds.
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-lg text-[#A0A0A0] max-w-xl mx-auto"
          >
            Get instant AI-powered transcripts and deep summaries from any YouTube video. No ads, no fluff, just the info you need.
          </motion.p>
        </div>

        {/* Input Area */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="relative max-w-2xl mx-auto mb-16"
        >
          <form onSubmit={fetchTranscript} className="relative group">
            <div className="absolute inset-0 bg-[#E2FF3B] rounded-2xl blur-lg transition-transform duration-500 opacity-0 group-focus-within:opacity-20"></div>
            <div className="relative flex items-center bg-[#2a2b2e] border-2 border-[#3e4044] rounded-2xl p-2 shadow-[8px_8px_0px_#101010] group-focus-within:translate-x-[-2px] group-focus-within:translate-y-[-2px] group-focus-within:shadow-[10px_10px_0px_#101010] transition-all duration-300">
              <div className="pl-4 text-[#A0A0A0]">
                <Search size={22} />
              </div>
              <input 
                type="text" 
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="Paste YouTube video URL here..."
                className="flex-1 bg-transparent border-none outline-none px-4 py-3 text-lg font-medium placeholder:text-[#A0A0A0]/40 text-white"
              />
              <button 
                type="submit"
                disabled={loading || !url.trim()}
                className="bg-white text-[#1d1e1f] px-6 py-3 rounded-xl flex items-center gap-2 font-bold hover:bg-[#E0E0E0] transition-all disabled:opacity-50 disabled:cursor-not-allowed group"
              >
                {loading ? (
                  <Loader2 className="animate-spin" size={20} />
                ) : (
                  <>
                    <span>Extract</span>
                    <ChevronRight size={18} className="group-hover:translate-x-0.5 transition-transform" />
                  </>
                )}
              </button>
            </div>
          </form>
          {error && (
            <motion.p 
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 text-center text-red-500 font-medium text-sm"
            >
              {error}
            </motion.p>
          )}
        </motion.div>

        {/* Results Area */}
        <AnimatePresence mode="wait">
          {!user && !loading && !transcriptData && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-20 bg-[#2a2b2e] border-2 border-[#3e4044] rounded-3xl"
            >
              <h2 className="text-2xl font-bold text-white mb-4">Sign in to start</h2>
              <p className="text-[#A0A0A0] mb-8">You need to sign in to fetch and view video transcripts.</p>
              <button 
                onClick={handleSignIn} 
                className="bg-white text-[#1d1e1f] px-8 py-3 rounded-full font-bold hover:bg-white/90 transition-all"
              >
                Sign In
              </button>
            </motion.div>
          )}
          
          {transcriptData && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-8"
            >
              {/* Video Info Card */}
              <div className="bg-[#2a2b2e] border-2 border-[#3e4044] rounded-2xl p-6 shadow-[4px_4px_0px_#101010] flex flex-col sm:flex-row gap-6">
                {transcriptData.metadata?.videoId && (
                  <div className="w-full sm:w-48 aspect-video bg-[#101010] rounded-xl overflow-hidden relative group shrink-0">
                    <img 
                      src={`https://img.youtube.com/vi/${transcriptData.metadata.videoId}/mqdefault.jpg`}
                      alt="Thumbnail"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-[#E2FF3B]/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <MonitorPlay className="text-white" size={32} />
                    </div>
                  </div>
                )}
                <div className="flex-1 flex flex-col justify-center">
                  <div className="flex items-center gap-2 text-[10px] font-bold text-[#A0A0A0] uppercase tracking-widest mb-1">
                    <Youtube size={12} />
                    <span>YouTube Video</span>
                  </div>
                  <h2 className="text-2xl font-bold leading-tight mb-2 text-white">
                    {transcriptData.metadata?.title || "Video Transcript"}
                  </h2>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#A0A0A0]">
                    <div className="flex items-center gap-1.5">
                      <Languages size={14} className="text-[#A0A0A0]" />
                      <span>English</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock size={14} className="text-[#A0A0A0]" />
                      <span>Full transcript ready</span>
                    </div>
                    <a 
                      href={url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-white hover:underline flex items-center gap-1"
                    >
                      <ExternalLink size={12} />
                      View on YouTube
                    </a>
                  </div>
                </div>
              </div>

              {/* Transcript Display */}
              <div className="bg-[#2a2b2e] border-2 border-[#3e4044] rounded-3xl overflow-hidden shadow-[8px_8px_0px_#101010] p-8 sm:p-10 min-h-[400px]">
                <div className="relative">
                  <div className="absolute top-0 right-0 flex items-center gap-2">
                    {user && (
                      <button 
                        onClick={handleSaveActiveTranscript}
                        disabled={saving || savedList.some(item => item.videoId === (transcriptData.metadata?.videoId || extractVideoId(url)))}
                        className={`p-2 border border-[#3e4044] rounded-lg transition-colors flex items-center justify-center ${
                          savedList.some(item => item.videoId === (transcriptData.metadata?.videoId || extractVideoId(url)))
                            ? "bg-[#E2FF3B] text-[#1d1e1f] cursor-default"
                            : saveSuccess 
                              ? "bg-green-600 text-white cursor-default"
                              : "bg-[#1d1e1f] hover:bg-[#E2FF3B] hover:text-[#1d1e1f] text-white"
                        }`}
                        title={
                          savedList.some(item => item.videoId === (transcriptData.metadata?.videoId || extractVideoId(url)))
                            ? "Saved in Library"
                            : saveSuccess 
                              ? "Successfully Saved!"
                              : "Save Transcript to Library"
                        }
                      >
                        {saving ? (
                          <Loader2 size={16} className="animate-spin text-white" />
                        ) : savedList.some(item => item.videoId === (transcriptData.metadata?.videoId || extractVideoId(url))) ? (
                          <Check size={16} className="text-[#1d1e1f] font-bold" />
                        ) : (
                          <Bookmark size={16} />
                        )}
                      </button>
                    )}

                    <button 
                      onClick={() => copyToClipboard(formattedTranscript || transcriptData.content)}
                      className="p-2 bg-[#1d1e1f] border border-[#3e4044] rounded-lg hover:bg-[#E2FF3B] hover:text-[#1d1e1f] transition-colors group"
                      title="Copy to clipboard"
                    >
                      {copied ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
                    </button>
                    <button 
                      onClick={downloadTranscript}
                      className="p-2 bg-[#1d1e1f] border border-[#3e4044] rounded-lg hover:bg-[#E2FF3B] hover:text-[#1d1e1f] transition-colors"
                      title="Download as .txt"
                    >
                      <Download size={16} />
                    </button>
                  </div>
                  
                  {formatting ? (
                    <div className="flex flex-col items-center justify-center h-48 text-[#A0A0A0] gap-4">
                      <Loader2 className="animate-spin" size={32} />
                      <p className="font-semibold text-sm animate-pulse">Gemini is structuring the transcript...</p>
                    </div>
                  ) : (
                    <div className="markdown-body">
                      <Markdown>{formattedTranscript || transcriptData.content}</Markdown>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Empty State / Benefits */}
        {!transcriptData && !loading && (
          <div className="grid sm:grid-cols-3 gap-8 mt-24">
            {[
              { icon: Sparkles, title: "AI-Powered", desc: "Summaries powered by Google Gemini for pixel-perfect accuracy." },
              { icon: Clock, title: "Speedy Fast", desc: "Get full transcripts within seconds of pasting your YouTube URL." },
              { icon: Languages, title: "Multi-language", desc: "Works with videos in any language with full translation support." }
            ].map((item, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + i * 0.1 }}
                className="bg-[#2a2b2e] border-2 border-[#3e4044] p-6 rounded-2xl shadow-[4px_4px_0px_#101010]"
              >
                <div className="w-10 h-10 bg-[#E2FF3B] border-2 border-[#3e4044] rounded-xl flex items-center justify-center mb-4 shadow-[2px_2px_0px_#101010]">
                  <item.icon size={20} className="text-[#1d1e1f]" />
                </div>
                <h3 className="font-bold text-lg mb-2 text-white">{item.title}</h3>
                <p className="text-xs text-[#A0A0A0] leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#3e4044]/5 py-12 mt-24 text-center">
        <p className="text-sm font-bold text-[#A0A0A0]/40">
          Built with ⚡️ by Chetchymon — © 2026
        </p>
      </footer>
    </div>
  );
}
