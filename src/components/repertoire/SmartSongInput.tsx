import React, { useState, useRef, useEffect } from "react";
import { Search, Upload, Type, Music, Loader2 } from "lucide-react";
import type { SongItem } from "../../types/repertoire";
import { searchSong, searchSongInCategory, uploadSongForRepertoire } from "../../api/song.api";

interface SmartSongInputProps {
    onAddSong: (song: SongItem) => void;
    onUpdateSong?: (id: string, updates: Partial<SongItem>) => void;
    category: string;
}

const SmartSongInput: React.FC<SmartSongInputProps> = ({ onAddSong, onUpdateSong, category }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [usedGlobalFallback, setUsedGlobalFallback] = useState(false);
    const [defaultSuggestions, setDefaultSuggestions] = useState<any[] | null>(null);

    const dropdownRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target as Node) &&
                inputRef.current &&
                !inputRef.current.contains(event.target as Node)
            ) {
                setIsOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    // Reset cached suggestions if section category changes
    useEffect(() => {
        setDefaultSuggestions(null);
    }, [category]);

    // Load 5 category suggestions when dropdown opens before user types
    useEffect(() => {
        if (!isOpen || searchTerm.trim()) return;
        if (defaultSuggestions !== null) {
            setSearchResults(defaultSuggestions);
            const hasInCategory = defaultSuggestions.some(
                (s) => (s.category || "").toLowerCase() === category.trim().toLowerCase()
            );
            setUsedGlobalFallback(defaultSuggestions.length > 0 && !hasInCategory);
            return;
        }

        let cancelled = false;
        const loadSuggestions = async () => {
            setLoading(true);
            try {
                const res = await searchSongInCategory("", category);
                const list: any[] = Array.isArray(res.data) ? res.data.slice(0, 5) : [];
                if (cancelled) return;
                setDefaultSuggestions(list);
                setSearchResults(list);
                const hasInCategory = list.some(
                    (s) => (s.category || "").toLowerCase() === category.trim().toLowerCase()
                );
                setUsedGlobalFallback(list.length > 0 && !hasInCategory);
            } catch (err) {
                console.error("Failed to load category suggestions", err);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        void loadSuggestions();
        return () => {
            cancelled = true;
        };
    }, [isOpen, searchTerm, category, defaultSuggestions]);

    // Debounced search: category first, fallback to whole library when no match in category
    useEffect(() => {
        const trimmed = searchTerm.trim();
        if (!trimmed) return;

        let cancelled = false;
        const delayDebounce = setTimeout(async () => {
            setLoading(true);
            try {
                const res = await searchSongInCategory(trimmed, category);
                let list: any[] = Array.isArray(res.data) ? res.data : [];
                let fellBack = false;

                // Safety fallback: if backend returns empty for this category, search whole library
                if (list.length === 0) {
                    const globalRes = await searchSong(trimmed);
                    list = Array.isArray(globalRes.data) ? globalRes.data.slice(0, 15) : [];
                    fellBack = list.length > 0;
                } else {
                    const anyInCategory = list.some(
                        (s) => (s.category || "").toLowerCase() === category.trim().toLowerCase()
                    );
                    fellBack = !anyInCategory;
                }

                if (cancelled) return;
                setSearchResults(list);
                setUsedGlobalFallback(fellBack);
            } catch (err) {
                console.error("Failed to search songs", err);
            } finally {
                if (!cancelled) setLoading(false);
            }
        }, 300);

        return () => {
            cancelled = true;
            clearTimeout(delayDebounce);
        };
    }, [searchTerm, category]);

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        // Reset so same file can be re-selected after an error
        e.target.value = "";

        const displayName = file.name.replace(/\.[^/.]+$/, "");

        // Add a loading placeholder immediately
        const tempId = crypto.randomUUID();
        onAddSong({
            id: tempId,
            title: displayName,
            source: "uploaded",
            uploading: true,
        });
        setIsOpen(false);
        setSearchTerm("");

        try {
            const res = await uploadSongForRepertoire(displayName, file);
            const { id: song_id, pdf_sheet } = res.data;
            if (onUpdateSong) {
                onUpdateSong(tempId, { song_id, uri: pdf_sheet, uploading: false });
            }
        } catch (err) {
            console.error("Failed to upload PDF to Cloudinary", err);
            if (onUpdateSong) {
                onUpdateSong(tempId, { uploading: false, uploadError: true });
            }
        }
    };


    const handleManualEntry = () => {
        if (searchTerm.trim()) {
            onAddSong({
                id: crypto.randomUUID(),
                title: searchTerm,
                source: "typed",
            });
            setIsOpen(false);
            setSearchTerm("");
        }
    };

    const handleSelectSong = (song: any) => {
        onAddSong({
            id: song.id,
            title: song.name, // Mapping API 'name' to 'title'
            source: "existing",
        });
        setIsOpen(false);
        setSearchTerm("");
    }

    return (
        <div className="relative w-full">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                    ref={inputRef}
                    type="text"
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none transition-all"
                    placeholder="Search song or type to add custom..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onFocus={() => setIsOpen(true)}
                />
                {loading && (
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                        <Loader2 className="w-4 h-4 text-red-500 animate-spin" />
                    </div>
                )}
            </div>

            {isOpen && (
                <div
                    ref={dropdownRef}
                    className="absolute z-30 w-full mt-2 bg-white rounded-lg shadow-xl border border-gray-100 overflow-hidden"
                >
                    {/* Action Buttons */}
                    <div className="p-2 border-b border-gray-100 grid grid-cols-2 gap-2">
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            className="flex items-center justify-center space-x-2 px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-md transition-colors text-sm font-medium"
                        >
                            <Upload className="w-4 h-4" />
                            <span>Upload PDF</span>
                        </button>
                        <input
                            type="file"
                            ref={fileInputRef}
                            className="hidden"
                            accept="application/pdf"
                            onChange={handleFileUpload}
                        />

                        <button
                            onClick={handleManualEntry}
                            disabled={!searchTerm}
                            className={`flex items-center justify-center space-x-2 px-3 py-2 rounded-md transition-colors text-sm font-medium ${searchTerm
                                ? "bg-gray-100 hover:bg-gray-200 text-gray-700 cursor-pointer"
                                : "bg-gray-50 text-gray-400 cursor-not-allowed"
                                }`}
                        >
                            <Type className="w-4 h-4" />
                            <span>Add as Text</span>
                        </button>
                    </div>

                    {/* Search Results */}
                    <div className="max-h-72 overflow-y-auto">
                        <div className="px-3 py-2 text-[11px] font-semibold text-gray-500 uppercase tracking-wider flex items-center justify-between gap-2 bg-gray-50/70 border-b border-gray-100">
                            <span className="truncate">
                                {loading && searchResults.length === 0
                                    ? "Searching..."
                                    : searchResults.length === 0
                                    ? searchTerm.trim()
                                        ? "No existing songs found"
                                        : "No songs yet"
                                    : searchTerm.trim()
                                    ? usedGlobalFallback
                                        ? `No match in ${category} · All library`
                                        : `Matches in ${category}`
                                    : usedGlobalFallback
                                    ? "Suggested from library"
                                    : `Suggested in ${category}`}
                            </span>
                            {searchResults.length > 0 && (
                                <span className="text-[10px] font-medium text-gray-400 shrink-0">
                                    {searchResults.length}
                                </span>
                            )}
                        </div>
                        {searchResults.map((song) => {
                            const isOtherCategory =
                                Boolean(song.category) &&
                                song.category.trim().toLowerCase() !== category.trim().toLowerCase();
                            return (
                                <button
                                    key={song.id}
                                    onClick={() => handleSelectSong(song)}
                                    className="w-full flex items-center justify-between gap-3 px-4 py-3 hover:bg-red-50 transition-colors text-left group"
                                >
                                    <div className="flex items-center min-w-0">
                                        <div className="p-2 bg-gray-100 rounded-full mr-3 text-gray-500 group-hover:text-red-500 group-hover:bg-white transition-colors shrink-0">
                                            <Music className="w-4 h-4" />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="text-sm font-medium text-gray-900 group-hover:text-red-700 truncate">
                                                {song.name}
                                            </div>
                                            <div className="text-xs text-gray-500 truncate">
                                                {song.artist || "Unknown Artist"}
                                            </div>
                                        </div>
                                    </div>
                                    {song.category && (
                                        <span
                                            className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded shrink-0 ${
                                                isOtherCategory
                                                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                                                    : "bg-red-50 text-red-600 border border-red-100"
                                            }`}
                                        >
                                            {song.category}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
};

export default SmartSongInput;
