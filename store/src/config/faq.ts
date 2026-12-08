import { brand } from "@/config/brand";

export interface FaqItem {
  q: string;
  a: string;
}

export const faqGroups: { title: string; items: FaqItem[] }[] = [
  {
    title: "The books",
    items: [
      {
        q: "What exactly am I buying?",
        a: `An original ebook from ${brand.imprint}, delivered as a high-quality PDF. Every copy is generated fresh when you download it and carries your email address on each page. There's no DRM lock: read it on any device you own.`,
      },
      {
        q: "Are the books really written by AI?",
        a: `Yes, and we say so on every book. Our titles are written with artificial intelligence and then chosen, shaped and reviewed by people. That's why there are no author biographies — the author is our imprint, ${brand.imprint}. Read "How our books are made" for the full process.`,
      },
      {
        q: "Can I read before I buy?",
        a: "Always. Every book has a free sample — the opening pages — in our on-site reader. No sign-up required.",
      },
      {
        q: "How do I read a PDF on my phone, tablet or Kindle?",
        a: "PDFs open in Apple Books, Google Play Books, any browser and most reading apps. For Kindle, use Amazon's free Send to Kindle service, which accepts PDF files.",
      },
      {
        q: "Is the non-fiction professional advice?",
        a: "No. Our business, finance, health and self-help titles are general education. They're not a substitute for advice from a qualified professional about your situation.",
      },
    ],
  },
  {
    title: "Buying & downloads",
    items: [
      {
        q: "How do downloads work?",
        a: "After payment, your books appear in My Library. Each purchase includes a set number of downloads (shown next to the book — 5 by default). If you ever run out, contact us and we'll help.",
      },
      {
        q: "Do I need an account?",
        a: "Yes — your account is your library. Sign up with email and password or with Google. Your purchases never expire.",
      },
      {
        q: "Which currencies can I pay in?",
        a: "US dollars or euros. Switch currency at the top of any page; you'll pay in the currency you choose. Sales tax or VAT is calculated at checkout based on where you live.",
      },
      {
        q: "Is checkout secure?",
        a: "Payments are handled by Stripe, which acts as our merchant of record through its Link service. We never see or store your card number. Your statement will show LINK.COM* followed by our name.",
      },
      {
        q: "Can I use a discount code?",
        a: "Yes — enter it in your cart before checkout. One code per order.",
      },
      {
        q: "What's your refund policy?",
        a: "Because ebooks are delivered instantly, you agree at checkout to immediate delivery and acknowledge that the 14-day EU withdrawal right no longer applies once the download is available. If a file is faulty or not as described, we'll fix it or refund you. See our Refund Policy.",
      },
    ],
  },
  {
    title: "Membership",
    items: [
      {
        q: `What does ${brand.membershipName} include?`,
        a: "Unlimited access to every book in the library for one monthly price. Download any title while your membership is active (each book can be downloaded a few times for fair use).",
      },
      {
        q: "Can I cancel anytime?",
        a: "Yes, in two clicks from your account page. You keep access until the end of the period you've paid for.",
      },
      {
        q: "What happens to books after I cancel?",
        a: "PDFs you downloaded as a member stay with you for personal use; you just can't download new ones. Books you bought individually stay in your library forever.",
      },
    ],
  },
];

export const faqTeaser = [faqGroups[0].items[1], faqGroups[1].items[0], faqGroups[2].items[0], faqGroups[1].items[5]];
