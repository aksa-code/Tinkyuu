# DESIGN.md

## Product

- **App name:** Tinkyu. Use this exact spelling and capitalization wherever the product name appears.

A shared budgeting app for a couple. The first release is intended for
two people: the user and their partner.

The product is for managing a shared budget together, not for managing
separate personal finances.

## Product principles

-   **One shared account:** both partners use the same shared financial
    space.
-   **Shared data only:** do not create personal profiles, private
    wallets, private budgets, or separate personal dashboards.
-   **No unnecessary personal data:** collect only information needed to
    operate the shared budget. Do not add personal profile fields by
    default.
-   **Shared visibility:** budgets, expenses, income entries,
    categories, and summaries belong to the shared space and are visible
    to both partners.
-   **Clarity over financial jargon:** labels and summaries should be
    understandable at a glance.
-   **Trust through accuracy:** never fabricate balances, transactions,
    financial insights, or security/compliance claims.

## Audience and use context

-   Primary audience: two partners managing household or relationship
    finances together.
-   Initial scope: exactly two participants.
-   The product should feel collaborative and neutral. Avoid language
    that implies one partner owns or supervises the other's spending.
-   Do not assume marriage, shared surnames, children, or any other
    relationship details.

## Visual direction

-   **Approved reference:** visual example number 3 was approved by the
    product owner in the conversation.
-   **Reference asset status:** the reference is attached in this session.
    It shows the dashboard in light, dark, and mobile layouts plus the
    transaction panel. Use it as the source of truth for layout, color,
    spacing, component shape, and states.
-   **Reference content is not data:** do not copy the sample balances,
    percentages, transaction names, or the "Bersama" brand name from the
    reference. Tinkyu stays the product name, and every number must come
    from the user's real data or an honest empty state.
-   **Typeface:** Inter. Use Inter consistently for interface text, with
    a clear hierarchy of weights and sizes. The reference appears to use
    a geometric sans; keep Inter unless the product owner asks to change
    it.
-   Do not substitute another typeface without approval.

### Design dials

Dial: ENERGY 2 / RHYTHM 2 / MOTION 1

-   **ENERGY 2:** friendly and confident, not loud. The lime accent and
    the green gradient hero carry the identity.
-   **RHYTHM 2:** a consistent dashboard rhythm with a few deliberate
    breaks (hero, quick actions, two-column summary, list).
-   **MOTION 1:** hover states and short transitions only. No scroll
    choreography or looping motion.

## Information architecture

The interface should prioritize the shared financial picture: - Shared
overview of the couple's budget. - Shared income and expense records. -
Shared budget categories and limits. - Shared summaries of spending
against the agreed budget. - A clear way to add or record a shared
transaction.

Only include navigation destinations that are implemented. Do not add
placeholder sections simply to make the app appear larger.

## Interaction and content rules

-   Make it clear that an entry is part of the shared budget.
-   Use neutral wording such as "shared budget", "household spending",
    and "our budget".
-   Do not label transactions as belonging to one partner unless the
    product owner later requests that feature.
-   Do not add private notes, private balances, or partner-specific
    spending reports in the initial version.
-   Every visible control must perform a real action.
-   Provide empty, loading, and error states wherever data is displayed.
-   Forms must have visible labels and useful validation feedback.

## Data and privacy boundaries

-   Treat the app as one shared workspace, not two linked personal
    accounts.
-   Do not request identity details that are not necessary for shared
    budgeting.
-   Do not invent authentication, encryption, backup, or compliance
    guarantees. Describe only capabilities that are actually implemented
    and verified.
-   Do not seed the interface with realistic-looking fake transactions
    or balances. Use clearly labeled sample data only when a demo state
    is explicitly needed.

## Accessibility and responsive behavior

-   Design mobile-first and prevent horizontal overflow at all supported
    widths.
-   Maintain readable contrast equivalent to WCAG AA.
-   All controls must have accessible names, visible focus states, and
    keyboard operation.
-   Respect `prefers-reduced-motion`.
-   Use touch targets of at least 44px.

## Implementation constraints

-   Follow this file as product and visual direction, while treating any
    attached visual reference as the source of truth for its appearance.
-   Do not clone another budgeting product.
-   Do not add decorative elements without a clear purpose.
-   Do not fabricate testimonials, statistics, product capabilities, or
    trust claims.
-   If a major product or visual decision is not specified here or in
    the approved reference, ask before making that decision.

## Decision log

-   Shared account instead of separate personal accounts: the product
    owner explicitly requested one account with shared data for
    budgeting together.
-   No personal data by default: the product owner explicitly clarified
    that this space is only for shared use.
-   Initial audience of two: the product owner stated that the first
    version is for the user and their partner.
-   Inter: explicitly requested by the product owner.
-   Visual reference #3: approved by the product owner; attach the
    original reference image before implementation so its concrete
    visual properties can be captured accurately.
