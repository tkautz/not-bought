# NotBought Behavioral Change Enhancement Plan

## Overview
Enhance the NotBought app with evidence-based behavioral science features to make NOT buying things feel rewarding, build identity around mindful spending, and enable compelling social sharing.

---

## Phase 1: Enhanced Dopamine/Reward System

### 1A. Variable Reward Messages (after saving)
**Principle:** Variable ratio reinforcement schedule (Skinner) — unpredictable rewards are more engaging than predictable ones.

**What:** After logging a "not bought" item, show a randomly selected reward message from a large pool, including:
- Fun facts: "That $45 could buy 15 fancy coffees" / "You just saved enough to stream for 3 months"
- Reframes: "Future-you just got $45 richer"
- Humor: "Your wallet just breathed a sigh of relief"
- Equivalent work time: "That's X hours of work you don't need to do" (based on optional hourly wage in settings)

**Files to modify:**
- `src/lib/rewards.ts` (NEW) — reward message pool + selection logic
- `src/pages/Index.tsx` — show reward message in toast after save
- `src/pages/Settings.tsx` — optional hourly wage input
- `src/lib/types.ts` — add `hourlyWage` to AppSettings

**Priority:** HIGH

### 1B. Saver Tier / Level System
**Principle:** Endowed progress effect (Nunes & Dreze, 2006) + identity-based motivation (James Clear, Atomic Habits)

**What:** A progression system that gives users an evolving identity:
- Level 1: **Curious Saver** (0-$49 saved)
- Level 2: **Mindful Spender** ($50-$249)
- Level 3: **Savings Apprentice** ($250-$999)
- Level 4: **Impulse Tamer** ($1,000-$2,499)
- Level 5: **Financial Ninja** ($2,500-$4,999)
- Level 6: **Zen Master** ($5,000-$9,999)
- Level 7: **Legendary Saver** ($10,000+)

Show level + progress bar toward next tier prominently in the header area and on the share card. Each tier up triggers a special celebration.

**Files to modify:**
- `src/lib/saver-tiers.ts` (NEW) — tier definitions, calculation, progress
- `src/pages/Index.tsx` — show current tier badge near header
- `src/pages/Achievements.tsx` — integrate tier display at top
- `src/components/SummaryCards.tsx` — show tier progress bar
- `src/index.css` — tier-up celebration animation

**Priority:** HIGH

### 1C. Enhanced Celebration Moments
**Principle:** Peak-end rule (Kahneman) — people remember the peak emotional moments

**What:** Upgrade celebrations for key moments:
- **New tier unlocked:** Full-screen confetti burst + tier badge animation
- **Streak milestones (7, 14, 30 days):** Special streak-fire animation
- **Random "bonus" celebrations:** ~10% chance of an extra-special animation on save (variable reward)

**Files to modify:**
- `src/components/ConfettiCelebration.tsx` (NEW) — confetti burst component
- `src/pages/Index.tsx` — trigger celebrations at appropriate moments
- `src/index.css` — confetti and celebration keyframe animations

**Priority:** MEDIUM

---

## Phase 2: Visual Social Share Cards

### 2A. Shareable "I Didn't Buy This" Card
**Principle:** Social proof + identity signaling (Cialdini) — people share things that make them look good

**What:** Generate beautiful, branded share cards (rendered as canvas → image) that users can save/share to Instagram stories, Twitter, etc. Two card types:

**Card Type 1 — Single Item Card:**
- Product image (if available) with a big stylized "DIDN'T BUY IT" stamp/overlay
- Amount saved prominently displayed
- User's saver tier badge
- Current streak
- NotBought branding

**Card Type 2 — Stats Summary Card:**
- Total saved amount (big, bold)
- Item count
- Current streak with flame
- Saver tier + level
- Investment projection teaser
- NotBought branding

Both cards should be visually striking, Instagram-story-sized (1080x1920) or square (1080x1080), with the app's teal/green gradient aesthetic.

