#!/usr/bin/env bash
# Phase 6 book unit: merge the questions, update the test list, roadmap and CLAUDE.md,
# run the checks, commit, push and open the PR.
# Usage: bash scripts/phase6/unit.sh <slug> <unit-number> "<Roadmap name>" <session-url>
# Run it from the branch you push to (BRANCH, default: the current branch).
set -euo pipefail
slug=$1; unit=$2; name=$3; session=${4:?session URL}
Q=$(cd "$(dirname "$0")" && pwd)
cd "$(git rev-parse --show-toplevel)"
BRANCH=${BRANCH:-$(git branch --show-current)}
git diff --quiet -- data/quiz.json tests docs || { echo "tree not clean"; exit 1; }
node "$Q/bookmerge.cjs" "$slug" --write
python3 - "$slug" "$unit" <<'EOF'
import json, re, sys
slug, unit = sys.argv[1], sys.argv[2]
import os; root = os.getcwd()
n = len(json.load(open(f'{root}/data/quiz.json'))['questions'])
p = f'{root}/CLAUDE.md'; s = open(p).read()
s2 = re.sub(r'\(\d+ questions of our own: 8 categories', f'({n} questions of our own: 8 categories', s, count=1)
assert s2 != s or f'({n} questions' in s; open(p, 'w').write(s2)
p = f'{root}/tests/unit/quiz.test.ts'; s = open(p).read()
m = re.search(r"const BOOK_QUIZZES_DONE: string\[\] = \[(.*?)\]", s)
items = [x.strip().strip("'") for x in m.group(1).split(',') if x.strip()]
assert slug not in items; items.append(slug)
s = s[:m.start()] + "const BOOK_QUIZZES_DONE: string[] = [" + ", ".join(f"'{x}'" for x in items) + "]" + s[m.end():]
open(p, 'w').write(s)
p = f'{root}/docs/ROADMAP.md'; s = open(p).read()
a = f'- [ ] **Unit {unit} — '
assert a in s; open(p, 'w').write(s.replace(a, f'- [x] **Unit {unit} — ', 1))
print('total', n)
EOF
npm run lint >/dev/null 2>&1 || { echo LINT FAILED; exit 1; }
out=$(npm test 2>&1) || { echo "$out" | tail -30; echo TESTS FAILED; exit 1; }
echo "$out" | grep "Tests "
total=$(node -e "console.log(require('./data/quiz.json').questions.length)")
count=$(node -e "console.log(require('./data/quiz.json').questions.filter(q=>q.id.startsWith('bible-$slug-')).length)")
git add data/quiz.json tests/unit/quiz.test.ts docs/ROADMAP.md CLAUDE.md
git commit -q -m "Unit $unit: $count questions on $name

Phase 6, the Bible book by book. Each question links to its chapter, and
its key word and any quotation were checked against the Douay-Rheims text.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: $session"
git push -q origin "$BRANCH" 2>&1 | grep -E "error|rejected" || true
levels=$(node -e "const q=require('./data/quiz.json').questions.filter(q=>q.id.startsWith('bible-$slug-'));console.log([1,2,3,4,5].map(l=>q.filter(x=>x.level===l).length).join(' / '))")
body=$(mktemp)
cat > $body <<EOF
## Summary
- **Unit $unit** of Phase 6 (the Bible book by book): $count new questions on **$name**, levels 1–5 ($levels).
- Each question links to the chapter it comes from on \`/bible/$slug\`. The chapter's key word and any quotation were checked against our Douay–Rheims text (\`data/bible/$slug.json\`).
- \`$slug\` is added to \`BOOK_QUIZZES_DONE\` (at least 20 own questions and 3 at every level), the roadmap line is ticked, and the CLAUDE.md total is updated ($total questions).

## BEFORE / AFTER
- Before: $name had $(( $(node -e "console.log(require('./data/quiz.json').questions.filter(q=>(q.link||'').startsWith('/bible/$slug/')).length)") - count )) linked questions.
- After: $(node -e "console.log(require('./data/quiz.json').questions.filter(q=>(q.link||'').startsWith('/bible/$slug/')).length)") linked questions, so Learn's "One book of the Bible" and the "Quiz on this book" link on \`/bible/$slug\` offer it.

## Verification Outputs (paste results)
\`\`\`
node bookmerge.cjs $slug   # ids, duplicates, 4 distinct options, chapter exists, key word and quotations in the Douay chapter
npm run lint               # clean
npm test                   # all passed, including the per-book check for $slug
\`\`\`

## Notes for Reviewers
- Data only (\`data/quiz.json\`), plus the test list, roadmap and docs. Content rules: Douay–Rheims only, our own wording, answers spread over A–D.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

$session
EOF
gh api repos/JosephHeffron/catholic_daily_hub/pulls -X POST -f title="Unit $unit: $count questions on $name" -f head="$BRANCH" -f base=master -F body=@$body --jq '.number'
