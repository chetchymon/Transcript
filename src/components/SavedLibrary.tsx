import { useState } from "react";
import { 
  Search, 
  Trash2, 
  Youtube, 
  Clock, 
  ExternalLink, 
  FileText, 
  ArrowLeft,
  Loader2,
  Sparkles
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { SavedTranscript } from "../types";

interface SavedLibraryProps {
  savedList: SavedTranscript[];
  loadingSaved: boolean;
  onSelect: (transcript: SavedTranscript) => void;
  onDelete: (id: string) => Promise<void>;
  onClose: () => void;
}

export default function SavedLibrary({
  savedList,
  loadingSaved,
  onSelect,
  onDelete,
  onClose
}: SavedLibraryProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Filter list by title, author or channel
  const filteredList = savedList.filter(item => {
    const term = searchTerm.toLowerCase();
    return (
      item.title.toLowerCase().includes(term) ||
      item.author.toLowerCase().includes(term) ||
      item.content.toLowerCase().includes(term)
    );
  });

  const handleDeleteClick = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to remove this transcript from your library?")) {
      return;
    }
    setDeletingId(id);
    try {
      await onDelete(id);
    } catch (err) {
      console.error(err);
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return "Recently saved";
    // Handled with firestore Timestamp object checking
    const date = timestamp?.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
    return date.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 15 }}
      className="space-y-8"
    >
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#3e4044]">
        <div className="flex items-center gap-3">
          <button 
            onClick={onClose}
            className="p-2 hover:bg-[#2a2b2e] border-2 border-[#3e4044] rounded-xl text-[#A0A0A0] hover:text-white transition-all shadow-[2px_2px_0px_#101010]"
            title="Go back to extract"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h2 className="text-3xl font-bold text-white tracking-tight">Your Saved Library</h2>
            <p className="text-xs text-[#A0A0A0] mt-0.5">
              Access and search saved video transcripts ({savedList.length} items)
            </p>
          </div>
        </div>

        {/* Search bar helper in memory */}
        {savedList.length > 0 && (
          <div className="relative w-full sm:w-72">
            <input 
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search saved videos..."
              className="w-full bg-[#2a2b2e] border-2 border-[#3e4044] rounded-xl pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-[#E2FF3B] transition-colors"
            />
            <div className="absolute left-3 top-2.5 text-[#A0A0A0]">
              <Search size={16} />
            </div>
          </div>
        )}
      </div>

      {loadingSaved ? (
        <div className="flex flex-col items-center justify-center py-20 text-[#A0A0A0] gap-4">
          <Loader2 className="animate-spin text-[#E2FF3B]" size={40} />
          <p className="font-semibold text-sm">Loading your saved library...</p>
        </div>
      ) : filteredList.length === 0 ? (
        <div className="text-center py-20 bg-[#2a2b2e] border-2 border-[#3e4044] rounded-3xl p-8">
          <div className="w-16 h-16 bg-[#1d1e1f] border-2 border-[#3e4044] rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-[4px_4px_0px_#101010]">
            <Sparkles size={28} className="text-[#E2FF3B]" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">
            {searchTerm ? "No search results match" : "Library is empty"}
          </h3>
          <p className="text-[#A0A0A0] text-sm max-w-md mx-auto mb-8">
            {searchTerm 
              ? "We couldn't find any saved videos matching those keywords. Try different keywords or terms." 
              : "Paste YouTube links on the extract page and click 'Save to Library' to safely store transcripts and formatted summaries for offline recall."
            }
          </p>
          {!searchTerm && (
            <button 
              onClick={onClose}
              className="bg-white text-[#1d1e1f] px-6 py-2.5 rounded-full text-sm font-bold hover:bg-white/90 transition-all shadow-[2px_2px_0px_#101010]"
            >
              Start extracting
            </button>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          <AnimatePresence mode="popLayout">
            {filteredList.map((item) => (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.2 }}
                onClick={() => onSelect(item)}
                className="bg-[#2a2b2e] border-2 border-[#3e4044] rounded-2xl p-5 hover:border-[#E2FF3B] transition-colors cursor-pointer relative group flex flex-col justify-between shadow-[4px_4px_0px_#101010] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_#101010] duration-300"
              >
                <div>
                  {/* Thumbnail Row */}
                  <div className="aspect-video bg-[#101010] rounded-xl overflow-hidden mb-4 relative">
                    <img 
                      src={`https://img.youtube.com/vi/${item.videoId}/mqdefault.jpg`}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2 left-2 px-2 py-1 bg-black/80 rounded text-[9px] font-bold text-[#E2FF3B] flex items-center gap-1">
                      <Youtube size={10} />
                      <span>YouTube</span>
                    </div>
                  </div>

                  <h4 className="font-bold text-white leading-tight mb-1 text-lg group-hover:text-[#E2FF3B] transition-colors line-clamp-2">
                    {item.title}
                  </h4>
                  <p className="text-xs text-[#A0A0A0] font-medium mb-3">
                    By {item.author}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-[#3e4044] pt-4 mt-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#A0A0A0]/80">
                    <Clock size={12} />
                    <span>{formatDate(item.createdAt)}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button 
                      onClick={(e) => handleDeleteClick(e, item.id)}
                      disabled={deletingId === item.id}
                      className="p-1.5 bg-[#1d1e1f] border border-[#3e4044] rounded-lg text-red-400 hover:text-white hover:bg-red-500 transition-colors"
                      title="Remove from library"
                    >
                      {deletingId === item.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Trash2 size={14} />
                      )}
                    </button>
                    <button 
                      className="bg-white/10 text-white hover:bg-[#E2FF3B] hover:text-[#1d1e1f] px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1"
                    >
                      <FileText size={12} />
                      <span>Read</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
}
