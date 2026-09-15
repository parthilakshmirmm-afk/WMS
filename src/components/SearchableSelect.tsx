import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Plus } from 'lucide-react';

export interface Option {
  value: string;
  label: string;
  sublabel?: string;
}

export interface SearchableSelectProps {
  id?: string;
  options: Option[];
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  isCreatable?: boolean;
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
  const [isTyping, setIsTyping] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Synchronize search text with selected value when value/options change from outside
  useEffect(() => {
    if (!value) {
      setSearch('');
    } else {
      const selected = options.find(o => (o.value && o.value === value) || (o.label && o.label === value));
      if (selected && selected.value !== '') {
        setSearch(selected.label);
      } else if (isCreatable) {
        setSearch(value);
      } else {
        setSearch('');
      }
    }
    setIsTyping(false);
  }, [value, options, isCreatable]);

  // Click outside listener: close dropdown and commit if typing in creatable mode
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        if (isTyping) {
          setIsTyping(false);
          const trimmed = search.trim();
          if (isCreatable) {
            if (trimmed) {
              const matched = options.find(
                o => (o.label && o.label.toLowerCase() === trimmed.toLowerCase()) ||
                     (o.value && o.value.toLowerCase() === trimmed.toLowerCase())
              );
              if (matched) {
                onChange(matched.value);
                if (matched.value === '') {
                  setSearch('');
                } else {
                  setSearch(matched.label);
                }
              } else {
                onChange(trimmed);
                setSearch(trimmed);
              }
            } else {
              onChange('');
              setSearch('');
            }
          } else {
            // Not creatable: revert to currently selected option label or blank
            const selected = options.find(o => (o.value && o.value === value) || (o.label && o.label === value));
            setSearch(selected && selected.value !== '' ? selected.label : '');
          }
        }
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [value, options, isCreatable, isTyping, search, onChange]);

  // Filtering logic:
  // When isTyping is true and user entered text, filter by search query
  // When dropdown is simply opened without typing, display all options
  const query = search.trim().toLowerCase();
  const shouldFilter = isTyping && query.length > 0;

  const filteredOptions = shouldFilter
    ? options.filter(o => {
        // If this is the none/empty option, only include if user explicitly typed "none"
        if (!o.value && o.label.includes('--')) {
          return o.label.toLowerCase().includes(query);
        }
        const labelMatch = o.label.toLowerCase().includes(query);
        const sublabelMatch = o.sublabel ? o.sublabel.toLowerCase().includes(query) : false;
        const valueMatch = o.value ? o.value.toLowerCase().includes(query) : false;
        return labelMatch || sublabelMatch || valueMatch;
      })
    : options;

  // Check if search query exactly matches an existing option
  const hasExactMatch = query.length > 0 && filteredOptions.some(
    o => o.label.toLowerCase() === query || (o.value && o.value.toLowerCase() === query)
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value;
    if (dataType === 'number') {
      val = val.replace(/[^0-9.]/g, '');
    }
    setSearch(val);
    setIsTyping(true);
    setIsOpen(true);
    setHighlightedIndex(0);
  };

  const handleSelectOption = (opt: Option) => {
    onChange(opt.value);
    if (!opt.value) {
      setSearch('');
    } else {
      setSearch(opt.label);
    }
    setIsTyping(false);
    setIsOpen(false);
  };

  const handleCustomCommit = (customVal: string) => {
    const trimmed = customVal.trim();
    onChange(trimmed);
    setSearch(trimmed);
    setIsTyping(false);
    setIsOpen(false);
  };

  const handleInputFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsOpen(true);
    setIsTyping(false);
    e.target.select();
  };

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOpen) {
      setIsOpen(false);
      setIsTyping(false);
    } else {
      setIsOpen(true);
      setIsTyping(false);
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setIsTyping(false);
      } else {
        setHighlightedIndex(prev => Math.min(prev + 1, filteredOptions.length - 1));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      if (isOpen) {
        e.preventDefault();
        if (filteredOptions.length > 0 && filteredOptions[highlightedIndex]) {
          handleSelectOption(filteredOptions[highlightedIndex]);
        } else if (isCreatable && search.trim()) {
          handleCustomCommit(search.trim());
        }
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setIsTyping(false);
      // Revert search
      const selected = options.find(o => (o.value && o.value === value) || (o.label && o.label === value));
      setSearch(selected && selected.value !== '' ? selected.label : (isCreatable ? value : ''));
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
                onClick={() => handleCustomCommit(search.trim())}
                className="p-3 text-xs text-[#F97316] hover:bg-orange-50 cursor-pointer font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> USE CUSTOM: "{search.trim().toUpperCase()}"
              </div>
            ) : (
              <div className="p-3.5 text-xs text-slate-400 italic font-bold text-center">NO MATCHES FOUND</div>
            )
          ) : (
            <>
              {filteredOptions.map((opt, idx) => {
                const isSelected = opt.value
                  ? (opt.value === value || opt.label === value)
                  : !value;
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
                      {opt.sublabel && (
                        <div className="text-[10px] text-slate-400 font-normal">{opt.sublabel}</div>
                      )}
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-[#F97316] shrink-0" />}
                  </div>
                );
              })}

              {/* If creatable, user typed something, and it doesn't match any option exactly, allow creating custom */}
              {isCreatable && search.trim() && !hasExactMatch && (
                <div
                  onClick={() => handleCustomCommit(search.trim())}
                  className="p-2.5 px-3 text-xs text-[#F97316] hover:bg-orange-50 cursor-pointer font-bold flex items-center gap-1.5 border-t border-slate-100"
                >
                  <Plus className="w-3.5 h-3.5" /> USE CUSTOM: "{search.trim().toUpperCase()}"
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
