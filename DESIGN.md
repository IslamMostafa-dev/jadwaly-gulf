---
version: alpha
name: "جدولي Plus — دول الخليج"
description: "منظّم دراسة عربي RTL يعمل محليًا أولًا، مع هوية خليجية قابلة للتبديل حسب الدولة."
colors:
  primary: "#7564DC"
  primary-strong: "#9185ED"
  background: "#F5F6FC"
  surface: "#FFFFFF"
  text: "#202342"
  muted: "#777B98"
  border: "#ECECF5"
  danger: "#B42318"
  accent: "#C8A95B"
typography:
  arabic:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Tahoma, Arial, sans-serif"
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
rounded:
  DEFAULT: "13px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "26px"
spacing:
  page-max: "70rem"
  section-gap: "14px"
  card-padding: "18px"
  mobile-inset: "10px"
components:
  button: { minHeight: "48px", radius: "13px" }
  card: { radius: "20px", padding: "18px" }
  dialog: { radius: "20px" }
---
# جدولي Plus — دول الخليج Design System

## Overview

### Creative North Star
A calm study desk translated into a compact Arabic-first digital workspace: clear paper-like surfaces, a deep purple action color, and small subtle country-specific accents. The product should feel like a reliable school planner, not a finance dashboard or a gamified social feed.

### Product context and register
- **Audience and primary job:** Students organizing lessons, tasks, revision sessions, exams, and study progress across six Gulf countries.
- **Target market(s) and evidence:** Saudi Arabia, UAE, Kuwait, Qatar, Oman, and Bahrain, as represented in `js/core.js` and the country-aware curriculum resources.
- **Locale(s) and language policy:** Arabic-first RTL interface; preserve readable Arabic shaping and use locale-aware dates and currency labels.
- **Usage scene:** Frequent short sessions on mobile phones, with desktop support for planning and review.
- **Register:** Product-first hybrid. The dashboard may express the Gulf identity; forms, study tools, and data views prioritize clarity and compactness.
- **Memorable signature:** Country-aware color accents and the small Zaghlool study companion, used sparingly on the home experience.
- **Restraint:** Keep study workflows quiet, compact, and predictable. Do not turn every card or control into a decorative hero.
- **Anti-references:** Generic SaaS admin dashboards, dense spreadsheets on mobile, neon-heavy gamification, and oversized marketing-style hero sections.
- **Token ownership/runtime mapping:** Existing CSS variables are canonical. This file mirrors the current values from `css/styles.css` and `css/premium.css`; runtime themes remain in those stylesheets and country metadata. Update both together when a durable system token changes.

## Colors

The default palette uses the Egyptian Jadwaly Plus navy-and-purple identity, pale lavender-gray page surfaces, white cards, and muted indigo text. Danger red is reserved for destructive or invalid states; gold is a restrained premium/high-attention accent. Dark and sand themes remap the same semantic roles rather than changing their meaning. Country themes may adjust the hero/accent identity, but must retain text contrast and consistent action semantics.

Runtime mapping: `--brand` / `--brand2` are primary action colors; `--bg` is the page surface; `--card` is the raised surface; `--ink` and `--muted` are text roles; `--line` is the divider/border; `--danger` is destructive; `--gold` and `--accent` are expressive accents.

## Typography

Use the system Arabic-capable stack already declared in `css/styles.css`: system UI, Segoe UI, Tahoma, Arial, sans-serif. Keep body copy readable and conversational, with sentence-case Arabic labels and action-first button text. Use the monospace stack only for technical identifiers, codes, and API values, always left-to-right when appropriate. Do not use display typefaces that harm Arabic legibility.

## Layout

The public app uses a centered content column with a 1120px maximum, compact page headings, and responsive grids. Mobile uses a six-item bottom navigation with safe-area insets; wider layouts use the desktop side navigation. Preserve the narrow-phone behavior around 320–390px, and avoid horizontal page overflow. Cards and forms should be compact enough to keep the primary action visible without hiding supporting context. Tables own their horizontal scroll region rather than widening the page.

## Elevation & Depth

Use tonal separation and a fine border as the default. Shadows are subtle and reserved for elevated dashboard cards, overlays, and the main hero. Sticky top navigation may use translucent surfaces and backdrop blur. Avoid stacking multiple heavy shadows.

## Shapes

Controls use rounded rectangles, cards use medium-to-large radii, and the hero may use the largest radius. Keep inputs and buttons visually related. Do not use pill shapes for every container; reserve pills for badges and short status labels.

## Components

### Foundational visual states
Buttons, inputs, options, and navigation items must expose visible focus, selected, disabled, and busy states. Reduced-motion preferences disable nonessential transitions. Destructive states use text plus semantic styling, never color alone.

### Buttons and actions
Primary actions use the Jadwaly purple; secondary actions use transparent surfaces with a brand border; premium/attention actions use restrained gold; destructive actions use danger red and remain separated from routine actions. Controls should retain stable dimensions during asynchronous work.

### Navigation and data display
Mobile navigation stays fixed at the bottom with safe-area padding. Desktop navigation must remain available without crowding the content. Data tables use semantic table markup inside a bounded scroll region. Empty states explain the next useful action.

### Forms and overlays
Fields use visible labels and in-field validation context. Destructive and irreversible actions use the shared app-owned confirmation dialog, with the least destructive action focused first. Toasts acknowledge results but never replace persistent error details.

### Iconography
Use the project's existing Unicode symbols and small local SVG artwork consistently. Keep text labels on primary navigation and important actions; icons alone are not sufficient.

### Motion
Motion is brief and functional: focus feedback, progress changes, and small transitions only. Respect `prefers-reduced-motion`; avoid continuous decorative animation in study flows.

### Content and data visualization
Use plain Arabic verbs that describe the outcome: حفظ، تعديل، حذف، إنهاء، استيراد، تصدير. Format dates, times, and currency for the selected country. Graphs and progress indicators need readable text alternatives.

## Do's and Don'ts

- **Do:** Preserve Arabic RTL and the country-specific identity without changing the meaning of shared controls.
- **Do:** Keep study tasks and navigation compact on mobile.
- **Don't:** Use browser-native alert/confirm/prompt dialogs for product actions.
- **Don't:** Publish server files, owner tools, user data, or secrets with the static PWA.
