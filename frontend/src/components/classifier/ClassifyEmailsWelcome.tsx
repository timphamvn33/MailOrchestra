import { type ChangeEvent, useState } from "react";

type Audience = "personal" | "team";

interface ClassificationCategory {
  label: string;
  description: string;
}

const CLASSIFICATION_CATEGORIES: Record<Audience, ClassificationCategory[]> = {
  personal: [
    {
      label: "action_required / urgent",
      description: "Direct questions, approvals, or deadlines that need a reply soon.",
    },
    {
      label: "billing",
      description:
        "Invoices, receipts, bank or card statements, payment confirmations, and subscription renewals.",
    },
    {
      label: "security / account",
      description: "One-time passcodes, password resets, login alerts, and policy updates.",
    },
    {
      label: "work / projects",
      description: "Colleague threads, code reviews, meeting invites, and status updates.",
    },
    {
      label: "orders / shipping",
      description: "Purchase confirmations, tracking numbers, and delivery notices.",
    },
    {
      label: "newsletters",
      description: "Digests, blogs, and subscribed updates meant for later reading.",
    },
    {
      label: "promotions",
      description: "Sales, coupons, product launches, and marketing blasts.",
    },
    {
      label: "social / community",
      description: "Forum replies, neighborhood digests, and social notifications.",
    },
    {
      label: "scam / spam",
      description: "Phishing attempts, spoofed senders, and unsolicited bulk mail.",
    },
  ],
  team: [
    {
      label: "sales / lead",
      description: "Pricing questions, demo requests, and partnership outreach.",
    },
    {
      label: "support",
      description: "Bug reports, how-to questions, and troubleshooting tickets.",
    },
    {
      label: "refunds / cancellations",
      description: "Return requests, disputed charges, and plan downgrades.",
    },
    {
      label: "legal / compliance",
      description: "Contracts, NDAs, privacy requests, and vendor reviews.",
    },
    {
      label: "recruiting / hr",
      description: "Job applications, interview scheduling, and onboarding notes.",
    },
  ],
};

export interface EmailClassifierWelcomeProps {
  suggestions?: string[];
  setPrompt: (prompt: string) => void;
  onSubmit?: (prompt: string) => void | Promise<void>;
  isSubmitting?: boolean;
}

export function EmailClassifierWelcome({
  suggestions = [],
  setPrompt,
  onSubmit,
  isSubmitting = false,
}: EmailClassifierWelcomeProps) {
  const [audience, setAudience] = useState<Audience | "">("");
  const [selectedCategory, setSelectedCategory] = useState<string>("");

  const categories = audience ? CLASSIFICATION_CATEGORIES[audience] : [];

  const handleAudienceChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setAudience(e.target.value as Audience | "");
    setSelectedCategory("");
  };

  const handleCategoryChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const label = e.target.value;
    setSelectedCategory(label);

    const match = categories.find((item) => item.label === label);
    if (!match || isSubmitting) return;

    const scopeLabel = audience === "personal" ? "personal inbox" : "team / business inbox";
    const nextPrompt = `Find emails in my ${scopeLabel} matching "${match.label}" (${match.description}).`;

    setPrompt(nextPrompt);
    void onSubmit?.(nextPrompt);
  };

  return (
    <div className="max-w-2xl rounded-2xl rounded-tl-sm border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">
      <p>
        Hi! Tell me how you would like to organize your emails. I can classify them by intent,
        topic, urgency, billing, or possible scam risk.
      </p>

      <div className="mt-3 space-y-3">
        <div>
          <label htmlFor="classification-audience" className="block font-medium text-slate-900">
            Classify emails for
          </label>
          <select
            id="classification-audience"
            value={audience}
            onChange={handleAudienceChange}
            disabled={isSubmitting}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
          >
            <option value="">Select inbox type (optional)</option>
            <option value="personal">Personal inbox</option>
            <option value="team">Team / business</option>
          </select>
        </div>

        {audience && (
          <div>
            <label htmlFor="classification-category" className="block font-medium text-slate-900">
              Classification category
            </label>
            <select
              id="classification-category"
              value={selectedCategory}
              onChange={handleCategoryChange}
              disabled={isSubmitting}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
            >
              <option value="">Select a category (optional)</option>
              {categories.map((category) => (
                <option key={category.label} value={category.label}>
                  {category.label} — {category.description}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <p className="mt-3 font-medium text-slate-900">Try a prompt:</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => setPrompt(suggestion)}
            className="rounded-full border border-indigo-200 px-3 py-1 text-left text-xs font-medium text-indigo-700 hover:bg-indigo-50"
          >
            {suggestion}
          </button>
        ))}
      </div>
    </div>
  );
}
