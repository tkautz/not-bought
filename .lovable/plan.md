

## The Bug

The current code on line 41 of `Index.tsx` is:

```
Not<span>B</span><span>o</span><span>t</span>ugh<span>t</span>
```

This renders as **NotBotught** — there's an extra "t" because the code inserts a colored "t" after "o" AND another "t" at the end.

## The Fix

The word is "NotBought" = "Not" + "B" + "o" + "ugh" + "t". Color the B, o, and final t:

```
Not<span className="text-primary">B</span><span className="text-accent">o</span>ugh<span className="text-primary">t</span>
```

This renders: **NotBought** with the letters B, o, t in accent colors — spelling out "Bot" within "Bought".

One line change in `src/pages/Index.tsx`, line 41.

