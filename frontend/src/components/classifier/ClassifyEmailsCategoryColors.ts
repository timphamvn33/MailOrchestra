export const categoryColors: Record<string, string> = {
  // Personal inbox labels
  "action_required / urgent": "bg-red-100 text-red-700 border-red-200",
  billing: "bg-emerald-100 text-emerald-700 border-emerald-200",
  "security / account": "bg-cyan-100 text-cyan-800 border-cyan-200",
  "work / projects": "bg-indigo-100 text-indigo-700 border-indigo-200",
  "orders / shipping": "bg-sky-100 text-sky-700 border-sky-200",
  newsletters: "bg-teal-100 text-teal-700 border-teal-200",
  promotions: "bg-slate-100 text-slate-700 border-slate-200",
  "social / community": "bg-purple-100 text-purple-700 border-purple-200",
  "scam / spam": "bg-amber-100 text-amber-800 border-amber-200",

  // Team / business labels
  "sales / lead": "bg-lime-100 text-lime-800 border-lime-200",
  support: "bg-blue-100 text-blue-700 border-blue-200",
  "refunds / cancellations": "bg-rose-100 text-rose-700 border-rose-200",
  "legal / compliance": "bg-stone-100 text-stone-700 border-stone-200",
  "recruiting / hr": "bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200",

  // Legacy single-word keys & fallback
  urgent: "bg-red-100 text-red-700 border-red-200",
  scam: "bg-amber-100 text-amber-800 border-amber-200",
  appointment: "bg-blue-100 text-blue-700 border-blue-200",
  work: "bg-indigo-100 text-indigo-700 border-indigo-200",
  personal: "bg-purple-100 text-purple-700 border-purple-200",
  promotion: "bg-slate-100 text-slate-700 border-slate-200",
  other: "bg-gray-100 text-gray-700 border-gray-200",
};

export function getCategoryColor(category: string): string {
  return categoryColors[category.trim().toLowerCase()] ?? categoryColors.other;
}
