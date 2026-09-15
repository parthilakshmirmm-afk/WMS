import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Plus } from 'lucide-react';

interface Option {
  value: string;
  label: string;
  sublabel?: string;
}

interface SearchableSelectProps {
  id?: string;
  options: Option[];
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  isCreatable?: boolean; // If true, allows typing new custom values (combo box)
  dataType?: 'text' | 'number';
}

export default function SearchableSelect({
  id,
  options,
  value,
  onChange,
  placeholder = 'SELECT OPTION...',
  isCreatable = false,
  dataType = 'text'
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [isUserTyping, setIsUserTyping] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Synchronize search text with selected value
  useEffect(() => {
    const selected = options.find(o => o.value === value || o.label === value);
    if (selected) {
      setSearch(selected.label);
    } else if (isCreatable) {
      setSearch(value || '');
    } else {
      setSearch('');
    }
    setIsUserTyping(false);
  }, [value, options, isCreatable]);

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsUserTyping(false);
        // Reset search to match selected value
        const selected = options.find(o => o.value === value || o.label === value);
        if (selected) {
          setSearch(selected.label);
        } else if (isCreatable) {
          setSearch(value || '');
        } else {
          setSearch('');
        }
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [value, options, isCreatable]);

  // Determine which options to show:
  // If user hasn't actively typed (e.g. just focused/opened dropdown or text matches selected), show ALL options
  const selectedOption = options.find(o => o.value === value || o.label === value);
  const isExactSelectedMatch = selectedOption && search.trim().toLowerCase() === selectedOption.label.trim().toLowerCase();

  const filteredOptions = (!isUserTyping || isExactSelectedMatch || !search.trim())
    ? options
    : options.filter(o =>
        o.label.toLowerCase().includes(search.toLowerCase()) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(search.toLowerCase()))
      );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value;
    if (dataType === 'number') {
      val = val.replace(/[^0-9.]/g, ''); // Allow only numbers and decimal
    }
    setSearch(val);
    setIsUserTyping(true);
    setIsOpen(true);
    setHighlightedIndex(0);
    if (isCreatable) {
      onChange(val);
    }
  };

  const handleSelectOption = (opt: Option) => {
    onChange(opt.value);
    setSearch(opt.label);
    setIsUserTyping(false);
    setIsOpen(false);
  };

  const handleInputFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsOpen(true);
    // Auto-select text so typing immediately replaces it or backspace clears it
    e.target.select();
  };

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOpen) {
      setIsOpen(false);
    } else {
      setIsOpen(true);
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else {
        setHighlightedIndex(prev => Math.min(prev + 1, filteredOptions.length - 1));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      if (isOpen && filteredOptions[highlightedIndex]) {
        e.preventDefault();
        handleSelectOption(filteredOptions[highlightedIndex]);
      } else if (isOpen && isCreatable && search.trim()) {
        e.preventDefault();
        onChange(search.trim());
        setIsUserTyping(false);
        setIsOpen(false);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} id={id} className="relative w-full font-sans">
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          placeholder={placeholder.toUpperCase()}
          value={search}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onKeyDown={handleKeyDown}
          className="w-full p-2.5 px-3.5 bg-white border-2 border-slate-950 rounded-xl text-xs font-bold uppercase focus:ring-2 focus:ring-[#F97316] outline-none pr-10 shadow-sm placeholder:text-slate-400 placeholder:font-bold placeholder:uppercase transition-all"
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={handleToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-slate-700 hover:text-slate-950 focus:outline-none transition-transform duration-150"
        >
          <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border-2 border-slate-950 rounded-xl shadow-[4px_4px_0px_#0f172a] max-h-60 overflow-y-auto divide-y divide-slate-100">
          {filteredOptions.length === 0 ? (
            isCreatable && search.trim() ? (
              <div
                onClick={() => {
                  onChange(search.trim());
                  setIsUserTyping(false);
                  setIsOpen(false);
                }}
                className="p-3 text-xs text-[#F97316] hover:bg-orange-50 cursor-pointer font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> USE CUSTOM: "{search.trim().toUpperCase()}"
              </div>
            ) : (
              <div className="p-3.5 text-xs text-slate-400 italic font-bold text-center">NO MATCHES FOUND</div>
            )
          ) : (
            filteredOptions.map((opt, idx) => {
              const isSelected = opt.value === value || (opt.value === '' && !value);
              const isHighlighted = idx === highlightedIndex;
              return (
                <div
                  key={`${opt.value}-${idx}`}
                  onClick={() => handleSelectOption(opt)}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={`p-2.5 px-3 text-xs font-bold cursor-pointer transition-colors flex items-center justify-between ${
                    isSelected
                      ? 'bg-orange-50 text-[#F97316]'
                      : isHighlighted
                      ? 'bg-slate-100 text-slate-950'
                      : 'hover:bg-slate-50 text-slate-900'
                  }`}
                >
                  <div className="truncate pr-2">
                    <div className="uppercase truncate">{opt.label}</div>
                    {opt.sublabel && <div className="text-[10px] text-slate-400 font-normal">{opt.sublabel}</div>}
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-[#F97316] shrink-0" />}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