**Files to modify:**
- `src/components/ShareCard.tsx` (NEW) — React component that renders the card
- `src/lib/share-card-renderer.ts` (NEW) — uses html2canvas or canvas API to generate image
- `src/lib/share.ts` — expand with `shareCard()` function that generates + shares image
- `src/pages/Index.tsx` — add share button trigger points
- `src/components/SummaryCards.tsx` — upgrade share button to use visual card
- `src/components/RecentEntries.tsx` — add per-entry share button

**Priority:** HIGH

### 2B. Share Triggers at Peak Moments
**Principle:** Emotional amplification — people share when they feel strong emotions

**What:** Prompt sharing at the moments users feel best:
- After a milestone ($100, $500, etc.)
- After a new tier unlock
- After a streak milestone (7, 14, 30 days)
- After a new achievement unlock
- On-demand from any entry in the collection

Show a preview of the share card in a bottom sheet before sharing, so users see how great it looks.

**Files to modify:**
- `src/components/SharePreviewSheet.tsx` (NEW) — bottom sheet with card preview + share/download buttons
- `src/pages/Index.tsx` — integrate share triggers
- `src/pages/Collection.tsx` — add share button per item

**Priority:** HIGH

---

## Phase 3: Cognitive Reframing Tools (Gentle Nudges)

### 3A. "Hours of Work" Converter
**Principle:** Mental accounting (Thaler) + pain of paying — converting money to labor hours makes costs feel more real

**What:** On the save form, after entering an amount, show a subtle line like:
- "That's 2.5 hours of work" (if hourly wage is set)
- Appears as a small, helpful reframe below the amount input

**Files to modify:**
- `src/components/QuickSaveForm.tsx` — add reframe text below amount
- `src/lib/types.ts` — hourlyWage in settings (shared with 1A)

**Priority:** MEDIUM

### 3B. "What Else Could This Buy?" Equivalence Display
**Principle:** Opportunity cost neglect (Frederick et al., 2009) — people rarely think about what else their money could buy

**What:** After saving, show what the saved amount is equivalent to:
- Practical: "3 months of Netflix" / "A week of groceries"
- Aspirational: "10% of a weekend getaway"
- Silly/fun: "450 gumballs"

Displayed as a small fun-fact card in the toast or below the form after saving.

**Files to modify:**
- `src/lib/equivalences.ts` (NEW) — equivalence database + matching logic
- `src/pages/Index.tsx` — show equivalence after save

**Priority:** MEDIUM

### 3C. "Wait 24 Hours" Cooling-Off Reminder
**Principle:** Hot-cold empathy gap (Loewenstein, 2005) — impulses fade with time

**What:** Add a "Tempted but waiting" quick-add that logs an item you're considering. After 24 hours, sends a notification asking "Still want it?" — if not, auto-converts to a "not bought" entry.

**Files to modify:**
- `src/lib/types.ts` — add `WaitingItem` type
- `src/lib/storage.ts` — CRUD for waiting items
- `src/lib/waiting.ts` (NEW) — 24-hour check logic, notification scheduling
- `src/components/QuickSaveForm.tsx` — add "Not sure yet? Wait 24h" button
- `src/pages/Index.tsx` — show pending waiting items

**Priority:** LOW (good V2 feature)

---

## Phase 4: Identity & Narrative Building

### 4A. Weekly Recap Summary
**Principle:** Narrative identity (McAdams) — people are motivated by their personal story

**What:** A weekly summary card that appears at the start of each week:
- "Last week you saved $X by saying no to Y things"
- "Your biggest win: [largest item not bought]"
- "You're a [Saver Tier] — Z% to the next level"
- Shareable as a visual card

**Files to modify:**
- `src/lib/recap.ts` (NEW) — weekly stats calculation
- `src/components/WeeklyRecap.tsx` (NEW) — recap card component
- `src/pages/Index.tsx` — show recap card when applicable

**Priority:** MEDIUM

### 4B. "Biggest Wins" Highlight
**Principle:** Availability heuristic — memorable highlights reinforce the behavior

