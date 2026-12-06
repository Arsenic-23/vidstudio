export interface TemplateSceneBlueprint {
  title: string;
  visualType: "VIDEO" | "IMAGE" | "STAT_CARD" | "QUOTE" | "DOCUMENT";
  durationSec: number;
  narrationHint: string;
  searchQuery: string;
}

export interface VideoTemplate {
  id: string;
  slug: string;
  name: string;
  category: "Marketing" | "Education" | "Social" | "News" | "Product" | "Storytelling";
  format: "16:9" | "9:16" | "1:1";
  estimatedDurationSec: number;
  recommendedTone: string;
  tags: string[];
  description: string;
  sampleScript: string;
  scenes: TemplateSceneBlueprint[];
}

export const VIDEO_TEMPLATE_CATALOG: VideoTemplate[] = [
  {
    id: "tpl-saas-launch",
    slug: "saas-product-launch",
    name: "SaaS Product Launch",
    category: "Product",
    format: "16:9",
    estimatedDurationSec: 60,
    recommendedTone: "Energetic & Confident",
    tags: ["saas", "launch", "tech", "demo"],
    description: "High-converting product announcement with problem hook, solution reveal, key metrics, and CTA.",
    sampleScript:
      "Teams waste hours stitching together fragmented tools every single week. Meet the unified workspace built for speed. Automate your repetitive workflows in seconds, collaborate in real time, and ship twice as fast. Over ten thousand teams already made the switch. Start your free trial today.",
    scenes: [
      {
        title: "Problem Hook",
        visualType: "VIDEO",
        durationSec: 12,
        narrationHint: "Highlight the daily workflow bottleneck.",
        searchQuery: "stressed office worker laptop",
      },
      {
        title: "Solution Reveal",
        visualType: "VIDEO",
        durationSec: 16,
        narrationHint: "Introduce the product and its core promise.",
        searchQuery: "modern software interface dark screen",
      },
      {
        title: "Traction Stat Card",
        visualType: "STAT_CARD",
        durationSec: 14,
        narrationHint: "Showcase adoption numbers or speed gains.",
        searchQuery: "minimalist abstract technology",
      },
      {
        title: "Call to Action",
        visualType: "VIDEO",
        durationSec: 18,
        narrationHint: "Direct viewers to sign up or book a demo.",
        searchQuery: "happy team collaborating modern office",
      },
    ],
  },
  {
    id: "tpl-youtube-explainer",
    slug: "youtube-deep-explainer",
    name: "YouTube Deep Explainer",
    category: "Education",
    format: "16:9",
    estimatedDurationSec: 90,
    recommendedTone: "Clear & Authoritative",
    tags: ["youtube", "explainer", "education", "tutorial"],
    description: "Structured educational breakdown with curiosity gap, core mechanism, real-world example, and takeaway.",
    sampleScript:
      "Most people think artificial intelligence simply memorizes the internet. In reality, modern models compress patterns into high-dimensional geometry. When you ask a question, the system predicts the most coherent continuation token by token. Understanding this single idea explains both why AI feels magical and where it still makes mistakes.",
    scenes: [
      {
        title: "Curiosity Hook",
        visualType: "VIDEO",
        durationSec: 18,
        narrationHint: "Challenge a common misconception.",
        searchQuery: "neural network glowing data",
      },
      {
        title: "Core Mechanism",
        visualType: "IMAGE",
        durationSec: 26,
        narrationHint: "Explain how the concept works step by step.",
        searchQuery: "abstract geometric nodes",
      },
      {
        title: "Real-World Example",
        visualType: "VIDEO",
        durationSec: 26,
        narrationHint: "Ground the theory in a concrete scenario.",
        searchQuery: "developer coding terminal night",
      },
      {
        title: "Key Takeaway",
        visualType: "QUOTE",
        durationSec: 20,
        narrationHint: "Summarize the mental model in one memorable line.",
        searchQuery: "calm minimalist studio desk",
      },
    ],
  },
  {
    id: "tpl-tiktok-hook",
    slug: "viral-short-hook",
    name: "Viral 9:16 Short Hook",
    category: "Social",
    format: "9:16",
    estimatedDurationSec: 30,
    recommendedTone: "Punchy & Fast-Paced",
    tags: ["shorts", "tiktok", "reels", "vertical"],
    description: "Fast-paced vertical video engineered for 3-second retention with rapid B-roll cuts and bold captions.",
    sampleScript:
      "Stop scrolling if you edit videos manually. Here is a three-step workflow that cuts production time by eighty percent. First, lock your script pacing. Second, auto-match your B-roll. Third, export vertical and horizontal in one click.",
    scenes: [
      {
        title: "3-Second Pattern Interrupt",
        visualType: "VIDEO",
        durationSec: 7,
        narrationHint: "Open with a bold imperative.",
        searchQuery: "fast motion neon city",
      },
      {
        title: "Three-Step Breakdown",
        visualType: "STAT_CARD",
        durationSec: 15,
        narrationHint: "Deliver rapid numbered steps.",
        searchQuery: "video editing timeline screen",
      },
      {
        title: "Looping Outro",
        visualType: "VIDEO",
        durationSec: 8,
        narrationHint: "Tie back to the opening hook.",
        searchQuery: "creator filming studio",
      },
    ],
  },
  {
    id: "tpl-tech-news",
    slug: "daily-tech-brief",
    name: "Daily Tech News Brief",
    category: "News",
    format: "16:9",
    estimatedDurationSec: 45,
    recommendedTone: "Journalistic & Crisp",
    tags: ["news", "briefing", "industry", "update"],
    description: "Clean broadcast-style summary covering headline, context, impact, and what happens next.",
    sampleScript:
      "Major cloud providers announced new open-weight inference clusters today, slashing token costs by nearly half. For startups, this shifts the bottleneck from compute budgets to product distribution. Expect rapid consolidation across developer tooling over the next two quarters.",
    scenes: [
      {
        title: "Breaking Headline",
        visualType: "DOCUMENT",
        durationSec: 12,
        narrationHint: "State the core news event clearly.",
        searchQuery: "server room data center lights",
      },
      {
        title: "Market Impact",
        visualType: "STAT_CARD",
        durationSec: 18,
        narrationHint: "Quantify the shift for listeners.",
        searchQuery: "stock market chart dark",
      },
      {
        title: "Forward Outlook",
        visualType: "VIDEO",
        durationSec: 15,
        narrationHint: "Close with what to watch next.",
        searchQuery: "city skyline sunrise aerial",
      },
    ],
  },
  {
    id: "tpl-case-study",
    slug: "customer-case-study",
    name: "Customer Case Study",
    category: "Marketing",
    format: "16:9",
    estimatedDurationSec: 65,
    recommendedTone: "Trustworthy & Result-Driven",
    tags: ["b2b", "case-study", "roi", "testimonial"],
    description: "B2B proof-point narrative: customer baseline, implementation, measurable ROI, and executive quote.",
    sampleScript:
      "Before adopting automated production, Horizon Media took four days to ship a single localized campaign. Within thirty days of switching, their team scaled output to forty videos per week without adding headcount. Their creative director called it the single highest-leverage upgrade of the year.",
    scenes: [
      {
        title: "Customer Baseline",
        visualType: "VIDEO",
        durationSec: 15,
        narrationHint: "Describe the customer's prior challenge.",
        searchQuery: "creative agency meeting room",
      },
      {
        title: "Implementation",
        visualType: "VIDEO",
        durationSec: 18,
        narrationHint: "Show how quickly they onboarded.",
        searchQuery: "team working laptops office",
      },
      {
        title: "ROI Metric",
        visualType: "STAT_CARD",
        durationSec: 16,
        narrationHint: "Highlight the 10x or 40x outcome.",
        searchQuery: "abstract green growth lines",
      },
      {
        title: "Executive Quote",
        visualType: "QUOTE",
        durationSec: 16,
        narrationHint: "Feature a direct customer endorsement.",
        searchQuery: "confident executive portrait office",
      },
    ],
  },
  {
    id: "tpl-documentary-mini",
    slug: "mini-documentary",
    name: "Mini Documentary Story",
    category: "Storytelling",
    format: "16:9",
    estimatedDurationSec: 75,
    recommendedTone: "Cinematic & Reflective",
    tags: ["documentary", "story", "cinematic", "history"],
    description: "Atmospheric narrative arc with setting the scene, turning point, human stakes, and lasting legacy.",
    sampleScript:
      "In the winter of 1974, a small group of engineers gathered in a cramped laboratory with a radical bet: that personal computers belonged on every desk, not locked behind glass walls. Everyone told them the market was too small. Within a decade, their prototype rewrote how humanity works and creates.",
    scenes: [
      {
        title: "Setting the Era",
        visualType: "IMAGE",
        durationSec: 20,
        narrationHint: "Establish time, place, and atmosphere.",
        searchQuery: "vintage computer laboratory retro",
      },
      {
        title: "The Turning Point",
        visualType: "VIDEO",
        durationSec: 20,
        narrationHint: "Describe the contrarian bet or conflict.",
        searchQuery: "engineer soldering circuit board",
      },
      {
        title: "Lasting Legacy",
        visualType: "VIDEO",
        durationSec: 35,
        narrationHint: "Connect the past breakthrough to today.",
        searchQuery: "modern creative studio workspace",
      },
    ],
  },
  {
    id: "tpl-linkedin-square",
    slug: "linkedin-thought-leadership",
    name: "LinkedIn Square Insight",
    category: "Social",
    format: "1:1",
    estimatedDurationSec: 40,
    recommendedTone: "Insightful & Conversational",
    tags: ["linkedin", "square", "b2b", "leadership"],
    description: "1:1 square feed-optimized clip for founders and operators sharing contrarian lessons.",
    sampleScript:
      "Here is an uncomfortable truth about scaling engineering teams: adding more meetings never fixes unclear ownership. The best teams write crisp one-page specs, assign a single DRI, and protect deep work blocks every morning.",
    scenes: [
      {
        title: "Contrarian Claim",
        visualType: "QUOTE",
        durationSec: 14,
        narrationHint: "Open with a sharp thesis.",
        searchQuery: "minimalist architecture concrete",
      },
      {
        title: "Actionable Playbook",
        visualType: "VIDEO",
        durationSec: 26,
        narrationHint: "Give 2-3 concrete habits.",
        searchQuery: "focused developer headphones office",
      },
    ],
  },
  {
    id: "tpl-changelog-recap",
    slug: "weekly-changelog-recap",
    name: "Release Changelog Recap",
    category: "Product",
    format: "16:9",
    estimatedDurationSec: 45,
    recommendedTone: "Upbeat & Direct",
    tags: ["changelog", "release", "features", "dev"],
    description: "Crisp release notes video highlighting three shipped improvements and a call to try them.",
    sampleScript:
      "Welcome to this week's release recap. First, timeline snapping is now twice as responsive. Second, you can export SRT and WebVTT captions in one click. Third, our new asset library lets you preview music and voices before rendering. Jump in and try it today.",
    scenes: [
      {
        title: "Release Intro",
        visualType: "VIDEO",
        durationSec: 10,
        narrationHint: "Announce the release version or week.",
        searchQuery: "abstract purple gradient motion",
      },
      {
        title: "Feature Highlights",
        visualType: "STAT_CARD",
        durationSec: 25,
        narrationHint: "Walk through the top 3 shipped features.",
        searchQuery: "software dashboard dark mode",
      },
      {
        title: "Try It Now",
        visualType: "VIDEO",
        durationSec: 10,
        narrationHint: "Invite users to test the release.",
        searchQuery: "person typing laptop coffee shop",
      },
    ],
  },
  {
    id: "tpl-investor-pitch",
    slug: "seed-investor-teaser",
    name: "Investor Pitch Teaser",
    category: "Marketing",
    format: "16:9",
    estimatedDurationSec: 60,
    recommendedTone: "Visionary & Data-Backed",
    tags: ["pitch", "startup", "fundraising", "deck"],
    description: "60-second narrative pitch covering market pain, wedge, traction velocity, and team edge.",
    sampleScript:
      "Global video production is a hundred-billion-dollar market still running on manual timelines. Our platform turns a rough paragraph into a broadcast-ready edit in under two minutes. With forty percent month-over-month growth, we are building the operating system for modern media teams.",
    scenes: [
      {
        title: "Market Opportunity",
        visualType: "STAT_CARD",
        durationSec: 18,
        narrationHint: "Frame the TAM and industry inefficiency.",
        searchQuery: "global network connections earth",
      },
      {
        title: "Product Wedge",
        visualType: "VIDEO",
        durationSec: 22,
        narrationHint: "Show the speed advantage.",
        searchQuery: "futuristic studio control room",
      },
      {
        title: "Traction & Vision",
        visualType: "STAT_CARD",
        durationSec: 20,
        narrationHint: "Close on growth rate and vision.",
        searchQuery: "rocket launch night sky",
      },
    ],
  },
  {
    id: "tpl-course-lesson",
    slug: "micro-course-module",
    name: "Micro-Course Lesson",
    category: "Education",
    format: "16:9",
    estimatedDurationSec: 55,
    recommendedTone: "Warm & Pedagogical",
    tags: ["course", "lesson", "learning", "academy"],
    description: "Bite-sized lesson module with learning objective, core principle, and quick practice prompt.",
    sampleScript:
      "In this lesson, you will learn how visual contrast guides viewer attention. Whenever text competes with busy background footage, comprehension drops. By pairing a subtle dark scrim with high-contrast typography, your message lands effortlessly in under two seconds.",
    scenes: [
      {
        title: "Learning Objective",
        visualType: "TEXT" as unknown as "DOCUMENT",
        durationSec: 15,
        narrationHint: "State what the student will master.",
        searchQuery: "clean desk notebook pen",
      },
      {
        title: "Principle Demonstration",
        visualType: "VIDEO",
        durationSec: 25,
        narrationHint: "Contrast bad vs good execution.",
        searchQuery: "graphic designer color palette",
      },
      {
        title: "Practice Prompt",
        visualType: "QUOTE",
        durationSec: 15,
        narrationHint: "Give a 1-minute exercise.",
        searchQuery: "student studying laptop",
      },
    ],
  },
];

export function filterTemplates(options: {
  category?: string;
  format?: string;
  search?: string;
}): VideoTemplate[] {
  const cat = options.category?.trim().toLowerCase();
  const fmt = options.format?.trim();
  const q = options.search?.trim().toLowerCase();

  return VIDEO_TEMPLATE_CATALOG.filter((tpl) => {
    if (cat && cat !== "all" && tpl.category.toLowerCase() !== cat) return false;
    if (fmt && fmt !== "all" && tpl.format !== fmt) return false;
    if (q) {
      const hay = [
        tpl.name,
        tpl.description,
        tpl.category,
        ...tpl.tags,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
