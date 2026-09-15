import React, { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown, Check, Plus, X } from 'lucide-react';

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
  clearable?: boolean;
}

export default function SearchableSelect({
  id,
  options,
  value,
  onChange,
  placeholder = 'Select option...',
  isCreatable = false,
  dataType = 'text',
  clearable = true
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  // Synchronize search text with selected value
  useEffect(() => {
    if (isCreatable) {
      const selected = options.find(o => o.value === value || o.label === value);
      setSearch(selected ? selected.label : (value || ''));
    } else {
      const selected = options.find(o => o.value === value || o.label === value);
      setSearch(selected ? selected.label : '');
    }
  }, [value, options, isCreatable]);

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        // Reset search to match selected value
        if (!isCreatable) {
          const selected = options.find(o => o.value === value || o.label === value);
          setSearch(selected ? selected.label : '');
        }
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [value, options, isCreatable]);

  const filteredOptions = options.filter(o =>
    o.label.toLowerCase().includes(search.toLowerCase()) ||
    (o.sublabel && o.sublabel.toLowerCase().includes(search.toLowerCase()))
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value;
    if (dataType === 'number') {
      val = val.replace(/[^0-9.]/g, ''); // Allow only numbers and decimal
    }
    setSearch(val);
    setIsOpen(true);
    if (isCreatable) {
      onChange(val);
    }
  };

  const handleSelectOption = (opt: Option) => {
    onChange(opt.value);
    setSearch(opt.label);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setSearch('');
  };

  return (
    <div ref={containerRef} id={id} className="relative w-full font-sans">
      <div className="relative">
        <input
          type="text"
          placeholder={placeholder}
          value={search}
          onChange={handleInputChange}
          onFocus={() => setIsOpen(true)}
          className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold uppercase focus:ring-2 focus:ring-[#F97316] outline-none pr-14"
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
          {clearable && Boolean(value || search) && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 text-slate-400 hover:text-rose-600 focus:outline-none rounded transition-colors"
              title="Clear selection"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="p-1 text-slate-500 hover:text-slate-950 focus:outline-none"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border-2 border-slate-950 rounded-lg shadow-[4px_4px_0px_#0f172a] max-h-60 overflow-y-auto divide-y divide-slate-100">
          {!isCreatable && (
            <div className="p-2 bg-slate-50 sticky top-0 flex items-center gap-1.5 border-b-2 border-slate-950">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Type to filter list..."
                value={search}
                onChange={handleInputChange}
                className="w-full bg-transparent border-none text-xs font-bold focus:outline-none outline-none"
              />
            </div>
          )}

          {filteredOptions.length === 0 ? (
            isCreatable && search.trim() ? (
              <div
                onClick={() => {
                  onChange(search);
                  setIsOpen(false);
                }}
                className="p-2.5 text-xs text-[#F97316] hover:bg-slate-50 cursor-pointer font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Use custom: "{search}"
              </div>
            ) : (
              <div className="p-3 text-xs text-slate-400 italic font-bold">No matches found</div>
            )
          ) : (
            filteredOptions.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <div
                  key={opt.value}
                  onClick={() => handleSelectOption(opt)}
                  className={`p-2.5 text-xs font-bold cursor-pointer transition-colors flex items-center justify-between ${
                    isSelected ? 'bg-orange-50 text-[#F97316]' : 'hover:bg-slate-50 text-slate-900'
                  }`}
                >
                  <div>
                    <div className="uppercase">{opt.label}</div>
                    {opt.sublabel && <div className="text-[10px] text-slate-400 font-normal">{opt.sublabel}</div>}
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-[#F97316]" />}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