**What:** In the collection page, add a "Biggest Wins" section at the top showing the 3 largest items not bought, with special visual treatment (gold border, larger cards).

**Files to modify:**
- `src/pages/Collection.tsx` — add highlighted section

**Priority:** LOW

---

## Phase 5: Loss Aversion & Commitment

### 5A. Streak Calendar Visualization ("Don't Break the Chain")
**Principle:** Loss aversion (Kahneman & Tversky) + Seinfeld chain method — visual streaks create fear of breaking them

**What:** Replace/supplement the streak number with a visual calendar grid (like GitHub contribution graph). Each day with a "not bought" entry gets a colored square. Longer streaks glow more intensely. This makes the streak visual, tangible, and harder to break.

**Files to modify:**
- `src/components/StreakCalendar.tsx` (NEW) — contribution-grid-style calendar
- `src/components/SummaryCards.tsx` — integrate streak calendar below streak number or as expandable

**Priority:** MEDIUM

### 5B. Streak Freeze (Commitment Device)
**Principle:** Loss aversion + endowment effect — protecting something you've earned feels valuable

**What:** Award "streak freezes" as rewards for milestones (e.g., earn 1 freeze at 7-day streak, another at 14, etc.). A freeze auto-protects your streak for 1 missed day. Limited supply makes them feel valuable.

**Files to modify:**
- `src/lib/savings.ts` — modify streak calculation to account for freezes
- `src/lib/storage.ts` — store streak freeze count
- `src/components/SummaryCards.tsx` — show freeze count near streak

**Priority:** LOW

---

## Implementation Order (Recommended)

1. **Saver Tiers** (1B) — foundational for share cards and identity
2. **Variable Reward Messages** (1A) — immediate dopamine enhancement
3. **Share Card Generation** (2A) — the visual share cards
4. **Share Preview + Triggers** (2B) — make sharing frictionless
5. **Hours of Work Converter** (3A) — gentle reframing
6. **Equivalences** (3B) — fun opportunity cost display
7. **Enhanced Celebrations** (1C) — confetti and special moments
8. **Streak Calendar** (5A) — visual commitment device
9. **Weekly Recap** (4A) — narrative building
10. **Biggest Wins** (4B) + Cooling-off (3C) + Streak Freeze (5B) — polish features

---

## New Files Summary

| File | Purpose |
|------|---------|
| `src/lib/saver-tiers.ts` | Tier definitions, level calculation, progress tracking |
| `src/lib/rewards.ts` | Variable reward message pool + selection |
| `src/lib/equivalences.ts` | Money equivalence database |
| `src/components/ShareCard.tsx` | Visual share card React component |
| `src/lib/share-card-renderer.ts` | Canvas-based image generation for share cards |
| `src/components/SharePreviewSheet.tsx` | Bottom sheet for share card preview |
| `src/components/ConfettiCelebration.tsx` | Confetti burst celebration |
| `src/components/StreakCalendar.tsx` | GitHub-style streak calendar |
| `src/components/WeeklyRecap.tsx` | Weekly summary card |
| `src/lib/recap.ts` | Weekly stats calculation |

## Modified Files Summary

| File | Changes |
|------|---------|
| `src/lib/types.ts` | Add hourlyWage to AppSettings |
| `src/lib/share.ts` | Add image-based sharing functions |
| `src/pages/Index.tsx` | Integrate tiers, rewards, celebrations, share triggers |
| `src/pages/Settings.tsx` | Add hourly wage input |
| `src/pages/Achievements.tsx` | Show tier at top |
| `src/pages/Collection.tsx` | Per-item share, biggest wins |
| `src/components/SummaryCards.tsx` | Tier progress, streak calendar |
| `src/components/QuickSaveForm.tsx` | Hours-of-work reframe |
| `src/components/RecentEntries.tsx` | Per-entry share button |
| `src/index.css` | New animations (confetti, tier-up, etc.) |
