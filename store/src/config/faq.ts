import { brand } from "@/config/brand";

/** Icon names map to Lucide icons in components/ui/Accordion.tsx. */
export type FaqIcon =
  | "file"
  | "sparkles"
  | "book"
  | "phone"
  | "education"
  | "download"
  | "user"
  | "coins"
  | "lock"
  | "tag"
  | "refund"
  | "infinity"
  | "cancel"
  | "library";

export interface FaqItem {
  q: string;
  a: string;
  icon?: FaqIcon;
}

export const faqGroups: { title: string; items: FaqItem[] }[] = [
  {
    title: "The books",
    items: [
      {
        icon: "file",
        q: "What exactly am I buying?",
        a: `An original ${brand.imprint} ebook as a high-quality PDF, stamped with your email. No DRM — read it on any device you own.`,
      },
      {
        icon: "sparkles",
        q: "Are the books really written by AI?",
        a: `Yes, and every book page says so. People choose, shape and review each title, and the author is our imprint, ${brand.imprint}.`,
      },
      {
        icon: "book",
        q: "Can I read before I buy?",
        a: "Always. Every book has a free sample in our on-site reader, no sign-up needed.",
      },
      {
        icon: "phone",
        q: "How do I read a PDF on my phone, tablet or Kindle?",
        a: "PDFs open in Apple Books, Google Play Books and any browser. For Kindle, use Amazon's free Send to Kindle.",
      },
      {
        icon: "education",
        q: "Is the non-fiction professional advice?",
        a: "No. It's general education, not a substitute for advice from a qualified professional.",
      },
    ],
  },
  {
    title: "Buying & downloads",
    items: [
      {
        icon: "download",
        q: "How do downloads work?",
        a: "Your books appear in My Library right after payment, with 5 downloads each by default. Run out? Contact us and we'll help.",
      },
      {
        icon: "user",
        q: "Do I need an account?",
        a: "Yes — your account is your library. Sign up with email or Google; purchases never expire.",
      },
      {
        icon: "coins",
        q: "Which currencies can I pay in?",
        a: "US dollars or euros — switch at the top of any page. Sales tax or VAT is added at checkout based on where you live.",
      },
      {
        icon: "lock",
        q: "Is checkout secure?",
        a: "Yes. Stripe handles payment as merchant of record, so we never see your card. Your statement shows LINK.COM* and our name.",
      },
      {
        icon: "tag",
        q: "Can I use a discount code?",
        a: "Yes — enter it in your cart before checkout. One code per order.",
      },
      {
        icon: "refund",
        q: "What's your refund policy?",
        a: "Ebooks arrive instantly, so the 14-day EU withdrawal right ends once your download is available. If a file is faulty, we'll fix it or refund you — see our Refund Policy.",
      },
    ],
  },
  {
    title: "Membership",
    items: [
      {
        icon: "infinity",
        q: `What does ${brand.membershipName} include?`,
        a: "Every book in the library for one monthly price. Download any title while you're a member (a few downloads per book).",
      },
      {
        icon: "cancel",
        q: "Can I cancel anytime?",
        a: "Yes, in two clicks from your account. You keep access until your paid period ends.",
      },
      {
        icon: "library",
        q: "What happens to books after I cancel?",
        a: "Member downloads stay yours for personal use; you just can't download new ones. Books you bought stay forever.",
      },
    ],
  },
];

export const faqTeaser = [faqGroups[0].items[1], faqGroups[1].items[0], faqGroups[2].items[0], faqGroups[1].items[5]];
