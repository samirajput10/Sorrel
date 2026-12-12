/** Help-centre articles. Plain data so pages stay fully static. */
export interface HelpSection {
  heading: string;
  body: string[];
}

export interface HelpArticle {
  slug: string;
  title: string;
  description: string;
  updated: string;
  sections: HelpSection[];
  /** Rendered as a FAQPage in JSON-LD when true. */
  faq?: boolean;
}

export const HELP_ARTICLES: HelpArticle[] = [
  {
    slug: "shipping-returns",
    title: "Shipping & returns",
    description: "Delivery times, shipping costs and how to return an order to Sorrel.",
    updated: "2026-11-02",
    sections: [
      {
        heading: "Delivery options",
        body: [
          "Standard delivery takes 3–5 business days and costs $8, or is free on orders over $150 after any discount.",
          "Express delivery takes 1–2 business days and costs $18. Orders placed before 1pm ET on a business day leave our studio the same day; everything else ships within 1–2 business days.",
        ],
      },
      {
        heading: "Where we ship",
        body: [
          "We ship to the United States, Canada, the United Kingdom, Ireland, Germany, France, the Netherlands, Denmark, Sweden, Australia and New Zealand. International orders may be subject to import duties, which are collected by the carrier on delivery.",
        ],
      },
      {
        heading: "Packaging",
        body: [
          "Ceramics and glass are packed in moulded pulp and recycled paper — no foam, no plastic air pillows. If anything arrives damaged, send us a photo within 7 days and we'll replace it free of charge.",
        ],
      },
      {
        heading: "Returns",
        body: [
          "Return unused items in their original packaging within 30 days of delivery for a full refund to your original payment method. Return shipping is free within the US; we'll email a prepaid label when you contact us.",
          "Candles that have been lit, and pieces marked as final sale, can't be returned unless faulty. Refunds are issued within 5 business days of the return arriving at our studio.",
        ],
      },
      {
        heading: "Exchanges",
        body: [
          "The quickest way to exchange is to return the original piece and place a new order. If the size or colour you'd like is low on stock, tell us and we'll hold one for you.",
        ],
      },
    ],
  },
  {
    slug: "faq",
    title: "Frequently asked questions",
    description: "Answers to common questions about Sorrel orders, payments, products and accounts.",
    updated: "2026-11-02",
    faq: true,
    sections: [
      {
        heading: "Can I change or cancel my order?",
        body: ["Contact us within an hour of ordering and we'll do our best. After an order has been packed we can't change it, but you can return it once it arrives."],
      },
      {
        heading: "Which payment methods do you accept?",
        body: ["We accept Visa, Mastercard, American Express and Discover, or you can choose to pay the courier on delivery by card or cash at no extra cost."],
      },
      {
        heading: "Do I need an account to order?",
        body: [
          "No — guest checkout is always available. An account lets you see your order history and pre-fills your details next time. Your wishlist and recently viewed pieces are saved on your device either way.",
        ],
      },
      {
        heading: "How do I use a promo code?",
        body: ["Enter it in the promo field in your bag or at checkout. Sign up to our newsletter and we'll send you WELCOME10 for 10% off your first order. One code per order."],
      },
      {
        heading: "Is every piece identical to the photos?",
        body: [
          "Our ceramics and glass are made by hand, so glaze, speckling and wall thickness vary slightly from piece to piece. We think that's the point — but if something isn't right, you can return it.",
        ],
      },
      {
        heading: "Do your lamps come with bulbs?",
        body: ["Yes. Every lamp ships with a warm 2700K LED bulb and a fabric cord in a matching colour. Replacement shades, cords and bulbs are available by email."],
      },
      {
        heading: "Do you offer gift wrapping?",
        body: ["Yes, free of charge. Email us with your order number within an hour of ordering, and we'll wrap it and leave prices off the packing slip."],
      },
    ],
  },
  {
    slug: "care",
    title: "Care guide",
    description: "How to look after Sorrel ceramics, glassware, wood, marble, lighting and candles.",
    updated: "2026-10-14",
    sections: [
      {
        heading: "Ceramics",
        body: [
          "Our stoneware tableware is dishwasher and microwave safe unless the product page says otherwise. Avoid sudden temperature changes — don't move a dish straight from the fridge into a hot oven.",
          "Vases with unglazed bases can mark wooden furniture when damp. Dry the base after watering, or use a coaster.",
        ],
      },
      {
        heading: "Glassware",
        body: [
          "Our mouth-blown glass is dishwasher safe on a gentle, low-temperature cycle. Place stemware in the top rack and make sure pieces don't touch. Hand washing will keep thin rims at their best for longer.",
        ],
      },
      {
        heading: "Wood",
        body: [
          "Hand wash wooden boards and bowls with warm soapy water and dry them upright. Never soak or put them in the dishwasher. Rub in food-safe mineral oil once a month, or whenever the grain looks pale.",
        ],
      },
      {
        heading: "Marble and travertine",
        body: [
          "Natural stone is porous and reacts with acids. Wipe up lemon juice, wine and vinegar promptly, wash by hand with a pH-neutral soap, and expect a gentle patina over time.",
        ],
      },
      {
        heading: "Candles",
        body: [
          "On first lighting, burn for two to three hours so the wax melts to the edge — this prevents tunnelling. Keep wicks trimmed to 5 mm, never leave a burning candle unattended, and stop when 1 cm of wax remains.",
        ],
      },
      {
        heading: "Lighting",
        body: [
          "Unplug lamps before cleaning. Dust linen shades with a soft brush, and wipe metal and ceramic bases with a dry cloth. Use bulbs of 8W LED or less.",
        ],
      },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy policy",
    description: "What personal data Sorrel collects, why, and how we keep it safe.",
    updated: "2026-09-01",
    sections: [
      {
        heading: "What we collect",
        body: [
          "When you place an order we store your name, email, delivery address, optional phone number and the items you bought. If you create an account we also store a securely hashed password — never the password itself.",
          "We never store full card numbers. For card payments we keep only the card brand and last four digits, so you can recognise the payment on your receipt.",
        ],
      },
      {
        heading: "What stays on your device",
        body: [
          "Your bag, wishlist and recently viewed products are stored in your browser's local storage and are not sent to us until you check out. Clearing your browser data removes them.",
        ],
      },
      {
        heading: "Cookies",
        body: [
          "We set a single, essential cookie when you sign in, to keep you signed in for up to 30 days. It is HTTP-only and signed. We do not use advertising or cross-site tracking cookies.",
        ],
      },
      {
        heading: "Your rights",
        body: [
          "You can ask us for a copy of the data we hold about you, or ask us to delete it, at any time by contacting us. We'll respond within 30 days.",
        ],
      },
    ],
  },
  {
    slug: "terms",
    title: "Terms of service",
    description: "The terms that apply when you shop with Sorrel.",
    updated: "2026-09-01",
    sections: [
      {
        heading: "Orders",
        body: [
          "Placing an order is an offer to buy. We accept it when we send your order confirmation. If a piece becomes unavailable after you order, we'll let you know and refund it in full.",
        ],
      },
      {
        heading: "Prices",
        body: [
          "Prices are shown in US dollars and include any applicable discounts. Shipping is calculated at checkout. We check prices and stock again when you place your order, and we'll tell you if anything has changed before you're charged.",
        ],
      },
      {
        heading: "Handmade variation",
        body: [
          "Many of our products are made by hand. Small variations in colour, glaze and size are a natural part of the process and are not considered defects.",
        ],
      },
      {
        heading: "Liability",
        body: [
          "Nothing in these terms limits your statutory rights as a consumer. Use lighting and candles according to the care guide supplied with them.",
        ],
      },
    ],
  },
];

export function getHelpArticle(slug: string): HelpArticle | undefined {
  return HELP_ARTICLES.find((a) => a.slug === slug);
}
