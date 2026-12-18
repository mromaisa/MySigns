def rank(signs, q="", category="", filters=None, exact=False):
    """OR within a feature group, AND between groups; unknown never excludes."""
    q, out = q.strip().lower(), []
    for s in signs:
        m, al = s["meaning"].lower(), [a.lower() for a in s["aliases"]]
        partial = any(q in t for t in [m, *al])
        if (q and not partial) or (category and s["category"] != category): continue
        hits, miss = 0, False
        for g, wanted in (filters or {}).items():
            if not wanted: continue
            have = set(s["features"].get(g, [])) - {"unknown"}
            if have & set(wanted): hits += 1
            elif have: miss = True
        if exact and miss: continue
        out.append(((bool(q) and m == q, bool(q) and q in al, bool(q) and partial, bool(category), hits, s["created_at"]), s))
    return [s for _, s in sorted(out, key=lambda x: x[0], reverse=True)]
