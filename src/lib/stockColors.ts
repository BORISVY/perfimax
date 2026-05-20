export const PAINT_COLORS = [
  { value: 'branca', label: 'Branca', bg: 'bg-gray-100', text: 'text-gray-800', badgeBg: 'bg-gray-300 text-gray-900' },
  { value: 'preta', label: 'Preta', bg: 'bg-gray-900', text: 'text-white', badgeBg: 'bg-gray-900 text-white' },
  { value: 'amadeirado', label: 'Amadeirado', bg: 'bg-amber-50', text: 'text-amber-900', badgeBg: 'bg-amber-600 text-white' },
  { value: 'natural', label: 'Natural', bg: 'bg-stone-100', text: 'text-stone-800', badgeBg: 'bg-stone-500 text-white' },
  { value: 'preto_microtexturizado', label: 'Preto Micro.', bg: 'bg-zinc-800', text: 'text-zinc-100', badgeBg: 'bg-zinc-800 text-zinc-100' },
];

export const colorLabel = (v: string) => PAINT_COLORS.find(c => c.value === v)?.label || v;
